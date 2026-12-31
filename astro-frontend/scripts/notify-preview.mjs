import { publicationNotice } from "./publication-notice.mjs";
import { execFileSync } from "node:child_process";
import { readdir, readFile } from "node:fs/promises";
import { setTimeout as sleep } from "node:timers/promises";
import assert from "node:assert/strict";
const origin = "https://cms-preview.pompeichurch.in";
assert(
  process.env.CMS_NOTIFY_TOKEN && process.env.POMPEI_CMS_PREVIEW === "true",
);
const catalog = [];
const gitFormat = (format) =>
  execFileSync("git", ["log", "-1", "--format=" + format], {
    encoding: "utf8",
  }).trim();
const publisher = gitFormat("%an") || process.env.GITHUB_ACTOR || "Unknown";
for (const folder of [
  "events",
  "obituaries",
  "achievements",
  "upcoming-events",
  "pompeichem-falkem",
]) {
  const dir = "src/content/" + folder;
  for (const file of await readdir(dir)) {
    if (!file.endsWith(".json")) continue;
    const data = JSON.parse(await readFile(dir + "/" + file, "utf8"));
    catalog.push(publicationNotice(folder, file.slice(0, -5), data, publisher));
  }
}
// An explicit Git trailer can replay one existing event to the paired preview testers.
// Use the commit hash for idempotency, leaving the publication ledger untouched.
const sample = gitFormat("%(trailers:key=Preview-Event,valueonly)");
if (sample) {
  assert(/^[a-z0-9-]+$/.test(sample));
  const event = catalog.find((n) => n.item === "events/" + sample);
  assert(event, "Missing preview event");
  catalog.push({ ...event, item: "sample/" + gitFormat("%H") });
}
let retries = 0;
for (let batch = 0; batch < 200; batch++) {
  const response = await fetch(origin + "/api/cms-notify/", {
    method: "POST",
    redirect: "error",
    headers: {
      "content-type": "application/json",
      authorization: "Bearer " + process.env.CMS_NOTIFY_TOKEN,
    },
    body: JSON.stringify({ catalog }),
  });
  if (response.ok) {
    console.log(await response.json());
    process.exit(0);
  }
  if (response.status === 503) {
    const data = await response.json().catch(() => null);
    if (data?.more && data.sent > 0) continue;
  }
  if (++retries >= 5 || ![403, 404, 503].includes(response.status))
    throw Error("Preview notification check failed: " + response.status);
  await sleep(5000);
}
throw Error("Preview notification queue still has pending deliveries");
