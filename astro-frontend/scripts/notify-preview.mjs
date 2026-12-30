import { readdir, readFile } from "node:fs/promises";
import { setTimeout as sleep } from "node:timers/promises";
import assert from "node:assert/strict";
const origin = "https://cms-preview.pompeichurch.in";
assert(
  process.env.CMS_NOTIFY_TOKEN && process.env.POMPEI_CMS_PREVIEW === "true",
);
const catalog = [];
for (const [folder, route, kind] of [
  ["events", "events", "📅 New Event Added"],
  ["obituaries", "obituary", "🕊️ Obituary Added"],
  ["achievements", "parishioners-achievements", "🏆 New Achievement Added"],
  ["upcoming-events", null, "📢 New Upcoming Event Added"],
  ["pompeichem-falkem", "pompeichem-falkem", "📖 New Pompeichem Falkem Added"],
]) {
  const dir = "src/content/" + folder;
  for (const file of await readdir(dir)) {
    if (!file.endsWith(".json")) continue;
    const d = JSON.parse(await readFile(dir + "/" + file, "utf8"));
    const id = file.slice(0, -5);
    const title =
      d.englishTitle ||
      d.englishName ||
      d.title ||
      d.magazineTitle ||
      d.issueName;
    assert(title);
    const path = route
      ? "/" + route + "/" + encodeURIComponent(id) + "/"
      : "/?section=upcoming-events";
    catalog.push({
      item: folder + "/" + id,
      kind,
      title,
      path,
      pushBody: d.konkaniTitle || d.konkaniName || title,
      image:
        d.cover ||
        d.portrait ||
        (/\.(png|jpe?g|webp|avif)$/i.test(d.media || "") ? d.media : undefined),
      details: Object.entries({
        "Konkani title": d.konkaniTitle,
        "Event date": d.eventDate,
        "English summary": d.shortDescriptionEn,
        "Konkani summary": d.shortDescriptionKok,
        Facebook: d.facebookLink,
        Instagram: d.instagramLink,
        "Konkani name": d.konkaniName,
        Age: d.age,
        "Date of death": d.dateOfDeath,
        Relation: [d.relationType, d.relationNameEn, d.relationNameKok]
          .filter(Boolean)
          .join(" "),
        Ward: d.ward,
        "English achievement": d.enAchievement,
        "Konkani achievement": d.kokAchievement,
        Published: d.dateOfPublish,
        "Published by": process.env.GITHUB_ACTOR,
      })
        .filter(([, v]) => v != null && v !== "")
        .map(([k, v]) => k + ": " + v)
        .join("\n"),
    });
  }
}
for (let i = 0; i < 5; i++) {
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
    break;
  }
  if (i === 4 || ![403, 404, 503].includes(response.status))
    throw Error("Preview notification check failed: " + response.status);
  await sleep(5000);
}
