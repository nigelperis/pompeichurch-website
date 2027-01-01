import {
  buildPushPayload,
  type PushSubscription,
} from "@block65/webcrypto-web-push";
import { z } from "astro/zod";
export const origin = "https://cms-preview.pompeichurch.in";
const notice = z.object({
  item: z.string().min(1),
  previousItem: z.string().min(1).optional(),
  title: z.string().min(1),
  kind: z.string(),
  path: z
    .string()
    .startsWith("/")
    .refine((p) => new URL(p, origin).origin === origin),
  pushBody: z.string().optional(),
  image: z.string().optional(),
  details: z.string().optional(),
  html: z.string().optional(),
  subject: z.string().optional(),
});
const device = z.object({
  endpoint: z
    .url()
    .max(4096)
    .refine((s) =>
      /^https:\/\/(jmt17\.google\.com|fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|(?:[a-z0-9-]+\.)*push\.apple\.com|[a-z0-9-]+\.notify\.windows\.com)\//.test(
        s,
      ),
    ),
  keys: z.object({
    auth: z
      .string()
      .transform((v) => v.replace(/=+$/, ""))
      .pipe(z.string().regex(/^[\w-]{22}$/)),
    p256dh: z
      .string()
      .transform((v) => v.replace(/=+$/, ""))
      .pipe(z.string().regex(/^[\w-]{87}$/)),
  }),
  expirationTime: z.number().nullable().default(null),
});
const hash = async (s: string) =>
  Array.from(
    new Uint8Array(
      await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)),
    ),
    (n) => n.toString(16).padStart(2, "0"),
  ).join("");
export const reply = (data: unknown, status = 200) =>
  Response.json(data, { status, headers: { "Cache-Control": "no-store" } });
export function notificationRecipients(raw = "") {
  const addresses = [
    ...new Set(
      raw
        .split(",")
        .map((value) => value.trim().toLowerCase())
        .filter(Boolean),
    ),
  ];
  if (
    !addresses.length ||
    addresses.length > 50 ||
    addresses.some((address) => !z.email().safeParse(address).success)
  )
    return null;
  const [to, ...bcc] = addresses;
  return { to: [to], ...(bcc.length ? { bcc } : {}) };
}
type DB = import("@cloudflare/workers-types").D1Database;
async function enroll(db: DB, subscription: z.infer<typeof device>) {
  const serialized = JSON.stringify(subscription);
  return db
    .prepare(
      `INSERT INTO preview_subscribers(endpoint,subscription)
    VALUES(?,?) ON CONFLICT(endpoint) DO UPDATE SET subscription=excluded.subscription
    WHERE json_extract(preview_subscribers.subscription,'$.keys.auth')=json_extract(excluded.subscription,'$.keys.auth')
    RETURNING id`,
    )
    .bind(subscription.endpoint, serialized)
    .first<number>("id");
}

// Public browser operations cannot enqueue deliveries or access another device list.
export async function manageSubscription(
  request: Request,
  db: DB,
  publicKey: string,
  enabled: boolean,
) {
  if (
    request.headers.get("origin") !== origin ||
    request.headers.get("content-type")?.split(";")[0] !== "application/json"
  )
    return reply({}, 403);
  if (Number(request.headers.get("content-length")) > 8192)
    return reply({}, 413);
  const raw = await request.text();
  if (raw.length > 8192) return reply({}, 413);
  let body;
  try {
    body = JSON.parse(raw);
  } catch {
    return reply({}, 400);
  }
  if (body?.action === "key") return reply({ key: publicKey, enabled });
  const parsed = device.safeParse(body?.subscription);
  if (!parsed.success) return reply({}, 400);
  const sub = parsed.data;
  if (body.action === "subscribe") {
    if (!enabled)
      return reply({ error: "Preview notifications are disabled." }, 403);
    try {
      await crypto.subtle.importKey(
        "raw",
        Uint8Array.from(
          atob(sub.keys.p256dh.replaceAll("-", "+").replaceAll("_", "/")),
          (ch) => ch.charCodeAt(0),
        ),
        { name: "ECDH", namedCurve: "P-256" },
        false,
        [],
      );
    } catch {
      return reply({}, 400);
    }
    const id = await enroll(db, sub);
    return id ? reply({ paired: true }) : reply({}, 409);
  }
  const match =
    "endpoint=? AND json_extract(subscription,'$.keys.auth')=? AND json_extract(subscription,'$.keys.p256dh')=?";
  const args = [sub.endpoint, sub.keys.auth, sub.keys.p256dh];
  if (body.action === "status")
    return reply({
      paired: !!(await db
        .prepare("SELECT 1 FROM preview_subscribers WHERE " + match)
        .bind(...args)
        .first()),
    });
  if (body.action === "remove") {
    await db
      .prepare("DELETE FROM preview_subscribers WHERE " + match)
      .bind(...args)
      .run();
    return reply({ removed: true });
  }
  return reply({}, 400);
}

