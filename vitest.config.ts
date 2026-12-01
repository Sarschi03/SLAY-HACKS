import { defineConfig } from "vitest/config";
export default defineConfig({
  test: {
    environment: "edge-runtime",
    include: ["tests/backend/**/*.test.ts"],
    testTimeout: 20000,
  },
});
