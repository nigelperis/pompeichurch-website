declare module "cloudflare:workers" {
  export const env: {
    FALKEM?: import("@cloudflare/workers-types").R2Bucket;
  };
}
