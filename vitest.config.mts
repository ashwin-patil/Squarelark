import { availableParallelism } from "node:os";
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["tests/app/**/*.test.ts"],
    maxWorkers: Math.min(4, Math.max(1, availableParallelism() - 1)),
  },
});
