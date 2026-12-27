# Quick start

This guide adds consent to a plain HTML site with a Node.js server. You need Node.js 22.13 or later.

::: warning
The packages are not on npm yet. Until the first release, clone the repository and run `pnpm example`, which contains the same code.
:::

## 1. Install

```sh
npm install @dpdpjs/browser @dpdpjs/consent @dpdpjs/core @dpdpjs/storage
```

The packages are ES modules. Use `"type": "module"` in your `package.json`, or name your files `.mjs`.

## 2. Describe your purposes and notice

```js
// privacy.config.js
import { definePrivacyConfig } from "@dpdpjs/core";

export const privacyConfig = definePrivacyConfig({
  purposes: [
    {
      id: "analytics",
      name: "Analytics",
      description: "We count visits to learn which pages need work.",
      dataItems: ["Pages you open", "Device type"],
      basis: "consent",
    },
  ],
  notice: {
    id: "website",
    version: "2027-01",
    language: "en",
    label: "English",
    title: "Your privacy choices",
    summary: "We ask for your consent for the purposes below. You can say no.",
    links: { rights: "/privacy#rights", complaint: "/privacy#complaint" },
    contact: "privacy@example.com",
  },
});
```

## 3. Add the server

```js
// server.js
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { fileURLToPath } from "node:url";
import { createConsentEngine } from "@dpdpjs/consent";
import { createAnonymousIdentity, createConsentHandler } from "@dpdpjs/consent/http";
import { toNodeListener } from "@dpdpjs/consent/node";
import { MemoryConsentStore } from "@dpdpjs/storage";
import { privacyConfig } from "./privacy.config.js";

const privacyApi = toNodeListener(
  createConsentHandler({
    engine: createConsentEngine({ ...privacyConfig, store: new MemoryConsentStore() }),
    identify: createAnonymousIdentity({
      secret: process.env.DPDP_SECRET, // 32 or more random characters
      secure: process.env.NODE_ENV === "production", // false only on http://localhost
    }),
    onError: console.error,
  }),
);

const sdk = fileURLToPath(import.meta.resolve("@dpdpjs/browser/dpdp.min.js"));

createServer(async (request, response) => {
  if (request.url.startsWith("/api/privacy/")) return privacyApi(request, response);
  if (request.url === "/assets/dpdp.min.js") {
    response.setHeader("content-type", "text/javascript");
    return response.end(await readFile(sdk));
  }
  response.setHeader("content-type", "text/html; charset=utf-8");
  response.end(await readFile("index.html"));
}).listen(3000);
```

## 4. Add the page

```html
<!-- index.html -->
<!doctype html>
<html lang="en">
  <head>
    <title>My website</title>
  </head>
  <body>
    <h1>My website</h1>
    <button type="button" data-dpdp-open>Privacy choices</button>

    <script src="/assets/dpdp.min.js"></script>
    <script>
      DPDP.init({ apiUrl: "/api/privacy" });
    </script>
  </body>
</html>
```

## 5. Run it

```sh
DPDP_SECRET=replace-this-with-32-random-characters node server.js
```

Open <http://localhost:3000> and choose. Reload the page: the banner stays away, because the server remembers.

## Before you go live

- Replace `MemoryConsentStore`. It forgets everything on restart. See [storage adapters](storage-adapters.md).
- For people who are signed in, write your own [`identify`](../api-reference/http.md#identify) function.
- Connect the systems that must stop after a [withdrawal](withdrawal.md).
- Read the [security guide](../security/index.md).
- Have a lawyer review your notice and the basis of each purpose.