export async function deliverPreview(
  request: Request,
  db: import("@cloudflare/workers-types").D1Database,
  secret: string,
  expectedHash: string,
  settings: { NOTIFICATIONS_ENABLED?: string; NOTIFICATION_EMAILS?: string },
) {
  const cfg = JSON.parse(secret);
  const auth = request.headers.get("authorization") || "";
  if (!auth.startsWith("Bearer ") || auth.length < 40) return reply({}, 403);
  const key = auth.slice(7);
  const setup = key === cfg.invite;
  const admin = key === cfg.admin;
  if (!setup && !admin && (await hash(key)) !== expectedHash)
    return reply({}, 403);
  const body = await request.json().catch(() => null);
  if (!body) return reply({}, 400);
  if (setup && body.action === "key") return reply({ key: cfg.publicKey });
  let target: number | null = null;
  let sub: string | null = null;
  const enabled =
    settings.NOTIFICATIONS_ENABLED?.trim().toLowerCase() === "true";
  const recipients = notificationRecipients(settings.NOTIFICATION_EMAILS);
  if (
    !enabled &&
    (admin || (setup && !["status", "remove"].includes(body.action)))
  )
    return reply({ error: "Notifications are disabled on CMS preview." }, 403);
  if (enabled && !setup && !recipients)
    return reply({ error: "Invalid notification recipients" }, 503);
  const repeat = setup && body.action === "test";
  if (setup && (repeat || body.action === "status")) {
    const row = await db
      .prepare(
        "SELECT id,subscription FROM preview_subscribers WHERE endpoint=?",
      )
      .bind(body.endpoint ?? "")
      .first<{ id: number; subscription: string }>();
    if (!repeat) return reply({ paired: !!row });
    if (!row) return reply({ error: "Pair this browser before testing." }, 403);
    target = row.id;
    sub = row.subscription;
  } else if (setup) {
    if (body.action === "remove") {
      await db
        .prepare("DELETE FROM preview_subscribers WHERE endpoint=?")
        .bind(body.endpoint ?? "")
        .run();
      return reply({ removed: true });
    }
    const parsed = device.safeParse(body.subscription);
    if (!parsed.success)
      return reply(
        {
          error:
            "Unsupported push subscription field: " +
            parsed.error.issues.map((e) => e.path.join(".")).join(", "),
        },
        400,
      );
    target = await enroll(db, parsed.data);
    if (!target) return reply({ error: "Subscription conflict" }, 409);
    sub = JSON.stringify(parsed.data);
  }
  const test = setup || admin;
  // Concurrent clicks within the same 30-second window share a delivery record.
  const suffix = repeat ? "/repeat/" + Math.floor(Date.now() / 30000) : "";
  const testNotice = {
    item: setup
      ? "test/device/" + (await hash(sub!)).slice(0, 24) + suffix
      : "test/email",
    kind: "Delivery test",
    title: "Pompei Church notifications are ready",
    path: "/events/",
  };
  const result = z
    .array(notice)
    .min(1)
    .safeParse(test ? [testNotice] : body.catalog);
  if (!result.success) return reply({}, 400);
  const catalog = result.data;
  // Temporary isolation for the 50DF rehearsal. Never send to another device or inbox.
  if (!test && catalog.some(n => n.title.includes("50DF"))) {
    if(!recipients || recipients.bcc || await hash(recipients.to[0])!=="42a95e4ea362debc4797661ea29f627fa4c7f218ca17237d6823cd86f2cdacfc")
      return reply({error:"Unexpected preview recipients"},403);
    target=1;
    for (const n of catalog.filter(n=>n.title.includes("50DF"))) {
      n.kind="[CMS TEST 50DF] "+n.kind;
      n.subject="[CMS TEST 50DF] "+n.subject;
      n.html="<strong>CMS TEST ONLY. Please disregard.</strong>"+n.html;
    }
  }
  const records = JSON.stringify(catalog.map((n) => ({ id: n.item, previous: n.previousItem })));
  // First deployment records the archive without contacting any recipients.
  const seed =
    !test &&
    !(await db
      .prepare("SELECT 1 FROM preview_publications WHERE item='@baseline'")
      .first());
  const statements = [];
  if (catalog.some((n) => n.previousItem))
    statements.push(
      db.prepare(
        `INSERT OR IGNORE INTO preview_publications(item)
         SELECT json_extract(value,'$.id') FROM json_each(?)
         WHERE json_extract(value,'$.previous') IN (SELECT item FROM preview_publications)`,
      ).bind(records),
    );
  if (!enabled) {
    statements.push(
      db.prepare(
        "UPDATE preview_outbox SET state='skipped',changed=unixepoch() WHERE state='pending' OR (state='sending' AND changed<unixepoch()-300)",
      ),
    );
  } else if (!seed) {
    // Snapshot current recipients in the same D1 transaction as first publication.
    const fresh =
      "NOT EXISTS(SELECT 1 FROM preview_publications WHERE item=json_extract(value,'$.id'))";
    if (!setup)
      statements.push(
        db
          .prepare(
            `INSERT OR IGNORE INTO preview_outbox(item,channel,recipient)
      SELECT json_extract(value,'$.id'),'email',0 FROM json_each(?) WHERE ${fresh}`,
          )
          .bind(records),
      );
    if (!admin)
      statements.push(
        db
          .prepare(
            `INSERT OR IGNORE INTO preview_outbox(item,channel,recipient)
      SELECT json_extract(value,'$.id'),'push',s.id FROM json_each(?) CROSS JOIN preview_subscribers s
      WHERE (? IS NULL OR s.id=?) AND ${fresh}`,
          )
          .bind(records, target, target),
      );
  }
  statements.push(
    db
      .prepare(
        "INSERT OR IGNORE INTO preview_publications(item) SELECT json_extract(value,'$.id') FROM json_each(?)",
      )
      .bind(records),
  );
  if (seed)
    statements.push(
      db.prepare(
        "INSERT OR IGNORE INTO preview_publications(item) VALUES('@baseline')",
      ),
    );
  await db.batch(statements);
  if (!enabled)
    return reply({ disabled: true, checked: catalog.length, sent: 0 });
  const pending = await db
    .prepare(
      `SELECT item,channel,recipient FROM preview_outbox WHERE item IN (SELECT json_extract(value,'$.id') FROM json_each(?))
 AND (state='pending' OR (state='sending' AND changed<unixepoch()-300)) AND attempts<3 ORDER BY attempts,changed LIMIT 11`,
    )
    .bind(records)
    .all<{ item: string; channel: string; recipient: number }>();
  let providerStatus: number | undefined;
  let sent = 0,
    failed = 0;
  for (const { item, channel, recipient } of pending.results.slice(0, 10)) {
    const n = catalog.find((x) => x.item === item)!;
    const claim = await db
      .prepare(
        "UPDATE preview_outbox SET state='sending', attempts=attempts+1,changed=unixepoch() WHERE item=? AND channel=? AND recipient=? AND attempts<3 AND (state='pending' OR (state='sending' AND changed<unixepoch()-300))",
      )
      .bind(item, channel, recipient)
      .run();
    if (!claim.meta.changes) continue;
    if (channel === "push")
      sub = await db
        .prepare("SELECT subscription FROM preview_subscribers WHERE id=?")
        .bind(recipient)
        .first<string>("subscription");
    let state = "pending";
    const title = test ? "[CMS TEST] " + n.kind : n.kind;
    const link = origin + n.path;
    const token = await hash(item);
    try {
      if (channel === "email") {
        const invitation = admin
          ? "\n\nTo pair your test browser, open this private link on your device. Please do not forward it.\n" +
            origin +
            "/cms-notifications/#" +
            cfg.invite
          : "";
        const res = await fetch("https://api.resend.com/emails", {
          method: "POST",
          redirect: "manual",
          headers: {
            Authorization: "Bearer " + cfg.api,
            "Content-Type": "application/json",
            "Idempotency-Key": "cms-preview-" + token,
          },
          body: JSON.stringify({
            from: "Pompei Church <notification@pompeichurch.in>",
            ...(admin ? { to: recipients!.to } : recipients!),
            subject: (n.subject || title + " — " + n.title).replace(
              /[\r\n]/g,
              " ",
            ),
            html: n.html,
            text:
              n.title +
              "\n" +
              (n.details || "") +
              "\n" +
              link +
              invitation +
              "\n\nCMS preview only. No parish mailing list was contacted.",
          }),
        });
        if (res.ok) state = "sent";
        else console.error("Preview email provider status", res.status);
      } else if (sub) {
        const subscription: PushSubscription = JSON.parse(sub);
        const payload = await buildPushPayload(
          {
            data: {
              title,
              body: n.pushBody ?? n.title,
              icon: "/church-logo.webp",
              ...(n.image ? { image: origin + n.image } : {}),
              data: { url: link },
            },
            options: { ttl: 600, topic: token.slice(0, 32) },
          },
          subscription,
          {
            publicKey: cfg.publicKey,
            privateKey: cfg.privateKey,
            subject: "mailto:notification@pompeichurch.in",
          },
        );
        const res = await fetch(subscription.endpoint, {
          ...payload,
          signal: AbortSignal.timeout(10000),
          redirect: "manual",
        });
        providerStatus = res.status;
        if (res.ok) state = "sent";
        else if ([404, 410].includes(res.status)) {
          await db
            .prepare("DELETE FROM preview_subscribers WHERE subscription=?")
            .bind(sub)
            .run();
          state = "expired";
          sub = null;
        }
      } else state = "expired";
    } catch {
      console.error("CMS preview delivery failed", channel);
    }
    if (state === "sent") sent++;
    if (state === "pending") failed++;
    await db
      .prepare(
        "UPDATE preview_outbox SET state=CASE WHEN ?='pending' AND attempts>=3 THEN 'failed' ELSE ? END,changed=unixepoch() WHERE item=? AND channel=? AND recipient=? AND state='sending'",
      )
      .bind(state, state, item, channel, recipient)
      .run();
  }
  if (
    setup &&
    (failed ||
      !sub ||
      (!sent &&
        !(await db
          .prepare(
            "SELECT 1 FROM preview_outbox WHERE item=? AND channel='push' AND state='sent'",
          )
          .bind(testNotice.item)
          .first())))
  ) {
    return reply(
      {
        error:
          "Test push failed (" +
          (providerStatus ?? "provider unavailable") +
          "). Open the invitation in Safari or Chrome.",
      },
      502,
    );
  }
  return reply(
    {
      seed,
      checked: catalog.length,
      paired: !!target,
      sent,
      failed,
      more: pending.results.length > 10,
    },
    failed || pending.results.length > 10 ? 503 : 200,
  );
}
