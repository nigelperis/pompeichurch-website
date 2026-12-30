declare module "cloudflare:workers" {
  export const env: {
    CMS_NOTIFY?: import("@cloudflare/workers-types").D1Database;
    CMS_TEST_CONFIG?: string;
    FALKEM?: import("@cloudflare/workers-types").R2Bucket;
  };
}
