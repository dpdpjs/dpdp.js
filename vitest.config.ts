import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const src = (path: string) => fileURLToPath(new URL(`./packages/${path}`, import.meta.url));

export default defineConfig({
  define: { __DPDP_VERSION__: JSON.stringify("test") },
  resolve: {
    alias: [
      { find: /^@dpdpjs\/([a-z]+)$/, replacement: src("$1/src/index.ts") },
      { find: /^@dpdpjs\/([a-z]+)\/([a-z]+)$/, replacement: src("$1/src/$2.ts") },
    ],
  },
  test: { include: ["packages/*/test/**/*.test.ts", "examples/*/test/**/*.test.mjs"] },
});
