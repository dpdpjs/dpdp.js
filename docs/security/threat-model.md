# Threat model

Last reviewed: 27 December 2026, for the version before the first release. Nobody outside the project has audited it.

## What needs protection

1. The consent history: complete, correct and linked to the right person.
2. The link between a visitor and a `subjectId`.
3. The page that loads the SDK.

## Where trust changes

- **Browser to API.** Everything the browser sends can be forged by the visitor.
- **API to store.** The engine trusts the store.
- **Server config to browser.** The SDK checks it again, because it becomes part of the page.

## Threats

| Threat                                              | Defence                                                                                 | Test                               | What remains                                                        |
| --------------------------------------------------- | --------------------------------------------------------------------------------------- | ---------------------------------- | ------------------------------------------------------------------- |
| A visitor changes another person's record           | The identity comes from a session or an HMAC-signed cookie. IDs in the body are ignored | `http.test.ts`                     | A custom `identify` can be wrong                                    |
| Another site sends a request for the visitor (CSRF) | `Origin` check, JSON content type and `SameSite=Lax`                                    | `http.test.ts`                     | None known                                                          |
| Script injection through notice texts               | Text nodes only, and a list of allowed link schemes                                     | `sdk.spec.ts`, `core.test.ts`      | The `css` option is trusted input                                   |
| A script on the page forges consent                 | None. Such a script can already do everything the visitor can                           |                                    | Use a Content-Security-Policy                                       |
| An old request is repeated after a withdrawal       | Every key is stored, also when nothing changed                                          | `engine.test.ts`                   | None known                                                          |
| Two requests at the same time lose a choice         | Unique sequence per person, and retries                                                 | `engine.test.ts`, storage contract | After 20 lost races the request fails with 409                      |
| Consent counts while the server is down             | No consent until the server confirms it                                                 | `client.test.ts`, `sdk.spec.ts`    | A tab keeps its last confirmed state until the next successful load |
| A withdrawal does not reach another system          | Failures are reported, and a retry runs the handlers again                              | `engine.test.ts`                   | A crash can skip a handler. Use a durable queue                     |
| Many requests fill the database                     | 16 kB body limit                                                                        | `http.test.ts`                     | No rate limit. Add one in your proxy                                |
| One tenant reads the data of another                | `tenantId` is part of every read and write                                              | Storage contract, `engine.test.ts` | `identify` must return the right tenant                             |
| A changed SDK file from a CDN                       | Integrity hashes in every package                                                       | Built with every release           | Only works if the page uses them                                    |
| A harmful dependency                                | No third-party runtime dependencies, a lockfile, and dependency review in CI            | CI                                 | Build tools can still be attacked                                   |
| Personal data in logs                               | SDK messages have a code and no IDs                                                     | Code review                        | Your `onError` and handlers decide what they log                    |
| A database administrator changes the history        | None                                                                                    |                                    | Planned with the audit package                                      |
