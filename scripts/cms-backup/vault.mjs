import fs from "node:fs";
import { join } from "node:path";
import { homedir } from "node:os";
import { execFileSync } from "node:child_process";
import {
  createHash,
  createCipheriv,
  createDecipheriv,
  randomBytes,
} from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import assert from "node:assert/strict";

process.umask(0o077);
const home = join(
  homedir(),
  "Library/Application Support/Pompei Church/CMS Preview",
);
const vault = join(home, "encrypted"),
  objects = join(vault, "objects"),
  manifests = join(vault, "snapshots");
const branch = "feat/pages-cms-integration",
  ref = "refs/heads/" + branch;
const origin = "git@github.com:nigelperis/pompeichurch-website.git";
const remote = "church:Pompei Church/CMS Preview/v1";
const [mode, date, component = "all"] = process.argv.slice(2);
const digest = (data) => createHash("sha256").update(data).digest("hex");
const run = (exe, ...args) =>
  execFileSync(exe, args, {
    encoding: "utf8",
    maxBuffer: 16 * 1024 * 1024,
    stdio: ["ignore", "pipe", "pipe"],
  }).trim();
const git = (...args) => run("git", ...args);
const drive = (...args) =>
  run(join(home, "bin/rclone"), "--config", join(home, "drive.conf"), ...args);
