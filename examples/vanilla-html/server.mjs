import { randomBytes } from "node:crypto";
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { fileURLToPath } from "node:url";
import { createConsentEngine } from "@dpdpjs/consent";
import { createAnonymousIdentity, createConsentHandler } from "@dpdpjs/consent/http";
import { toNodeListener } from "@dpdpjs/consent/node";
import { privacyConfig } from "./privacy.config.mjs";
import { SqliteConsentStore } from "./sqlite-store.mjs";

const port = Number(process.env.PORT ?? 4173);
const here = (path) => fileURLToPath(new URL(path, import.meta.url));

const store = new SqliteConsentStore(process.env.DATABASE ?? here("consent.sqlite"));

let secret = process.env.DPDP_SECRET;
if (!secret) {
  secret = randomBytes(32).toString("hex");
  console.warn("DPDP_SECRET is not set. Visitors get a new identity after every restart.");
}

const engine = createConsentEngine({
  ...privacyConfig,
  store,
  withdrawalHandlers: [
    {
      name: "mailing-list",
      purposes: ["marketing"],
      handle(event) {
        // Remove the person from your mailing list here.
        console.log(`withdrawal of "${event.purposeId}" passed to the mailing list`);
      },
    },
  ],
  onError: console.error,
});

const privacyApi = toNodeListener(
  createConsentHandler({
    engine,
    identify: createAnonymousIdentity({
      secret,
      // Plain HTTP on localhost. Keep the default (true) on a real site.
      secure: process.env.NODE_ENV === "production",
    }),
    onError: console.error,
  }),
);

const sdk = fileURLToPath(import.meta.resolve("@dpdpjs/browser/dpdp.min.js"));
const files = {
  "/": [here("public/index.html"), "text/html"],
  "/privacy.html": [here("public/privacy.html"), "text/html"],
  "/site.js": [here("public/site.js"), "text/javascript"],
  "/analytics.js": [here("public/analytics.js"), "text/javascript"],
  "/assets/dpdp.min.js": [sdk, "text/javascript"],
  "/assets/dpdp.esm.min.js": [sdk.replace("min.js", "esm.min.js"), "text/javascript"],
};

const server = createServer(async (request, response) => {
  const path = (request.url ?? "/").split("?")[0];
  if (path.startsWith("/api/privacy/")) return privacyApi(request, response);
  const file = Object.hasOwn(files, path) ? files[path] : undefined;
  if (!file) {
    response.writeHead(404).end("Not found");
    return;
  }
  response.writeHead(200, {
    "content-type": `${file[1]}; charset=utf-8`,
    "content-security-policy": "default-src 'self'; base-uri 'none'; frame-ancestors 'none'",
    "x-content-type-options": "nosniff",
  });
  response.end(await readFile(file[0]));
});

server.listen(port, "127.0.0.1", () => console.log(`Example shop: http://localhost:${port}`));
