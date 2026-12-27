# Security testing

| Layer         | What runs                                                                           | When               |
| ------------- | ----------------------------------------------------------------------------------- | ------------------ |
| Unit and API  | Forged cookies, foreign origins, wrong types, large bodies and hidden error details | Every pull request |
| Storage       | Conflicts, parallel writes and separation of tenants, for every adapter             | Every pull request |
| Browser       | Markup in notices, `javascript:` links, failed servers and a strict CSP             | Every pull request |
| Static checks | TypeScript strict mode, ESLint and CodeQL                                           | Every pull request |
| Dependencies  | Dependency review and `pnpm audit`                                                  | Every pull request |

Each fixed vulnerability gets a test that fails without the fix.

Before 1.0, the project needs a review by someone who did not write the code. That has not happened yet.
