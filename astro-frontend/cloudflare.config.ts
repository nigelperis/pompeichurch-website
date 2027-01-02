import { bindings, defineConfig } from "cf/config";

// Each branch preview has its own dashboard-managed hostname.
const cmsPreview = process.env.POMPEI_CMS_PREVIEW === "true";
const branchPreview = process.env.POMPEI_BRANCH_PREVIEW === "true";

export default defineConfig({
  worker: {
    name: cmsPreview
      ? "pompei-cms-preview"
      : branchPreview
        ? "pompei-preview-router"
        : "pompei-church-hybrid",
    ...((branchPreview || cmsPreview) && {
      workersDev: false,
      previewUrls: false,
    }),
    ...(cmsPreview && {
      env: {
        NOTIFICATIONS_ENABLED: bindings.secret(),
        NOTIFICATION_EMAILS: bindings.secret(),
        CMS_TEST_CONFIG: bindings.secret(),
        CMS_NOTIFY: bindings.d1({ id: "7cc8b5bb-61e1-46fd-9ab4-c5c15a749b33" }),
        FALKEM: bindings.r2({ name: "pompei-cms-preview-media" }),
      },
    }),
    compatibilityDate: "2026-12-18",
    observability: {
      enabled: true,
      logs: { enabled: true },
      traces: { enabled: true, headSamplingRate: 0.05 },
      issues: { enabled: true },
    },
  },
});
