import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import { createHash, createECDH, randomBytes } from "node:crypto";
import assert from "node:assert/strict";
import {
  deliverPreview,
  manageSubscription,
  notificationRecipients,
  origin,
} from "../src/services/preview-notifications.ts";
const sql = new DatabaseSync(":memory:");
sql.exec(readFileSync("migrations/cms-preview-notifications.sql", "utf8"));
sql.exec(readFileSync("migrations/cms-preview-subscribers.sql", "utf8"));
const db = {
  prepare(query) {
    const stmt = sql.prepare(query);
    let params = [];
    return {
      bind(...args) {
        params = args;
        return this;
      },
      first(key) {
        const row = stmt.get(...params);
        return key ? (row?.[key] ?? null) : row;
      },
      all() {
        return { results: stmt.all(...params) };
      },
      run() {
        return { meta: stmt.run(...params) };
      },
    };
  },
  batch(list) {
    return list.map((q) => q.run());
  },
};
const vapid = createECDH("prime256v1");
const publicKey = vapid.generateKeys().toString("base64url");
const cfg = {
  admin: "a".repeat(48),
  invite: "b".repeat(48),
  email: "test@example.invalid",
  publicKey,
  privateKey: vapid.getPrivateKey().toString("base64url"),
};
const token = "c".repeat(48);
const settings = {
  NOTIFICATIONS_ENABLED: "true",
  NOTIFICATION_EMAILS: cfg.email,
};
const call = async (body, key = token) =>
  deliverPreview(
    new Request(origin, {
      method: "POST",
      headers: { authorization: "Bearer " + key },
      body: JSON.stringify(body),
    }),
    db,
    JSON.stringify(cfg),
    createHash("sha256").update(token).digest("hex"),
    settings,
  );
const calls = [];
let fail = false;
globalThis.fetch = async (url, opts) => {
  calls.push(url);
  assert.equal(opts.redirect, "manual");
  if (url.includes("resend.com"))
    assert.deepEqual(JSON.parse(opts.body).to, [cfg.email]);
  if (fail) {
    fail = false;
    throw Error("transient failure");
  }
  return new Response(null, { status: 201 });
};
const n = {
  item: "events/old",
  title: "Test",
  kind: "Event",
  path: "/events/old/",
};
assert.equal((await call({ catalog: [n] }, "wrong")).status, 403);
const publish = async (...catalog) => (await call({ catalog })).json();
assert.equal((await publish(n)).seed, true);
assert.equal((await publish({ ...n, title: "Edit" })).sent, 0);
assert.equal(calls.length, 0);
const subscription = {
  endpoint: "https://fcm.googleapis.com/fcm/send/example",
  keys: {
    p256dh: createECDH("prime256v1").generateKeys().toString("base64url"),
    auth: randomBytes(16).toString("base64url"),
  },
};
assert.equal(
  (
    await call(
      { subscription: { ...subscription, endpoint: "https://example.org/" } },
      cfg.invite,
    )
  ).status,
  400,
);
assert.equal((await (await call({ subscription }, cfg.invite)).json()).sent, 1);
assert.equal((await (await call({ subscription }, cfg.invite)).json()).sent, 0);
const next = { ...n, item: "events/new" };
assert.equal((await publish(next)).sent, 2);
assert.equal((await publish(next)).sent, 0);
const moved = { ...next, item: "events/renamed", previousItem: next.item };
assert.equal((await publish(moved)).sent, 0);
assert.equal((await publish({ ...moved, previousItem: undefined })).sent, 0);
fail = true;
const retry = { ...n, item: "events/retry" };
assert.equal((await publish(retry)).failed, 1);
assert.equal((await publish(retry)).sent, 1);
assert.equal((await publish(retry)).sent, 0);
assert.equal(calls.length, 6);
const repeat = { action: "test", endpoint: subscription.endpoint };
assert.equal(
  (await call({ ...repeat, endpoint: "https://example.org" }, cfg.invite))
    .status,
  403,
);
const now = Date.now;
Date.now = () => 1800000000000;
assert.equal((await (await call(repeat, cfg.invite)).json()).sent, 1);
assert.equal((await (await call(repeat, cfg.invite)).json()).sent, 0);
Date.now = () => 1800000030000;
assert.equal((await (await call(repeat, cfg.invite)).json()).sent, 1);
Date.now = now;
assert.deepEqual(calls.slice(6), [
  subscription.endpoint,
  subscription.endpoint,
]);
console.log("Preview delivery tests passed with mocked providers");

import { publicationNotice } from "../scripts/publication-notice.mjs";
const entry = JSON.parse(
  readFileSync("src/content/events/new-altar-servers.json", "utf8"),
);
const sample = publicationNotice(
  "events",
  "new-altar-servers",
  entry,
  "Editor",
);
assert.equal(sample.kind, "📅New Event Added");
assert.equal(sample.pushBody, entry.konkaniTitle);
assert.equal(sample.image, entry.cover);
assert.equal(sample.subject, "📅 New Event Published: " + entry.englishTitle);
for (const value of [
  entry.facebookLink,
  entry.instagramLink,
  entry.konkaniTitle,
  entry.eventDate,
  "Published By:",
  origin + sample.path,
])
  assert(sample.html.includes(value));
