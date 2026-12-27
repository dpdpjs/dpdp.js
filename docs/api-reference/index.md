# API reference

The type definitions in each package are the full reference. This page lists what you use most.

- Browser functions: [browser SDK](../browser-sdk/index.md)
- Endpoints: [HTTP API](http.md)

## `@dpdpjs/core`

| Export                        | What it is                                                                     |
| ----------------------------- | ------------------------------------------------------------------------------ |
| `definePrivacyConfig(config)` | Checks purposes and notice, and returns them                                   |
| `DpdpError`, `isDpdpError`    | Errors with a `code`                                                           |
| `systemClock`, `randomIds`    | Default `Clock` and `IdGenerator`. Replace them in tests                       |
| `isSafeUrl`, `isId`           | The checks for links and IDs                                                   |
| Types                         | `Purpose`, `Notice`, `ConsentState`, `ConsentStore`, `BackendAdapter` and more |

## `@dpdpjs/consent`

`createConsentEngine(options)` takes `purposes`, `notice` and `store`. Optional: `previousNotices`, `withdrawalHandlers`, `withdrawalTimeoutMs`, `onEvent`, `onError`, `clock` and `ids`.

| Method                          | Result                                             |
| ------------------------------- | -------------------------------------------------- |
| `recordChoices(input)`          | `{ consent, events, replayed, propagation }`       |
| `grant(input)`                  | The same                                           |
| `withdraw(input)`               | The same. `purposes` can be `"all"`                |
| `getConsent({ subjectId })`     | `{ sequence, purposes, needsDecision }`            |
| `hasConsent({ subjectId }, id)` | `boolean`. Throws for a purpose with another basis |
| `getHistory({ subjectId })`     | All events, oldest first                           |

Every input accepts `tenantId`. The first three accept `idempotencyKey` and `source`.

`onEvent` runs after each event is stored and receives the event with its `tenantId` and `subjectId`. An error in it goes to `onError` and does not undo the record.

## `@dpdpjs/consent/http` and `/node`

`createConsentHandler`, `createAnonymousIdentity` and `toNodeListener` are described in the [HTTP API](http.md).

## `@dpdpjs/storage`

`MemoryConsentStore`, and `consentStoreContract` from `@dpdpjs/storage/testing`. See [storage adapters](../guides/storage-adapters.md).

## `@dpdpjs/ui`

`createConsentUI(options)` returns `showBanner`, `hideBanner`, `showPreferences`, `closePreferences`, `destroy` and `element`. `defaultMessages` lists every string you can replace.

## Error codes

| Code                        | Meaning                                                     |
| --------------------------- | ----------------------------------------------------------- |
| `INVALID_CONFIG`            | Your options, purposes or notice are wrong                  |
| `INVALID_INPUT`             | A value in a call or request is wrong                       |
| `UNKNOWN_PURPOSE`           | The purpose is not configured                               |
| `PURPOSE_NOT_CONSENT_BASED` | The purpose has another basis                               |
| `UNKNOWN_NOTICE`            | The notice version or language is not configured            |
| `IDEMPOTENCY_MISMATCH`      | A key was used again for a different request                |
| `STORE_CONFLICT`            | Too many writes for one person at the same time             |
| `UNAUTHENTICATED`           | `identify` found nobody                                     |
| `FORBIDDEN_ORIGIN`          | The request came from an origin you did not allow           |
| `NOT_INITIALIZED`           | A browser function ran before `init`                        |
| `ALREADY_INITIALIZED`       | `init` ran twice                                            |
| `NETWORK`                   | The browser got no answer                                   |
| `BACKEND`                   | The server answered with an error or an unexpected response |
