import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "edge-runtime",
    env: { CONVEX_CLOUD_URL: "https://test.convex.cloud", SITE_URL: "http://localhost:3001" },
    server: { deps: { inline: ["convex-test", "@convex-dev/auth"] } },
  },
});
