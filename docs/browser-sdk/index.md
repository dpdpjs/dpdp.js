# Browser SDK

```html
<script src="/assets/dpdp.min.js"></script>
<script>
  DPDP.init({ apiUrl: "/api/privacy" });
</script>
```

The SDK needs a page that can run JavaScript. It does not need React, a bundler or Node.js in the browser. It supports Chrome and Edge 111, Firefox 115, Safari 16.4 and later versions.

## Start options

| Option        | Default         | Meaning                                                                                |
| ------------- | --------------- | -------------------------------------------------------------------------------------- |
| `apiUrl`      |                 | Base URL of your consent API                                                           |
| `adapter`     |                 | Your own backend calls, instead of `apiUrl`                                            |
| `purposes`    | all             | IDs that select and order the server's purposes, or full purpose objects with `notice` |
| `notice`      | from the server | A full notice, only together with full purpose objects                                 |
| `mode`        | `"production"`  | `"development"` works without a server                                                 |
| `ui`          | `{}`            | [Interface options](customisation.md), or `false`                                      |
| `credentials` | `"same-origin"` | `"include"` when the API is on another origin                                          |
| `headers`     |                 | Extra request headers. They are public                                                 |
| `timeoutMs`   | `10000`         | Time limit for one request                                                             |

`init` returns a promise. It rejects when the options are wrong. It does not reject when the server is down: you get an `error` event, the page keeps working, and no purpose has consent.

## Hold back a script

```html
<script type="text/plain" data-dpdp-purpose="analytics" src="/analytics.js"></script>
```

The browser ignores the script until the purpose has consent. Then the SDK runs it, with its other attributes. For a module, add `data-dpdp-type="module"`.

The SDK changes only scripts that you mark. Whether a script needs consent depends on what it does, and your organisation decides that.

## Use consent in your code

```js
DPDP.on("change", () => {
  if (DPDP.hasConsent("marketing")) showOffers();
});
```

`on` works before `init`. Events are `ready`, `change` and `error`. `on` returns a function that removes the listener.

## All functions

| Function                        | What it does                                                                           |
| ------------------------------- | -------------------------------------------------------------------------------------- |
| `init(options)`                 | Starts the SDK                                                                         |
| `hasConsent(id)`                | `true` only when the server confirmed a grant. `false` before `init`                   |
| `getConsent()`                  | A copy of the state: `status`, `authoritative`, `purposes`, `needsDecision`, `pending` |
| `showPreferences()`             | Opens the preference centre                                                            |
| `showBanner()`                  | Shows the banner                                                                       |
| `updateConsent(choices)`        | Saves choices from your own interface                                                  |
| `withdrawConsent({ purposes })` | Withdraws the listed purposes, or all of them without an argument                      |
| `getHistory()`                  | The visitor's own history from the server                                              |
| `refresh()`                     | Loads the state again                                                                  |
| `on(event, listener)`           | Adds a listener                                                                        |
| `destroy()`                     | Removes the interface and listeners. The record on the server stays                    |
| `version`                       | The version of the file                                                                |

Call `updateConsent` only after a clear action by the person, and after you showed them the notice.

## What is stored in the browser

- The SDK writes nothing to `localStorage`, `sessionStorage` or cookies in production mode.
- `createAnonymousIdentity` on your server sets one signed `HttpOnly` cookie when a visitor saves a choice. A visitor who only looks gets no cookie.
- Open tabs of the same site tell each other to reload the state after a change.

State in the browser is never proof of consent. A person can change it, and so can any script on the page.

## Development mode

```js
DPDP.init({ mode: "development", purposes: ["analytics", "marketing"] });
```

You see the interface with placeholder texts. Choices stay in `sessionStorage` of one tab, `authoritative` is `false`, and the console shows a warning. Do not use this mode on a live site.

## WordPress, Magento and others

Any platform that lets you add a script tag can load the file. You still need the consent API on a server you control, because only a server record is evidence. The API is [four small HTTP endpoints](../api-reference/http.md) that you can also write in PHP. There is no ready-made plugin yet.