const escaped = publicationNotice(
  "events",
  "test",
  {
    ...entry,
    englishTitle: "<b>Demo</b>",
    facebookLink: "javascript:alert(1)",
  },
  "Editor",
);
assert(!escaped.html.includes("<b>Demo"));
assert(!escaped.html.includes('href="javascript:'));

assert.deepEqual(
  notificationRecipients(
    "first@example.com, Second@example.com, FIRST@example.com",
  ),
  { to: ["first@example.com"], bcc: ["second@example.com"] },
);
assert.equal(notificationRecipients("bad-address"), null);
assert.equal(notificationRecipients(""), null);
const before = calls.length;
settings.NOTIFICATIONS_ENABLED = "false";
const muted = { ...n, item: "events/muted" };
assert.equal((await publish(muted)).disabled, true);
assert.equal((await call(repeat, cfg.invite)).status, 403);
delete settings.NOTIFICATIONS_ENABLED;
assert.equal((await publish(muted)).disabled, true);
settings.NOTIFICATIONS_ENABLED = "true";
assert.equal((await publish(muted)).sent, 0);
assert.equal(calls.length, before);
assert.equal((await publish({ ...n, item: "events/after" })).sent, 2);
console.log("Combined switch, no backlog and BCC tests passed");

const browser = (action, sub, site = origin) =>
  manageSubscription(
    new Request(origin + "/api/cms-subscriptions/", {
      method: "POST",
      headers: { "content-type": "application/json", origin: site },
      body: JSON.stringify({ action, subscription: sub }),
    }),
    db,
    publicKey,
    settings.NOTIFICATIONS_ENABLED === "true",
  );
const second = { ...subscription, endpoint: subscription.endpoint + "-2" };
const paired = async (sub) =>
  (await (await browser("status", sub)).json()).paired;
assert.equal(
  (await browser("subscribe", second, "https://pompeichurch.in")).status,
  403,
);
assert.equal(
  (await browser("subscribe", { ...second, endpoint: "https://example.org/" }))
    .status,
  400,
);
assert.equal((await browser("subscribe", second)).status, 200);
assert.equal((await browser("subscribe", second)).status, 200);
assert.equal(await paired(subscription), true);
assert.equal(await paired(second), true);
const wrong = {
  ...second,
  keys: { ...second.keys, auth: randomBytes(16).toString("base64url") },
};
await browser("remove", wrong);
assert.equal(await paired(second), true);
const multi = { ...n, item: "events/multi" };
assert.equal((await publish(multi)).sent, 3);
assert.equal((await publish(multi)).sent, 0);
const start = calls.length;
let secondStatus = 503;
globalThis.fetch = async (url) => {
  calls.push(url);
  return new Response(null, {
    status: url === second.endpoint ? secondStatus : 201,
  });
};
const delayed = { ...n, item: "events/temporary" };
assert.equal((await publish(delayed)).failed, 1);
secondStatus = 201;
assert.equal((await publish(delayed)).sent, 1);
assert.equal(
  calls.slice(start).filter((url) => url === subscription.endpoint).length,
  1,
);
secondStatus = 410;
assert.equal((await publish({ ...n, item: "events/gone" })).sent, 2);
assert.equal(await paired(second), false);
assert.equal(await paired(subscription), true);
secondStatus = 201;
const group = Array.from({ length: 77 }, (_, i) => ({
  ...second,
  endpoint: second.endpoint + "-" + i,
}));
for (const sub of group) await browser("subscribe", sub);
const large = { ...n, item: "events/batch" };
const offset = calls.length;
for (const expected of [10, 10, 10, 10, 10, 10, 10, 9, 0])
  assert.equal((await publish(large)).sent, expected);
assert.equal(new Set(calls.slice(offset)).size, 79);
settings.NOTIFICATIONS_ENABLED = "false";
assert.equal((await browser("subscribe", second)).status, 403);
await browser("remove", subscription);
assert.equal(await paired(subscription), false);
assert.equal(await paired(group[0]), true);
console.log(
  "Verified opt-in, device isolation, retries, expiry, 78-device batches and unsubscribe",
);
const legacy = new DatabaseSync(":memory:");
legacy.exec(readFileSync("migrations/cms-preview-notifications.sql", "utf8"));
legacy
  .prepare("INSERT INTO preview_device(id,subscription) VALUES(1,?)")
  .run(JSON.stringify(subscription));
legacy.exec(
  "INSERT INTO preview_delivery(item,channel,state) VALUES('existing','push','sent')",
);
const migration = readFileSync(
  "migrations/cms-preview-subscribers.sql",
  "utf8",
);
legacy.exec(migration);
assert.equal(
  legacy.prepare("SELECT endpoint FROM preview_subscribers").get().endpoint,
  subscription.endpoint,
);
assert.equal(
  legacy.prepare("SELECT state FROM preview_outbox").get().state,
  "sent",
);
legacy.exec("DELETE FROM preview_subscribers");
legacy.exec(migration);
assert.equal(
  legacy.prepare("SELECT count(*) AS n FROM preview_subscribers").get().n,
  0,
);
console.log(
  "Legacy migration preserved the device and history without resurrecting unsubscribed devices",
);
