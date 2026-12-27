<h1>
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/dpdpjs/dpdp.js/main/assets/logo-wide-dark.svg">
    <img src="https://raw.githubusercontent.com/dpdpjs/dpdp.js/main/assets/logo-wide.svg" alt="DPDP.js" width="300">
  </picture>
</h1>

## Open-source consent banner for India's DPDP Act

**DPDP.js adds a consent and cookie banner to your website, and keeps the proof on your own server.** It is free, self-hosted consent management for the Digital Personal Data Protection Act, 2023 (DPDP Act or DPDPA) and the DPDP Rules, 2025. It works with plain JavaScript, TypeScript, Node.js and Express.

**[Try the live demo](https://dpdpjs.github.io/dpdp.js/)** · [Guide](docs/guide.md) · [Use it from a CDN](docs/cdn.md)

<img src="https://raw.githubusercontent.com/dpdpjs/dpdp.js/main/assets/banner.png" alt="DPDP consent banner that explains each purpose, with the buttons Accept all, Reject all and Choose" width="720">

It does three things:

1. **Asks** visitors before you use their data.
2. **Saves** every yes and no in your own database, with the time.
3. **Lets people change their mind** at any time.

> **Early release.** Things can change before version 1.0. No lawyer has reviewed this project. Installing it does not make an organisation compliant, and DPDP.js is not a registered Consent Manager.

## Quick start

You need [Node.js](https://nodejs.org) 22.13 or later. Start in an empty folder.

**1. Install it, and create a secret key.** The key signs the records. The second command saves it in a file named `.env`.

```sh
npm install dpdp.js
node -e "fs.appendFileSync('.env', '\nDPDP_SECRET=' + crypto.randomBytes(32).toString('hex') + '\n')"
```

**2. Save this file as `server.mjs`.** It is a complete website with a banner.

```js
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

**3. Start it.**

```sh
node --env-file=.env server.mjs
```

Open <http://localhost:3000> and choose something. Reload the page: the banner stays away, because the server remembers your answer.

Keep `.env` private and out of Git. If the key changes, visitors are asked again and old records can no longer be checked.

## Make it yours

Change these texts in `server.mjs`:

| Text                        | What to write                                                                  |
| --------------------------- | ------------------------------------------------------------------------------ |
| `name`, `description`       | One reason why you use data, in simple words                                   |
| `dataItems`                 | Exactly which data you use for it                                              |
| `title`, `summary`          | The first lines of the banner                                                  |
| `rightsUrl`, `complaintUrl` | Pages that explain how to use rights and complain                              |
| `contact`                   | Who answers questions about data                                               |
| `version`                   | A new value when the meaning changes. People who said yes are then asked again |

## Common tasks

**Add it to an Express app**

```js
app.use(dpdp.handler);
```

Then put this tag on every page:

```html
<script src="/api/privacy/dpdp.js" data-dpdp></script>
```

**Run a script only after a yes**

```html
<script type="text/plain" data-dpdp-purpose="analytics" src="/analytics.js"></script>
```

**Check for a yes on the server**

```js
if (await dpdp.hasConsent("user_42", "analytics")) {
  // use the data
}
```

`user_42` is your own ID for a person. The guide shows how to [connect people who are signed in](docs/guide.md#people-who-are-signed-in).

**Add your own button to change choices**

```html
<button type="button" data-dpdp-open>Privacy choices</button>
```

**Stop your other systems when someone changes their mind**

```js
createDpdp({
  // ...
  async onWithdraw({ userId, purpose }) {
    if (purpose === "marketing") await mailingList.remove(userId);
  },
});
```

From version 0.2.0, this runs again after an error or a crash until it succeeds.

**Load the browser script from a CDN**

```html
<script
  src="https://cdn.jsdelivr.net/npm/dpdp.js@0.4.1/dist/dpdp.min.js"
  integrity="sha384-eKLrROO09y2kVDqdlsq/tceobkuZw2XBgFIoZhUYWetHP2jVPQerbT2HYaVEktES"
  crossorigin="anonymous"
  data-dpdp="/api/privacy"
></script>
```

You still need the server for the proof. The [CDN guide](docs/cdn.md) also has a page to try without one.

## Questions about the DPDP Act

This is not legal advice. [What the law asks](docs/law.md) has the sections, the dates and the official sources.

**What is the DPDP Act?** India's law on digital personal data. People also call it the DPDPA. It says when a business may use personal data, and what people can ask for.

**When does it start?** Most duties for websites start in mid-May 2027, 18 months after the Rules were published in November 2025.

**Does my website need a cookie banner in India?** The Act and the Rules do not mention cookies. They apply when a cookie or a script uses personal data. If you rely on consent for that, you must give a clear notice first.

**What must a consent notice say?** Which data you collect, why you need it, how people can withdraw consent, and how they can complain to the Data Protection Board. The banner has a place for each of these.

**Is DPDP.js a Consent Manager?** No. A Consent Manager under the Act is a company registered with the Data Protection Board. DPDP.js is software for your own website.

## Questions about DPDP.js

**Is it free and open source?** Yes, under the Apache-2.0 licence, also for business use. There is no account and no paid version.

**Where is the data?** In your own SQLite or PostgreSQL database. Nothing is sent to us.

**Does it slow down my website?** The browser script is about 9 kB after compression.

**Does it work with WordPress, Shopify or PHP?** The script tag works on any page you can edit. The part that keeps the proof needs a Node.js server under the same main domain.

**Does it block Google Analytics and other scripts before consent?** Only the ones you mark. All others run as before.

**Can people use it with a keyboard or a screen reader?** Yes. Automated accessibility checks run in five browser setups.

**Which languages does it have?** English. You can [add your own translations](docs/guide.md#languages), also for languages written from right to left.

**Something does not work?** See [problems and fixes](docs/guide.md#problems), or [open an issue](https://github.com/dpdpjs/dpdp.js/issues).

## Read more

- [Guide](docs/guide.md): all options, sign-in, PostgreSQL, colours and languages
- [What the law asks, and what DPDP.js covers](docs/law.md)
- [Security checklist](docs/security.md): read it before you go live
- [How it works inside](docs/design.md)
- [Example website](examples/website)

Want to help? Read [CONTRIBUTING.md](CONTRIBUTING.md). Report security problems in private, as [SECURITY.md](SECURITY.md) explains.

License: [Apache-2.0](LICENSE)
