declare module "cloudflare:workers" {
  export const env: {
    CMS_NOTIFY?: import("@cloudflare/workers-types").D1Database;
    NOTIFICATIONS_ENABLED?: string;
    NOTIFICATION_EMAILS?: string;
    CMS_TEST_CONFIG?: string;
    FALKEM?: import("@cloudflare/workers-types").R2Bucket;
  };
}