const stamp = /^\d{4}-\d\d-\d\dT\d\d-\d\d-\d\dZ$/;
const hash = /^[0-9a-f]{64}$/;
for (const dir of [objects, manifests]) fs.mkdirSync(dir, { recursive: true });
const key = execFileSync(join(home, "bin/key"), ["read"]);
assert.equal(key.length, 32);
const work = fs.mkdtempSync(join(home, "work-"));
function seal(path, buf, id) {
  const iv = randomBytes(12),
    c = createCipheriv("aes-256-gcm", key, iv);
  c.setAAD(Buffer.from("cms-preview/v1/" + id));
  const tmp = join(work, randomBytes(12).toString("hex"));
  const fd = fs.openSync(tmp, "wx");
  try {
    for (const block of [iv, c.update(buf), c.final(), c.getAuthTag()])
      fs.writeFileSync(fd, block);
    fs.fsyncSync(fd);
  } finally {
    fs.closeSync(fd);
  }
  fs.linkSync(tmp, path);
  fs.unlinkSync(tmp);
}
function open(path, id) {
  const buf = fs.readFileSync(path),
    d = createDecipheriv("aes-256-gcm", key, buf.subarray(0, 12));
  d.setAAD(Buffer.from("cms-preview/v1/" + id));
  d.setAuthTag(buf.subarray(-16));
  const out = d.update(buf.subarray(12, -16));
  d.final();
  return out;
}
function read(id) {
  assert(hash.test(id));
  const data = open(join(objects, id), id);
  assert.equal(digest(data), id);
  return data;
}
function put(data) {
  const id = digest(data),
    file = join(objects, id);
  if (!fs.existsSync(file)) seal(file, data, id);
  read(id);
  return id;
}
function snapshot(id) {
  assert(stamp.test(id));
  return JSON.parse(open(join(manifests, id), id));
}
function sqlCheck(data, file = ":memory:") {
  const db = new DatabaseSync(file);
  try {
    db.exec(data.toString());
    assert.equal(
      db.prepare("PRAGMA integrity_check").get().integrity_check,
      "ok",
    );
    const count = (t) => db.prepare("SELECT COUNT(*) n FROM " + t).get().n;
    const counts = [
      "preview_publications",
      "preview_subscribers",
      "preview_outbox",
      "preview_device",
      "preview_delivery",
    ].map(count);
    assert(
      db
        .prepare("SELECT 1 FROM preview_publications WHERE item='@baseline'")
        .get(),
    );
    return counts;
  } finally {
    db.close();
  }
}
function backup() {
  const id = new Date().toISOString().slice(0, 19).replaceAll(":", "-") + "Z";
  const mirror = join(home, "preview.git");
  if (!fs.existsSync(mirror)) git("init", "--bare", mirror);
  const repo = (...args) => git("-C", mirror, ...args);
  repo("fetch", "--no-tags", origin, ref + ":" + ref);
  const commit = repo("rev-parse", ref);
  const last = fs
    .readdirSync(manifests)
    .filter((x) => stamp.test(x))
    .sort()
    .at(-1);
  const prev = last ? snapshot(last) : null;
  const bundle = join(work, "site.bundle");
  let site = prev?.commit === commit ? prev.site : null;
  if (!site) {
    repo("bundle", "create", bundle, ref);
    repo("bundle", "verify", bundle);
    site = put(fs.readFileSync(bundle));
  }
  const issues = "astro-frontend/src/content/pompeichem-falkem/";
  const pdfs = {};
  for (const path of repo("ls-tree", "-r", "--name-only", commit, issues)
    .split("\n")
    .filter((x) => x.endsWith(".json"))) {
    const entry = JSON.parse(repo("show", commit + ":" + path));
    let h = entry.archivePdf;
    if (entry.pdf) {
      assert(/^\/falkem-pdfs\/[^/]+\.pdf$/i.test(entry.pdf));
      h = digest(
        execFileSync(
          "git",
          ["-C", mirror, "show", commit + ":astro-frontend/public" + entry.pdf],
          { maxBuffer: 32 * 1024 * 1024 },
        ),
      );
    }
    if (!h) {
      assert(entry.pdfUrl);
      console.warn("External PDF link only:", path);
      continue;
    }
    assert(hash.test(h));
    if (!fs.existsSync(join(objects, h))) {
      let file =
        process.env.PDF_CACHE && join(process.env.PDF_CACHE, h + ".pdf");
      if (!file || !fs.existsSync(file)) {
        file = join(work, h);
        run(
          "curl",
          "-fsS",
          "--retry",
          "3",
          "--max-time",
          "240",
          "https://cms-preview.pompeichurch.in/falkem/" + h + ".pdf",
          "-o",
          file,
        );
      }
      const bytes = fs.readFileSync(file);
      assert.equal(digest(bytes), h);
      put(bytes);
    }
    pdfs[path] = h;
  }
  assert(Object.keys(pdfs).length);
  const sql = join(work, "preview.sql");
  run(
    "bunx",
    "wrangler@4.177.0",
    "d1",
    "export",
    "pompei-cms-preview-notifications",
    "--remote",
    "--output",
    sql,
  );
  const bytes = fs.readFileSync(sql);
  fs.unlinkSync(sql);
  const counts = sqlCheck(bytes),
    db = put(bytes);
  const record = { commit, site, db, counts, pdfs };
  seal(join(manifests, id), Buffer.from(JSON.stringify(record)), id);
  assert.deepEqual(snapshot(id), record);
  console.log(
    "Verified local snapshot",
    id,
    commit.slice(0, 7),
    counts,
    Object.keys(pdfs).length,
    "issues",
  );
}
function checkDrive() {
  const account = JSON.parse(drive("config", "userinfo", "church:", "--json"));
  assert(
    Object.values(account).includes("pompeichurchgurpur@gmail.com"),
    "Unexpected Google account",
  );
}
function sync() {
  checkDrive();
  for (const folder of ["objects", "snapshots"]) {
    drive(
      "copy",
      join(vault, folder),
      remote + "/" + folder,
      "--immutable",
      "--checksum",
      "--transfers",
      "2",
    );
    drive("check", join(vault, folder), remote + "/" + folder, "--one-way");
  }
  console.log("Church Drive copy verified");
}
function restore() {
  assert(stamp.test(date));
  assert(["all", "site", "db", "pdfs"].includes(component));
  const remoteRead = mode.startsWith("cloud");
  if (remoteRead) checkDrive();
  function obtain(folder, name) {
    assert(stamp.test(name) || hash.test(name));
    const path = join(vault, folder, name);
    if (remoteRead) {
      const tmp = join(work, name);
      drive("copyto", remote + "/" + folder + "/" + name, tmp);
      const data = open(tmp, name);
      if (folder === "objects") assert.equal(digest(data), name);
      return data;
    }
    return folder === "objects" ? read(name) : open(path, name);
  }
  const m = JSON.parse(obtain("snapshots", date));
  const out = join(work, "recovered");
  fs.mkdirSync(out);
  const want = (x) => component === "all" || component === x;
  if (want("db")) {
    const data = obtain("objects", m.db);
    assert.deepEqual(sqlCheck(data, join(out, "preview.sqlite")), m.counts);
    fs.writeFileSync(join(out, "preview.sql"), data);
    console.log("SQLite integrity and row counts verified", m.counts);
  }
  if (want("site")) {
    const b = join(work, "site.bundle"),
      dir = join(out, "website");
    fs.writeFileSync(b, obtain("objects", m.site));
    git("clone", "--branch", branch, b, dir);
    assert.equal(git("-C", dir, "rev-parse", "HEAD"), m.commit);
    git("-C", dir, "fsck", "--full", "--no-dangling");
    git("-C", dir, "remote", "remove", "origin");
    console.log("Restored and verified Git history", m.commit);
  }
  if (want("pdfs")) {
    fs.mkdirSync(join(out, "falkem"));
    for (const h of new Set(Object.values(m.pdfs)))
      fs.writeFileSync(join(out, "falkem", h + ".pdf"), obtain("objects", h));
    console.log("Verified magazine files", Object.keys(m.pdfs).length);
  }
  if (mode.endsWith("restore")) {
    const dest = join(home, "Recovery-" + date + "-" + component);
    assert(!fs.existsSync(dest));
    fs.renameSync(out, dest);
    console.log("Private recovery directory", dest);
  } else console.log("Dry run passed. Temporary recovery removed on exit.");
}
try {
  if (mode === "backup" || mode === "daily") {
    backup();
    if (mode === "daily") sync();
  } else if (mode === "upload") sync();
  else if (mode === "list")
    console.log(
      fs
        .readdirSync(manifests)
        .filter((s) => stamp.test(s))
        .sort()
        .join("\n"),
    );
  else if (mode === "cloud-list") {
    checkDrive();
    console.log(drive("lsf", remote + "/snapshots", "--files-only"));
  } else if (["test", "restore", "cloud-test", "cloud-restore"].includes(mode))
    restore();
  else throw Error("Unknown command");
} catch (e) {
  console.error(
    "Backup/recovery failed:",
    e.message.split("\n")[0].slice(0, 175),
  );
  process.exitCode = 1;
} finally {
  key.fill(0);
  fs.rmSync(work, { recursive: true, force: true });
}
