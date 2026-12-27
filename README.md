<img src="https://raw.githubusercontent.com/dpdpjs/dpdp.js/main/assets/logo.svg" alt="" width="96" height="96">

# DPDP.js

**Ask for consent on any website, and keep the proof on your own server.** Made for India's Digital Personal Data Protection Act, 2023 and the DPDP Rules, 2025.

One npm package, one function on the server, and one script tag on the page.

**[Try the live demo](https://dpdpjs.github.io/dpdp.js/)**

> **Status: early release.** The API can change before 1.0. No lawyer has reviewed this project. Installing it does not make an organisation compliant, and DPDP.js is not a registered Consent Manager.

## Quick start

You need Node.js 22.13 or later.

```sh
npm install dpdp.js
```

**1. The server.** This file is complete. It creates the database file and the table by itself.

```js
// server.js
import { createServer } from "node:http";
import { createDpdp } from "dpdp.js";
import { sqlite } from "dpdp.js/sqlite";

const dpdp = createDpdp({
  store: sqlite("consent.db"),
  secret: process.env.DPDP_SECRET, // 32 or more random characters
  secureCookie: process.env.NODE_ENV === "production", // false only on http://localhost
  purposes: [
    {
      id: "analytics",
      name: "Analytics",
      description: "We count visits to learn which pages need work.",
      dataItems: ["Pages you open", "Device type"],
    },
  ],
  notice: {
    version: "2027-01",
    title: "Your privacy choices",
    summary: "We ask for your consent for the purposes below. You can say no.",
    rightsUrl: "/privacy#rights",
    complaintUrl: "/privacy#complaint",
    contact: "privacy@example.com",
  },
});

const page = `<!doctype html>
<html lang="en">
  <title>My website</title>
  <h1>My website</h1>
  <script src="/api/privacy/dpdp.js" data-dpdp></script>
</html>`;

createServer((request, response) =>
  dpdp.handler(request, response, () => {
    response.setHeader("content-type", "text/html; charset=utf-8");
    response.end(page);
  }),
).listen(3000);
```

**2. The page.** It is the one line you see in the example:

```html
<script src="/api/privacy/dpdp.js" data-dpdp></script>
```

**3. Run it.** Set `"type": "module"` in your `package.json` first.

```sh
DPDP_SECRET=replace-this-with-32-random-characters node server.js
```

Open <http://localhost:3000>. The banner asks once, and the server remembers the answer.

With Express, use `app.use(dpdp.handler)`.

## Use a CDN

Load the browser script from jsDelivr, and point it at your server:

```html
<script
  src="https://cdn.jsdelivr.net/npm/dpdp.js@0.1.1/dist/dpdp.min.js"
  integrity="sha384-mEb4rzySQlZXSkDwu5ZPGBTsaGtLbVzXTAGcZdhcmpOGEkWjHZtNwPJrPEPcFofv"
  crossorigin="anonymous"
  data-dpdp="/api/privacy"
></script>
```

The [CDN guide](docs/cdn.md) also has a page you can try in one minute without a server.

## Check consent before you use data

```js
if (await dpdp.hasConsent("user_42", "analytics")) {
  // count the visit
}
```

## What you get

- A banner and a preference centre that work with a keyboard, a screen reader and a phone. "Accept all" and "Reject all" look the same, and nothing is switched on in advance.
- A button to change or withdraw choices at any time, and an `onWithdraw` function to stop your other systems. It is repeated after an error or a crash.
- A history of every grant, refusal and withdrawal, with server time and notice version. `verifyHistory` finds records that somebody changed.
- Scripts that wait for consent, if you mark them. Other scripts are never touched.
- SQLite and PostgreSQL. No hosted service, no telemetry and no third-party runtime packages.

The browser script is about 8 kB after gzip.

## Documentation

- [CDN guide](docs/cdn.md): copy-paste examples for any website
- [Guide](docs/guide.md): options, sign-in, PostgreSQL, withdrawal, languages, styling and problems
- [What the law asks, and what DPDP.js covers](docs/law.md)
- [Security](docs/security.md): checklist and known limits
- [Design](docs/design.md): how it works, decisions and plans
- [Example website](examples/website)

## Contributing

Read [CONTRIBUTING.md](CONTRIBUTING.md). Report security problems in private, as [SECURITY.md](SECURITY.md) explains.

[Apache-2.0](LICENSE)
