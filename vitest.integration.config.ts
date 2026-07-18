import { defineConfig } from "vitest/config";
import tsconfigPaths from "vite-tsconfig-paths";

export default defineConfig({
  plugins: [tsconfigPaths()],
  test: {
    environment: "node",
    include: ["tests/integration/**/*.test.ts"],
    globals: true,
    setupFiles: ["tests/setup.integration.ts"],
    // One worker, no parallel files: the module-level pg pool is never shared
    // across processes and the truncate/seed cycle never races.
    pool: "forks",
    maxWorkers: 1,
    fileParallelism: false,
    hookTimeout: 30000,
    testTimeout: 30000,
  },
});
