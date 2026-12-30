import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import { createHash, createECDH, randomBytes } from "node:crypto";
import assert from "node:assert/strict";
import {
  deliverPreview,
  notificationRecipients,
  origin,
} from "../src/services/preview-notifications.ts";
const sql = new DatabaseSync(":memory:");
sql.exec(readFileSync("migrations/cms-preview-notifications.sql", "utf8"));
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
