import { bindings, defineConfig } from "cf/config";

export default defineConfig({
  worker: {
    name: "tvbox-t4-api",
    entrypoint: "./src/index.ts",
    compatibilityDate: "2026-12-05",
    compatibilityFlags: ["nodejs_compat"],
    domains: ["tvbox.hcxdm26.dpdns.org"],
    env: {
      DANMAKU_PROXY: bindings.text("https://danmu.hcxdm26.dpdns.org/danmu2026x"),
    },
    observability: {
      enabled: true,
      logs: { enabled: true, headSamplingRate: 1 },
      traces: { enabled: true, headSamplingRate: 0.1 },
    },
  },
});
