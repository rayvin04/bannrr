import { bindings, defineConfig, defineWorker } from "cf/config";

export default defineConfig({
  accountId: "dbc9dab567ad64a51b2769db85e08eb3",
  worker: defineWorker({
    name: "bannrr",
    entrypoint: "vinext/server/fetch-handler",
    compatibilityDate: "2027-01-01",
    compatibilityFlags: ["nodejs_compat"],
    observability: {
      enabled: true,
      traces: {
        enabled: true,
      },
    },
    assets: {
      htmlHandling: "none",
      notFoundHandling: "none",
      runWorkerFirst: ["/*", "!/_next/static/*", "!/*/_next/static/*"],
    },
    env: {
      ASSETS: bindings.assets(),
    },
  }),
});
