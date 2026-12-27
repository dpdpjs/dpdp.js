import { defineConfig } from "tsdown";
import pkg from "./package.json" with { type: "json" };

const browser = {
  platform: "browser" as const,
  target: ["chrome111", "firefox115", "safari16.4"],
  sourcemap: true,
  clean: false,
  define: { __DPDP_VERSION__: JSON.stringify(pkg.version) },
};
const banner = `/*! DPDP.js ${pkg.version} | Apache-2.0 | https://github.com/dpdpjs/dpdp.js */`;

export default defineConfig([
  {
    entry: {
      index: "src/server/index.ts",
      sqlite: "src/stores/sqlite.ts",
      postgres: "src/stores/postgres.ts",
      testing: "src/stores/testing.ts",
    },
    format: "esm",
    platform: "node",
    target: "node22",
    dts: true,
    sourcemap: true,
    fixedExtension: false,
  },
  {
    ...browser,
    entry: { browser: "src/browser/index.ts" },
    format: "esm",
    dts: true,
    fixedExtension: false,
  },
  ...[false, true].map((minify) => ({
    ...browser,
    entry: { dpdp: "src/browser/global.ts" },
    format: "iife" as const,
    globalName: "DPDP",
    dts: false,
    minify,
    banner,
    outputOptions: { entryFileNames: minify ? "dpdp.min.js" : "dpdp.js" },
  })),
]);
