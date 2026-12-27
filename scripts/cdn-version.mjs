// Puts the current version and its hash into the CDN examples. Runs before a release, after the build.
import { readFileSync, writeFileSync } from "node:fs";

const { version, files } = JSON.parse(readFileSync("dist/integrity.json", "utf8"));
for (const name of ["README.md", "docs/cdn.md", "docs/index.html", "examples/cdn/index.html"]) {
  const text = readFileSync(name, "utf8");
  const next = text
    .replace(/dpdp\.js@\d+\.\d+\.\d+\//g, `dpdp.js@${version}/`)
    .replace(/sha384-[A-Za-z0-9+/=]{64}/g, files["dpdp.min.js"]);
  writeFileSync(name, next);
  console.log(`${name}: ${version}`);
}
