// Shows the playground and the demos with the local build in place of the CDN file.
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, resolve, sep } from "node:path";

const root = resolve("docs");
const types = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript" };
const port = Number(process.env.PORT ?? 4180);

createServer(async (request, response) => {
  try {
    const { pathname } = new URL(request.url, "http://localhost");
    const local = pathname === "/dpdp.min.js";
    const file = local
      ? resolve("dist/dpdp.min.js")
      : resolve(root, `.${decodeURIComponent(pathname).replace(/\/$/, "/index.html")}`);
    if (!local && !file.startsWith(root + sep)) throw new Error("outside the folder");
    let body = await readFile(file, "utf8");
    if (extname(file) === ".html") {
      body = body.replace(
        /<script\s+src="https:\/\/cdn\.jsdelivr\.net\/[^"]+"\s+integrity="[^"]+"\s+crossorigin="anonymous"/,
        '<script src="/dpdp.min.js"',
      );
    }
    const type = types[extname(file)] ?? "text/plain";
    response.writeHead(200, { "content-type": `${type}; charset=utf-8` }).end(body);
  } catch {
    response.writeHead(404).end("Not found");
  }
}).listen(port, "localhost", () => console.log(`http://localhost:${port}/`));
