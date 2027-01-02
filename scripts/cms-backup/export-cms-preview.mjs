import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  mkdir,
  readdir,
  readFile,
  writeFile,
  rm,
  stat,
} from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const repo = join(dirname(fileURLToPath(import.meta.url)), "../..");
const astro = join(repo, "astro-frontend");
const stamp =
  process.env.BACKUP_STAMP ||
  new Date().toISOString().replaceAll(":", "-").slice(0, 19) + "Z";
const backup = join(repo, "backups", stamp);
const r2Dir = join(backup, "r2-pdfs");
await mkdir(r2Dir, { recursive: true });

const run = (command, args, cwd = repo) =>
  execFileSync(command, args, {
    cwd,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "inherit"],
    maxBuffer: 64 * 1024 * 1024,
  }).trim();

const gitBundle = join(backup, "cms-preview.bundle");
run("git", ["bundle", "create", gitBundle, "HEAD"], repo);

const d1Sql = join(backup, "cms-preview.sql");
run(
  "npx",
  [
    "wrangler@4.177.0",
    "d1",
    "export",
    "pompei-cms-preview-notifications",
    "--remote",
    "--output",
    d1Sql,
    "--compatibility",
    "d1",
    "--skip-confirmation",
  ],
  astro,
);
assert((await stat(d1Sql)).size > 0, "D1 export is empty");

const issuesDir = join(astro, "src/content/pompeichem-falkem");
const issueNames = (await readdir(issuesDir)).filter((name) =>
  name.endsWith(".json"),
);
const pdfs = [];
const externalLinks = [];

for (const name of issueNames) {
  const issue = JSON.parse(
    await readFile(join(issuesDir, name), "utf8"),
  );
  const digest = issue.archivePdf || issue.uploadHash;
  if (!digest && issue.pdfUrl) {
    externalLinks.push({ issue: name, url: issue.pdfUrl });
    continue;
  }
  if (!digest) continue;
  assert.match(digest, /^[a-f0-9]{64}$/);

  const origin =
    process.env.CMS_PREVIEW_URL ||
    "https://cms-preview.pompeichurch.in";
  const response = await fetch(`${origin}/falkem/${digest}.pdf`, {
    redirect: "error",
  });
  assert(response.ok, `${name}: R2 PDF request failed (${response.status})`);
  const bytes = Buffer.from(await response.arrayBuffer());
  assert(bytes.subarray(0, 5).toString() === "%PDF-", `${name}: not a PDF`);
  const actual = createHash("sha256").update(bytes).digest("hex");
  assert.equal(actual, digest, `${name}: digest mismatch`);

  await writeFile(join(r2Dir, `${digest}.pdf`), bytes);
  pdfs.push({ issue: name, digest, bytes: bytes.length });
}

const manifest = {
  backupDate: new Date().toISOString(),
  gitCommit: run("git", ["rev-parse", "HEAD"], repo),
  gitBranch: "feat/pages-cms-integration",
  d1Database: "pompei-cms-preview-notifications",
  d1Sql: "cms-preview.sql",
  gitBundle: "cms-preview.bundle",
  r2Bucket: "pompei-cms-preview-media",
  pdfCount: pdfs.length,
  pdfs,
  externalLinks,
};
await writeFile(
  join(backup, "manifest.json"),
  JSON.stringify(manifest, null, 2) + "\n",
);

const checksums = [];
for (const file of [gitBundle, d1Sql, join(backup, "manifest.json")]) {
  const bytes = await readFile(file);
  checksums.push({
    file: file.slice(backup.length + 1),
    sha256: createHash("sha256").update(bytes).digest("hex"),
  });
}
for (const pdf of pdfs) {
  const file = join(r2Dir, `${pdf.digest}.pdf`);
  const bytes = await readFile(file);
  checksums.push({
    file: file.slice(backup.length + 1),
    sha256: createHash("sha256").update(bytes).digest("hex"),
  });
}
await writeFile(
  join(backup, "SHA256SUMS.json"),
  JSON.stringify(checksums, null, 2) + "\n",
);

console.log(
  `CMS backup complete: ${pdfs.length} R2 PDFs, ${issueNames.length} issues`,
);
