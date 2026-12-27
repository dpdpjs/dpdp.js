# Design

## How a choice travels

1. The script loads `/config` and `/consent`. The banner opens if a choice is missing.
2. The person chooses. The script sends the choices, the notice version, the language and a new idempotency key.
3. The server checks the origin, the content type and the size. It finds the person with `getUserId` or the cookie.
4. The engine reads the person's records, works out what changed and adds one record.
5. If another request was faster, the store reports a conflict and step 4 starts again.
6. `onWithdraw` runs for withdrawals. The record stays marked as pending until it succeeds.
7. The browser gets the new state. Only now does `hasConsent` return `true`.

## Records

One operation is one record. The status is never stored: it is calculated from the records.

| Field                   | Meaning                                                                                          |
| ----------------------- | ------------------------------------------------------------------------------------------------ |
| `tenantId`, `subjectId` | Whose record                                                                                     |
| `sequence`              | 1, 2, 3 and so on for each person. Unique                                                        |
| `idempotencyKey`        | Unique for each person. A repeated request is recorded once                                      |
| `fingerprint`           | The request, to notice a key that is used for something else                                     |
| `events`                | `type`, `purpose`, `notice`, `at` and `source` of each change                                    |
| `hash`                  | Signature over this record and the `hash` before it                                              |
| `pending`               | `true` until `onWithdraw` succeeded. The server looks for these records every minute. Not signed |

A request that changes nothing is stored too. Without that, a late copy of an old "accept" could overwrite a newer withdrawal.

## Code

| Folder        | Content                                               |
| ------------- | ----------------------------------------------------- |
| `src/shared`  | Types and checks that both sides use                  |
| `src/server`  | Engine, HTTP and `createDpdp`                         |
| `src/stores`  | Memory, SQLite, PostgreSQL and the shared store tests |
| `src/browser` | Script, banner and preference centre                  |

## Decisions

| Decision                                  | Reason                                                                     |
| ----------------------------------------- | -------------------------------------------------------------------------- |
| One npm package                           | One install and one version. The server and the script always fit together |
| The server sends the texts to the browser | There is one copy, so the recorded notice version is the one people saw    |
| Tables are created on first use           | No command to learn. Teams with migrations can turn it off                 |
| The history is signed with `secret`       | A plain hash could be calculated again by anyone who can edit the database |
| No third-party runtime packages           | The script runs on every page. Each package adds size and risk             |
| ES modules only                           | Node.js 22.12 and later can also `require()` them                          |
| TypeScript 6                              | typescript-eslint does not support TypeScript 7 yet                        |

## Scope

DPDP.js does one job: consent on websites, with proof on your server. Data maps, rights requests, retention and breach reports are outside it.

Possible next steps:

- Reviewed translations
- A review by a security expert who did not write the code
- A test with people who use screen readers. Only automated checks have run
