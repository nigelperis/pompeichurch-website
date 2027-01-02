import type { APIRoute } from "astro";
import {
  deliverPreview,
  origin,
  reply,
} from "~/services/preview-notifications";
export const POST: APIRoute = async ({ request, url }) => {
  if (
    url.origin !== origin ||
    import.meta.env.PUBLIC_CMS_NOTIFICATIONS !== "true"
  )
    return reply({}, 404);
  const { env } = await import("cloudflare:workers");
  const db = env.CMS_NOTIFY;
  if (!db || !env.CMS_TEST_CONFIG) return reply({}, 503);
  return deliverPreview(
    request,
    db,
    env.CMS_TEST_CONFIG,
    import.meta.env.PUBLIC_CMS_NOTIFY_HASH,
    env,
  );
};
