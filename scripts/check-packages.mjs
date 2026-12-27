// Packs every public package and checks its contents, exports and types.
import { execFile } from "node:child_process";
import { mkdtempSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { publint } from "publint";
import { formatMessage } from "publint/utils";
import { promisify } from "node:util";

const run = promisify(execFile);
const shell = process.platform === "win32";
const out = mkdtempSync(join(tmpdir(), "dpdp-pack-"));
let failed = false;

try {
  await Promise.all(
    readdirSync("packages").map(async (name) => {
      const pkgDir = join("packages", name);
      const lines = [];
      const { messages, pkg } = await publint({ pkgDir, strict: true, pack: false });
      for (const message of messages) {
        // The script-tag files are classic scripts on purpose. Nobody imports them.
        if (
          message.code === "FILE_INVALID_FORMAT" &&
          /^\.\/dpdp(\.min)?\.js$/.test(message.path[1])
        ) {
          continue;
        }
        failed = true;
        lines.push(`  publint: ${formatMessage(message, pkg)}`);
      }
      const packed = await run("npm", ["pack", "--json", "--pack-destination", out], {
        cwd: pkgDir,
        shell,
      });
      const report = JSON.parse(packed.stdout);
      const [info] = Array.isArray(report) ? report : Object.values(report);
      const stray = info.files.filter(
        ({ path }) => !/^(dist\/|package\.json$|README\.md$|LICENSE$|CHANGELOG\.md$)/.test(path),
      );
      if (stray.length > 0 || !info.files.some(({ path }) => path === "README.md")) {
        failed = true;
        lines.push(`  unexpected or missing files: ${stray.map(({ path }) => path).join(", ")}`);
      }
      const tarball = join(out, info.filename.replace("@", "").replace("/", "-"));
      const attw = ["exec", "attw", tarball, "--profile", "esm-only", "--no-emoji"];
      if (name === "browser") {
        attw.push(
          "--exclude-entrypoints",
          "dpdp.js",
          "dpdp.min.js",
          "dpdp.esm.min.js",
          "integrity.json",
        );
      }
      try {
        await run("pnpm", attw, { shell });
      } catch (error) {
        failed = true;
        lines.push(`  attw: ${error.stdout || error.message}`);
      }
      console.log(
        [`${info.name}: ${info.files.length} files, ${info.size} bytes packed`, ...lines].join(
          "\n",
        ),
      );
    }),
  );
} finally {
  rmSync(out, { recursive: true, force: true });
}
process.exitCode = failed ? 1 : 0;
