# Security guide

## Checklist for a live site

1. Serve the page and the API over HTTPS. Leave `secure` at its default in `createAnonymousIdentity`.
2. Create `DPDP_SECRET` with `openssl rand -hex 32`. Keep it out of the repository and out of the browser.
3. Set `allowedOrigins` to your public origin when a proxy changes the `Host` header.
4. Limit the request rate for `POST` requests in your proxy. DPDP.js has no limiter, and every request with a new key adds a row.
5. Use a store that keeps data, with backups and limited access.
6. Use opaque IDs as `subjectId`.
7. Protect the page from cross-site scripting. A script on your page can click "Accept all" for a visitor.
8. Host the SDK file yourself, or use a full version with an integrity hash.

## What DPDP.js does

- Takes the person's identity from `identify`, never from the request body.
- Requires a known `Origin` and a JSON content type for every write.
- Limits request bodies to 16 kB.
- Shows notice and purpose texts as plain text. Accepts only `http`, `https`, `mailto`, `tel` and relative links.
- Treats a missing or failed answer as "no consent".
- Sends unexpected errors to `onError` and a general message to the browser.
- Has no third-party runtime dependencies.

## What DPDP.js stores

Each event has a purpose, a status, a notice version, a language, a server time and a source. It has no IP address, browser name or email address. If you add such data in your own store, you must be able to explain why you need it.

## Is the history tamper-proof?

No. The interface only adds records, but a person with write access to your database can change them. Restrict that access. A design that makes changes visible is planned with the audit package.
