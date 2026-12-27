# Architecture

## Where the project started

On 27 December 2026 the GitHub repository was empty and no `@dpdpjs` package was on npm. Everything here was written from scratch, so there is no older version to migrate from.

## Packages

```
@dpdpjs/core ◄── @dpdpjs/ui ◄── @dpdpjs/browser
     ▲  ▲                             │
     │  └───────────────┐             │ HTTP
     │                  │             ▼
@dpdpjs/storage   @dpdpjs/consent ── /http ── /node
```

An arrow head points at the package that is imported. `core` imports nothing. `browser` and `consent` never import each other: they share only the types of the [HTTP protocol](../api-reference/http.md). `consent` knows the `ConsentStore` interface and no store.

## How a choice travels

1. `DPDP.init` loads `/config` and `/consent`. The banner opens if `needsDecision` is not empty.
2. The person chooses. The SDK sends the choices, the notice version, the language and a new idempotency key.
3. The handler checks the origin, the content type and the size, then asks `identify` for the subject.
4. The engine reads the person's commits, works out what changed and appends one commit.
5. If another request was faster, the store reports a conflict and the engine starts again at step 4.
6. Event hooks and withdrawal handlers run.
7. The new state goes back to the browser. Only now does `hasConsent` return `true`.

## Data model

One operation is one **commit**. Consent state is never stored: it is calculated from the commits.

| Commit field            | Meaning                                                                      |
| ----------------------- | ---------------------------------------------------------------------------- |
| `tenantId`, `subjectId` | Whose record                                                                 |
| `sequence`              | 1, 2, 3 and so on for each person. Unique                                    |
| `idempotencyKey`        | Unique for each person                                                       |
| `fingerprint`           | The request in a fixed form, to detect a key that is used for something else |
| `recordedAt`            | Server time                                                                  |
| `events`                | What changed. Empty when nothing did                                         |

| Event field  | Meaning                                                  |
| ------------ | -------------------------------------------------------- |
| `id`         | Unique ID                                                |
| `type`       | `granted`, `refused` or `withdrawn`                      |
| `purposeId`  | The purpose                                              |
| `notice`     | Notice ID, version and language. `null` for a withdrawal |
| `occurredAt` | Server time                                              |
| `source`     | For example `web`                                        |

Empty commits matter. Without them, a late copy of an old "accept" request could overwrite a newer withdrawal.

## Browser SDK

- One request at a time, so a slow answer cannot replace a newer one.
- A withdrawal counts in the page at once. A grant counts only after the server confirms it.
- The interface is in a shadow root and uses the native `<dialog>` element, which gives focus handling and the Escape key.
- Texts are inserted as text nodes. The code never uses `innerHTML`.

More background: [decisions](decisions/index.md), [threat model](../security/threat-model.md) and [roadmap](roadmap.md).
