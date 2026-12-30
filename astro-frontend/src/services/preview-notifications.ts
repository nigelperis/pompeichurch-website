import {
  buildPushPayload,
  type PushSubscription,
} from "@block65/webcrypto-web-push";
import { z } from "astro/zod";
export const origin = "https://cms-preview.pompeichurch.in";
const notice = z.object({
  item: z.string().min(1),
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
  let sub = await db
    .prepare("SELECT subscription FROM preview_device WHERE id=1")
    .first<string>("subscription");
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
    const paired = !!sub && JSON.parse(sub).endpoint === body.endpoint;
    if (!repeat) return reply({ paired });
    if (!paired)
      return reply({ error: "Pair this browser before testing." }, 403);
  } else if (setup) {
    if (body.action === "remove") {
      if (sub && JSON.parse(sub).endpoint === body.endpoint)
        await db
          .prepare("DELETE FROM preview_device WHERE id=1 AND subscription=?")
          .bind(sub)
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
    const serialized = JSON.stringify(parsed.data);
    await db
      .prepare(
        "INSERT OR IGNORE INTO preview_device(id,subscription) VALUES(1,?)",
      )
      .bind(serialized)
      .run();
    sub = await db
      .prepare("SELECT subscription FROM preview_device WHERE id=1")
      .first<string>("subscription");
    if (sub !== serialized)
      return reply({ error: "A test device is already paired" }, 409);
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
  const records = JSON.stringify(catalog.map((n) => ({ id: n.item })));
  // First deployment records the archive without contacting any recipients.
  const seed =
    !test &&
    !(await db
      .prepare("SELECT 1 FROM preview_publications WHERE item='@baseline'")
      .first());
  const statements = [];
  if (!enabled) {
    statements.push(
      db.prepare(
        "UPDATE preview_delivery SET state='skipped',changed=unixepoch() WHERE state='pending' OR (state='sending' AND changed<unixepoch()-300)",
      ),
    );
  } else if (!seed) {
    for (const channel of setup
      ? ["push"]
      : admin
        ? ["email"]
        : sub
          ? ["email", "push"]
          : ["email"]) {
      statements.push(
        db
          .prepare(
            `INSERT OR IGNORE INTO preview_delivery(item,channel)
 SELECT json_extract(value,'$.id'),? FROM json_each(?) WHERE NOT EXISTS(SELECT 1 FROM preview_publications WHERE item=json_extract(value,'$.id'))`,
          )
          .bind(channel, records),
      );
    }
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
      `SELECT item,channel FROM preview_delivery WHERE item IN (SELECT json_extract(value,'$.id') FROM json_each(?))
 AND (state='pending' OR (state='sending' AND changed<unixepoch()-300)) AND attempts<3 LIMIT 6`,
    )
    .bind(records)
    .all<{ item: string; channel: string }>();
  let providerStatus: number | undefined;
  let sent = 0,
    failed = 0;
  for (const { item, channel } of pending.results) {
    const n = catalog.find((x) => x.item === item)!;
    const claim = await db
      .prepare(
        "UPDATE preview_delivery SET state='sending', attempts=attempts+1,changed=unixepoch() WHERE item=? AND channel=? AND attempts<3 AND (state='pending' OR (state='sending' AND changed<unixepoch()-300))",
      )
      .bind(item, channel)
      .run();
    if (!claim.meta.changes) continue;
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
          redirect: "manual",
        });
        providerStatus = res.status;
        if (res.ok) state = "sent";
        else if ([404, 410].includes(res.status)) {
          await db
            .prepare("DELETE FROM preview_device WHERE subscription=?")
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
        "UPDATE preview_delivery SET state=?,changed=unixepoch() WHERE item=? AND channel=?",
      )
      .bind(state, item, channel)
      .run();
  }
  if (
    setup &&
    (failed ||
      !sub ||
      (!sent &&
        !(await db
          .prepare(
            "SELECT 1 FROM preview_delivery WHERE item=? AND channel='push' AND state='sent'",
          )
          .bind(testNotice.item)
          .first())))
  ) {
    if (sub && !repeat)
      await db
        .prepare("DELETE FROM preview_device WHERE subscription=?")
        .bind(sub)
        .run();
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
    { seed, checked: catalog.length, paired: !!sub, sent, failed },
    failed || pending.results.length === 6 ? 503 : 200,
  );
}
