# Security

Report a problem in private, as [SECURITY.md](../SECURITY.md) explains. Nobody outside the project has audited this code.

## Checklist for a live site

1. Use HTTPS, and leave `secureCookie` at `true`.
2. Create the secret with `openssl rand -hex 32`. Keep it out of the repository, and use the same one on every server.
3. Behind a proxy that changes the `Host` header, set `allowedOrigins` to your public origin.
4. Behind a proxy or CDN, set up the [rate limit](guide.md#rate-limit), so that it sees the address of each visitor.
5. Back up the database and limit who can write to it.
6. Use internal IDs in `getUserId`, and read them only from the session.
7. Set a Content-Security-Policy. `default-src 'self'` is enough for DPDP.js. A script of an attacker on your page can click "Accept all".

## What is stored

A record has a person's ID, purposes, choices, notice version, language, time and source. It has no IP address, browser name or email address. The rate limit keeps IP addresses in memory only and never stores them.

In the browser there is one signed `HttpOnly` cookie, set when a visitor makes a choice. Nothing is written to `localStorage` or `sessionStorage` outside development mode.

## Threat model

Last reviewed: 27 December 2026.

| Threat                                              | Defence                                                                            | What remains                                                          |
| --------------------------------------------------- | ---------------------------------------------------------------------------------- | --------------------------------------------------------------------- |
| A visitor changes another person's record           | The person comes from your session or a signed cookie. IDs in the body are ignored | `getUserId` can be wrong                                              |
| Another site sends a request for the visitor (CSRF) | `Origin` check, JSON content type and `SameSite=Lax`                               | None known                                                            |
| Script injection through notice texts               | Texts are inserted as text, never as HTML. Links allow only safe schemes           | The `css` option is trusted input                                     |
| An old request arrives again after a withdrawal     | Every key is stored, also when nothing changed                                     | None known                                                            |
| Two requests at the same time lose a choice         | A unique number for each record, and retries                                       | After 20 lost races the request fails with 409                        |
| Consent counts while the server is down             | No consent until the server confirms it                                            | An open tab keeps its last confirmed state                            |
| `onWithdraw` is missed                              | The withdrawal stays marked as pending until the call succeeds, also after a crash | It can run late or twice. Check `hasConsent` before you use data      |
| Somebody edits the database                         | `verifyHistory` finds changed, moved and removed records                           | Removing the newest records, or a whole person, is not noticed        |
| Somebody has the secret                             | None                                                                               | They can forge cookies and history. Treat it like a database password |
| Many requests fill the database                     | 60 writes per IP address and minute, and bodies up to 16 kB                        | Attackers with many addresses. Each server counts for itself          |
| A changed script on a CDN                           | `integrity.json` in every release                                                  | Works only if the page uses the hash                                  |
| Personal data in logs                               | Browser messages have a code and no IDs                                            | Your `onError` and `onWithdraw` decide what they log                  |

Tests in [`test`](../test) and [`e2e`](../e2e) cover forged cookies, foreign origins, injected texts, unsafe links, lost answers, parallel writes and edited histories. CI also runs CodeQL and `npm audit`.
