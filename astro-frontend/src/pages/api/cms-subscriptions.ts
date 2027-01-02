import type { APIRoute } from "astro";
import {
  manageSubscription,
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
  if (!env.CMS_NOTIFY || !env.CMS_TEST_CONFIG) return reply({}, 503);
  return manageSubscription(
    request,
    env.CMS_NOTIFY,
    JSON.parse(env.CMS_TEST_CONFIG).publicKey,
    env.NOTIFICATIONS_ENABLED?.trim().toLowerCase() === "true",
  );
};
