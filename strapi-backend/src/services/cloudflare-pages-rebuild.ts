const rebuildContentTypes = new Set([
  "api::event.event",
  "api::obituary.obituary",
  "api::parishioners-achievement.parishioners-achievement",
  "api::pompeichem-falkem.pompeichem-falkem",
  "api::upcoming-event.upcoming-event",
  "api::association.association",
  "api::gallery.gallery",
  "api::landing-page-carousel.landing-page-carousel",
  "api::ward.ward",
]);

interface DocumentContext {
  action: string;
  uid: string;
  params: { status?: string };
}

interface Strapi {
  log: {
    info(message: string): void;
    error(message: string, error?: unknown): void;
  };
}

export function createCloudflarePagesRebuildMiddleware(strapi: Strapi) {
  return async (context: DocumentContext, next: () => Promise<any>) => {
    const result = await next();
    const isMutation = [
      "create",
      "update",
      "publish",
      "unpublish",
      "delete",
      "deleteMany",
    ].includes(context.action);

    if (
      !isMutation ||
      !rebuildContentTypes.has(context.uid) ||
      (context.action === "update" && context.params.status !== "published")
    ) {
      return result;
    }

    const deployHookUrl = process.env.CLOUDFLARE_PAGES_DEPLOY_HOOK_URL?.trim();
    if (!deployHookUrl) return result;

    try {
      const response = await fetch(deployHookUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          source: "strapi",
          uid: context.uid,
          action: context.action,
        }),
      });
      if (!response.ok) {
        throw new Error(`Cloudflare deploy hook returned ${response.status}`);
      }
      strapi.log.info(
        `Triggered Cloudflare Pages rebuild for ${context.uid} (${context.action}).`,
      );
    } catch (error) {
      strapi.log.error(
        `Failed to trigger Cloudflare Pages rebuild for ${context.uid}.`,
        error,
      );
    }
    return result;
  };
}
