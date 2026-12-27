---
"dpdp.js": minor
---

- `onWithdraw` is repeated after an error, a timeout or a crash until it succeeds.
- New rate limit: 60 writes per IP address and minute. Change it with `rateLimit`, and set `getClientIp` behind a CDN.
- New `dpdp.retryWithdrawals()` and `dpdp.close()`.
- New CDN guide.

Updating from 0.1: SQLite and PostgreSQL tables get a new column automatically. If you use `createTable: false`, run `postgresSchema` again. Your own store needs two more functions, `readPending` and `markDone`.
