// Run after the CMS Worker deployment. Files stay in Git as the editor's originals.
import { createHash } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import assert from "node:assert/strict";
import { setTimeout as delay } from "node:timers/promises";
const origin = "https://cms-preview.pompeichurch.in";
const dir = "src/content/pompeichem-falkem";
const token = process.env.FALKEM_SYNC_TOKEN;
for (const name of await readdir(dir)) {
  if (!name.endsWith(".json")) continue;
  const issue = JSON.parse(await readFile(dir + "/" + name, "utf8"));
  if (!issue.pdf) continue;
  assert.match(issue.pdf, /^\/falkem-pdfs\/[^/]+\.pdf$/i);
  assert.ok(token);
  const body = await readFile("public" + issue.pdf);
  const digest = createHash("sha256").update(body).digest("hex");
  const url = origin + "/falkem/" + digest + ".pdf";
  if ((await fetch(url, { method: "HEAD", redirect: "manual" })).ok) continue;
  for (let attempt = 0; attempt < 6; attempt++) {
    const res = await fetch(origin + "/api/sync-falkem/", {
      method: "POST",
      redirect: "error",
      body,
      headers: {
        "Content-Type": "application/pdf",
        "x-falkem-sync": token,
        "x-pdf-sha256": digest,
      },
    });
    if (res.status === 404 && attempt < 5) {
      await delay(5000);
      continue;
    }
    assert.ok(res.ok, name + " R2 upload failed: " + res.status);
    break;
  }
  const check = await fetch(url, { redirect: "error" });
  assert.ok(check.ok, name);
  assert.equal(
    createHash("sha256")
      .update(new Uint8Array(await check.arrayBuffer()))
      .digest("hex"),
    digest,
  );
  console.log("Verified", name);
}
