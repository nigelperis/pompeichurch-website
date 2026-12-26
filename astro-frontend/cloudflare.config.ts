import { defineConfig } from "cf/config";

// The dedicated branch Worker is served only by its dashboard-managed
// preview.pompeichurch.in/* route. PR previews use the hybrid Worker.
const branchPreview = process.env.POMPEI_BRANCH_PREVIEW === "true";

export default defineConfig({
  worker: {
    name: branchPreview ? "pompei-preview-router" : "pompei-church-hybrid",
    ...(branchPreview && { workersDev: false, previewUrls: false }),
    compatibilityDate: "2026-12-18",
    observability: {
      enabled: true,
      logs: { enabled: true },
      traces: { enabled: true, headSamplingRate: 0.05 },
      issues: { enabled: true },
    },
  },
});
