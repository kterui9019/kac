import { defineConfig } from "vitest/config";
export default defineConfig({
  test: {
    include: ["tests/**/*.test.ts"],
    coverage: {
      provider: "v8",
      include: [
        "src/**/*.ts",
        "src/**/*.tsx",
        "scripts/**/*.ts",
        "scripts/**/*.mjs",
      ],
      exclude: ["src/**/*.d.ts", "src/domain/types.ts"],
      thresholds: { lines: 80 },
      reporter: ["text", "json-summary"],
    },
  },
});
