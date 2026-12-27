// Writes Subresource Integrity hashes for the script-tag files. Runs inside packages/browser.
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";

const { version } = JSON.parse(readFileSync("package.json", "utf8"));
const files = Object.fromEntries(
  ["dpdp.js", "dpdp.min.js", "dpdp.esm.min.js"].map((name) => [
    name,
    `sha384-${createHash("sha384")
      .update(readFileSync(`dist/${name}`))
      .digest("base64")}`,
  ]),
);
writeFileSync("dist/integrity.json", `${JSON.stringify({ version, files }, null, 2)}\n`);
