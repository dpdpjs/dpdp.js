import { defineConfig } from "tsdown";
import pkg from "./package.json" with { type: "json" };

const shared = {
  platform: "browser" as const,
  target: ["chrome111", "firefox115", "safari16.4"],
  sourcemap: true,
  define: { __DPDP_VERSION__: JSON.stringify(pkg.version) },
};
const banner = `/*! DPDP.js ${pkg.version} | Apache-2.0 | https://github.com/dpdpjs/dpdp.js */`;
const bundled = {
  ...shared,
  dts: false,
  clean: false,
  deps: { alwaysBundle: [/^@dpdpjs\//] },
  banner,
};

export default defineConfig([
  { ...shared, entry: ["src/index.ts"], format: "esm", dts: true, fixedExtension: false },
  ...[false, true].map((minify) => ({
    ...bundled,
    entry: { dpdp: "src/index.ts" },
    format: "iife" as const,
    globalName: "DPDP",
    minify,
    outputOptions: { entryFileNames: minify ? "dpdp.min.js" : "dpdp.js" },
  })),
  {
    ...bundled,
    entry: { "dpdp.esm": "src/index.ts" },
    format: "esm" as const,
    minify: true,
    outputOptions: { entryFileNames: "dpdp.esm.min.js" },
  },
]);
