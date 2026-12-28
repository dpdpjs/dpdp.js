# Guide

Start with the [quick start](../README.md#quick-start). This page explains the rest.

- [Purposes and notice](#purposes-and-notice)
- [People who are signed in](#people-who-are-signed-in)
- [Databases](#databases)
- [Withdrawal](#withdrawal)
- [Scripts that wait for consent](#scripts-that-wait-for-consent)
- [Languages](#languages)
- [Looks](#looks)
- [Rate limit](#rate-limit)
- [Server reference](#server-reference)
- [Browser reference](#browser-reference)
- [HTTP API](#http-api)
- [Problems](#problems)

## Purposes and notice

A purpose is one reason to use personal data. List the exact data in `dataItems`, because Rule 3 asks for an itemised description.

If the law lets you process data without consent, say why in `withoutConsent`:

```js
{
  id: "orders",
  name: "Your orders",
  description: "We use these details to deliver what you order.",
  dataItems: ["Name", "Delivery address"],
  withoutConsent: "Section 7(a)",
}
```

People see this purpose but are not asked about it. The Act has no category called "necessary cookies". Your organisation decides the reason.

When the meaning of a text changes, change `notice.version`. People who agreed under another version are asked again. People who said no are not. Pages that were already open still send the old version, so add it to `previousVersions`.

`hasConsent` stays `true` for a grant under an older version. Your organisation decides if that consent still covers what you do.

## People who are signed in

Without more settings, a visitor is recognised by a random ID in a signed cookie. The cookie is set when the visitor makes a choice.

For people who are signed in, return their ID from your session:

```js
createDpdp({
  // ...
  getUserId: (request, nodeRequest) => nodeRequest.session?.userId ?? null,
});
```

`nodeRequest` is the request of `node:http` or Express. `request` is a web `Request`. Never read the ID from the body or the address. Use an internal ID: an email address is rejected.

DPDP.js does not join a visitor's choices to an account. After signing in, a person is asked again if the account has no choices yet.

Record a choice made on the phone or in an app:

```js
await dpdp.recordConsent("user_42", { marketing: true }, { source: "phone" });
```

## Databases

| Store                  | Use                                       |
| ---------------------- | ----------------------------------------- |
| `sqlite("consent.db")` | One server. The driver is part of Node.js |
| `postgres(pool)`       | One or more servers                       |
| `memory()`             | Tests only. Everything is lost on restart |

```js
import pg from "pg";
import { postgres } from "dpdp.js/postgres";

const store = postgres(new pg.Pool({ connectionString: process.env.DATABASE_URL }));
```

Install `pg` yourself. The table `dpdp_consent` is created on first use. To create it in your own migration, run the SQL in `postgresSchema` and pass `{ createTable: false }`. Run that SQL again when you update from version 0.1.

**Another database.** Write an object with five functions, as the `ConsentStore` type describes. Then run the shared tests:

```js
import { consentStoreContract } from "dpdp.js/testing";
import { describe, it } from "vitest";
import { myStore } from "./my-store.js";

describe("myStore", () => {
  for (const { name, run } of consentStoreContract(() => myStore())) it(name, run);
});
```

`append` must fail with `STORE_CONFLICT` when the person already has that `sequence` or `idempotencyKey`. Use unique constraints for this. A `SELECT` before the `INSERT` is not safe when two requests arrive together.

## Withdrawal

People withdraw with the "Privacy choices" button, or with your own button:

```html
<button type="button" data-dpdp-open>Privacy choices</button>
```

Stop your other systems in `onWithdraw`:

```js
createDpdp({
  // ...
  async onWithdraw({ userId, purpose }, signal) {
    if (purpose === "marketing") await mailingList.remove(userId, { signal });
  },
});
```

- The withdrawal is saved first. An error in `onWithdraw` goes to `onError` and does not undo it.
- `onWithdraw` has 10 seconds. After an error, a timeout or a crash it runs again until it succeeds. The first repeat comes after one to two minutes. Later waits grow to about one hour.
- It can run twice for one withdrawal, so make it safe to repeat. It is skipped if the person agreed again in the meantime.
- Still check `hasConsent` before you use the data, because a repeat can come late.
- If your server does not keep running, call `await dpdp.retryWithdrawals()` from a scheduled job.

A script that already runs in the browser cannot be unloaded. Reload the page after the withdrawal is saved:

```js
let ran = false;
DPDP.on("change", ({ pending }) => {
  if (DPDP.hasConsent("analytics")) ran = true;
  else if (ran && !pending.includes("analytics")) location.reload();
});
```

`change` fires when the withdrawal starts and again when it is saved. In between, `pending` names the purpose.

After a withdrawal, section 8(7) also asks you to erase the data, unless a law makes you keep it. DPDP.js does not delete your data. `deleteUser` deletes the consent record, which is your proof.

## Scripts that wait for consent

```html
<script type="text/plain" data-dpdp-purpose="analytics" src="/analytics.js"></script>
```

The browser ignores this script until "analytics" has consent. For a module, add `data-dpdp-type="module"`. Scripts you do not mark run as usual.

## Languages

Section 5(3) gives people the option to read the notice in English or in any of the 22 languages of the Eighth Schedule to the Constitution. Add `translations` to the notice and to every purpose, and a language list appears:

```js
notice: {
  // ...
  translations: {
    hi: { label: "हिन्दी", title: "…", summary: "…", messages: { acceptAll: "…", rejectAll: "…" } },
  },
},
```

For Urdu, Kashmiri and Sindhi, add `dir: "rtl"` when the script needs it. DPDP.js includes no translations, because nobody has reviewed any. Button texts you leave out stay in English.

`messages` keys: `acceptAll`, `rejectAll`, `choose`, `save`, `close`, `launcher`, `preferencesTitle`, `dataItems`, `alwaysOn`, `rights`, `complaint`, `policy`, `contact`, `language`, `withdrawInfo`, `saving` and `saveFailed`.

## Looks

For options, start the script yourself. Leave out `data-dpdp`:

```html
<script src="/api/privacy/dpdp.js"></script>
<script>
  DPDP.init({
    apiUrl: "/api/privacy",
    ui: { layout: "cloud", theme: { name: "teal" } },
  });
</script>
```

| `ui` option   | Default                         | Meaning                                                                                                                                          |
| ------------- | ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| `layout`      | `"box"`                         | `"box"` is a small window, `"cloud"` a wide one, `"bar"` fills the width                                                                         |
| `position`    | `"bottom"`                      | `"bottom"`, `"top"` or `"middle"`, also with a side: `"bottom left"`, `"bottom center"`, `"bottom right"`. A bar has only `"bottom"` and `"top"` |
| `preferences` | `"center"`                      | Where the window with the switches opens: `"center"`, or a panel on the `"left"` or `"right"`                                                    |
| `theme`       | `name: "slate"`, `mode: "auto"` | See [themes](#themes)                                                                                                                            |
| `messages`    | English                         | Button texts of the main language                                                                                                                |
| `launcher`    | `true`                          | The "Privacy choices" button                                                                                                                     |
| `language`    | page language                   | First language to show                                                                                                                           |
| `autoShow`    | `true`                          | Opens the banner when a choice is missing                                                                                                        |
| `css`         |                                 | Extra CSS                                                                                                                                        |

The [playground](https://dpdpjs.github.io/dpdp.js/) shows every option and writes this code for you.

### Themes

`theme.name` is `"slate"`, `"blue"`, `"teal"`, `"green"`, `"purple"`, `"rose"`, `"saffron"` or `"black"`. Each theme has light and dark colours. `theme.mode` is `"auto"` (same as the device), `"light"` or `"dark"`.

To use your own colours, add any of these to `theme`: `accent`, `onAccent`, `background`, `text`, `border`, `error`, `radius`, `font` and `zIndex`. Your values replace those of the theme in light and in dark mode, so set `mode` too:

```js
theme: { mode: "light", accent: "#7c2d12", onAccent: "#ffffff", radius: "4px" }
```

`DPDP.themes` has the colours of all built-in themes.

You can also style parts from your own CSS, for example `[data-dpdp-ui]::part(banner)`. Parts: `banner`, `dialog`, `launcher`, `title`, `purpose`, `links`, `actions`, `button` and `error`.

Check the contrast after you change colours. Keep "Accept all" and "Reject all" equal, and keep a button for changes on every page.

For your own interface, set `ui: false`. Show the notice, then call `DPDP.updateConsent({ analytics: true })` after a clear action by the person.

**No server yet?** `DPDP.init({ mode: "development" })` shows placeholder texts and keeps choices in the tab. Do not use it on a live site.

## Rate limit

One IP address can save 60 choices or withdrawals in a minute. After that, the API answers 429 and the banner asks the person to try again. Reading is not limited, and neither are calls in your own server code, such as `recordConsent`.

```js
createDpdp({
  // ...
  rateLimit: 120, // or false
  getClientIp: (request) => request.headers.get("cf-connecting-ip"), // behind Cloudflare
});
```

- **Directly on the internet:** nothing to set up.
- **Behind your own proxy**, such as nginx on the same machine or network: the proxy must add the visitor to `X-Forwarded-For`. In nginx, use `proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;`. Without it, visitors who are not known yet are not limited.
- **Behind a CDN:** set `getClientIp`. Otherwise many visitors share the address of the CDN and one limit. Use only a header that your CDN sets itself, and accept connections only from the CDN.
- **With `dpdp.fetch`:** set `getClientIp`, because a web `Request` has no address.

Each server process counts for itself, in memory. For one exact limit over many servers, or against large attacks, use your proxy or CDN as well.

## Server reference

`createDpdp(options)`:

| Option               | Default          | Meaning                                                 |
| -------------------- | ---------------- | ------------------------------------------------------- |
| `store`              | required         | See [databases](#databases)                             |
| `secret`             | required         | Signs the cookie and the history. Keep it the same      |
| `purposes`, `notice` | required         | Your texts                                              |
| `getUserId`          |                  | See [signed in](#people-who-are-signed-in)              |
| `onWithdraw`         |                  | See [withdrawal](#withdrawal)                           |
| `onError`            | `console.error`  | Receives unexpected errors                              |
| `previousVersions`   | `[]`             | Older notice versions to accept                         |
| `rateLimit`          | `60`             | Writes per IP address and minute, or `false`            |
| `getClientIp`        |                  | See [rate limit](#rate-limit)                           |
| `basePath`           | `"/api/privacy"` | Address of the API                                      |
| `allowedOrigins`     | same host        | Exact website origins, if the API has another host      |
| `secureCookie`       | `true`           | `false` only for plain HTTP during development          |
| `tenantId`           | `"default"`      | Keeps organisations apart. Create one instance for each |

| Result                                    | What it does                                                        |
| ----------------------------------------- | ------------------------------------------------------------------- |
| `handler(request, response, next)`        | For `node:http` and Express. Calls `next` for other addresses       |
| `fetch(request)`                          | For Node.js servers that use `Request` and `Response`               |
| `hasConsent(userId, purpose)`             | `true` only while consent is granted                                |
| `getConsent(userId)`                      | The status of each purpose, and `needsDecision`                     |
| `recordConsent(userId, choices, options)` | Saves choices from outside the website                              |
| `withdraw(userId, purposes)`              | Purposes can be `"all"`                                             |
| `getHistory(userId)`                      | All events, oldest first                                            |
| `verifyHistory(userId)`                   | `{ valid: true }`, or `{ valid: false, brokenAt }`                  |
| `deleteUser(userId)`                      | Deletes the consent record                                          |
| `retryWithdrawals()`                      | Repeats unfinished `onWithdraw` calls now                           |
| `close()`                                 | Stops the automatic repeats, for example before the database closes |

A status is `not_asked`, `granted`, `refused` or `withdrawn`.

## Browser reference

The script supports Chrome and Edge 111, Firefox 115, Safari 16.4 and later. With a bundler: `import { init } from "dpdp.js/browser"`.

| Function                             | What it does                                                         |
| ------------------------------------ | -------------------------------------------------------------------- |
| `DPDP.init(options)`                 | `apiUrl`, `purposes` (IDs to show), `ui`, `mode`, `timeoutMs`        |
| `DPDP.hasConsent(id)`                | `true` only after the server confirmed it                            |
| `DPDP.getConsent()`                  | `status`, `authoritative`, `purposes`, `needsDecision` and `pending` |
| `DPDP.showPreferences()`             | Opens the preference centre                                          |
| `DPDP.showBanner()`                  | Opens the banner                                                     |
| `DPDP.updateConsent(choices)`        | Saves choices                                                        |
| `DPDP.withdrawConsent({ purposes })` | Withdraws these purposes, or all of them without an argument         |
| `DPDP.getHistory()`                  | The visitor's own history                                            |
| `DPDP.refresh()`                     | Loads the state again                                                |
| `DPDP.on(event, listener)`           | `ready`, `change` or `error`. Works before `init`                    |
| `DPDP.destroy()`                     | Removes the interface                                                |

If the server does not answer, the page keeps working and no purpose has consent. The state in the browser is for page logic. The proof is on the server.

**Hosting the script elsewhere.** See the [CDN guide](cdn.md). You can also copy `node_modules/dpdp.js/dist/dpdp.min.js` to your site and name the API in the tag: `data-dpdp="/api/privacy"`.

## HTTP API

The browser script needs these four addresses. You can also write them in another language, for example PHP for WordPress or Magento.

| Request                       | Body                                  | Answer                        |
| ----------------------------- | ------------------------------------- | ----------------------------- |
| `GET {api}/config`            |                                       | `{ purposes, notice }`        |
| `GET {api}/consent`           |                                       | `{ purposes, needsDecision }` |
| `POST {api}/consent`          | `{ choices, notice, idempotencyKey }` | `{ purposes, needsDecision }` |
| `POST {api}/consent/withdraw` | `{ purposes, idempotencyKey }`        | `{ purposes, needsDecision }` |

`GET {api}/consent/history` is used only by `DPDP.getHistory()`. Errors have the form `{ "error": { "code", "message" } }`.

## Problems

Log errors in the browser with `DPDP.on("error", (error) => console.log(error.code, error.message))`.

| What you see                        | Cause                                        | Fix                                                          |
| ----------------------------------- | -------------------------------------------- | ------------------------------------------------------------ |
| No banner, `NETWORK`                | The API does not answer                      | Open `/api/privacy/config` in the browser                    |
| No banner, `INVALID_CONFIG`         | A purpose ID or a text is wrong              | Read the message. It names the field                         |
| `403 (FORBIDDEN_ORIGIN)`            | The website and the API have different hosts | Set `allowedOrigins`. Behind a proxy, set your public origin |
| `409 (UNKNOWN_NOTICE)`              | The notice changed while the page was open   | Add the old version to `previousVersions`                    |
| `RATE_LIMITED` (429)                | Too many saves from one IP address           | Behind a proxy or CDN, see [rate limit](#rate-limit)         |
| The banner comes back on every page | The browser refused the cookie               | On `http://localhost`, set `secureCookie: false`             |
| Everybody is asked again            | The secret changed                           | Use the same `secret` after restarts and on every server     |
| `ALREADY_INITIALIZED`               | `init` ran twice                             | Use `data-dpdp` or `DPDP.init`, not both                     |
| `NOT_INITIALIZED`                   | The first load is not finished, or it failed | Wait for `await DPDP.init(...)`                              |
