import { defineConfig } from "cf/config";

export default defineConfig({
  worker: {
    name: "pompei-church-hybrid",
    compatibilityDate: "2026-12-18",
    observability: {
      enabled: true,
      logs: { enabled: true },
      traces: { enabled: true, headSamplingRate: 0.05 },
      issues: { enabled: true },
    },
  },
});
