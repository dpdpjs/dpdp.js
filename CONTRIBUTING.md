# Contributing

Thank you for helping. Open an issue before a large change, so nobody does work that cannot be merged. DPDP.js stays small on purpose: read its [scope](docs/design.md#scope) first.

## Set up

You need Node.js 22.18 or later.

```sh
npm install
npm run build
npx playwright install chromium firefox webkit
```

## Check your change

| Command                 | What it checks                                                              |
| ----------------------- | --------------------------------------------------------------------------- |
| `npm test`              | Server, stores and browser logic. Set `DATABASE_URL` for a real PostgreSQL  |
| `npm run test:e2e`      | The built script in Chromium, Firefox and WebKit. Run `npm run build` first |
| `npm run demo`          | Shows the playground and the demos with your local build                    |
| `npm run typecheck`     | Types                                                                       |
| `npm run lint`          | ESLint                                                                      |
| `npm run format:check`  | Prettier. `npm run format` fixes the files                                  |
| `npm run check:package` | The files, exports and types that go to npm                                 |

Tests with `DATABASE_URL` drop the table `dpdp_consent`. Use an empty database.

## Pull requests

- Keep one change per pull request, with a test that fails without it.
- Run `npm run changeset` when the package changes, and update the documentation.
- A change to [the law page](docs/law.md) needs a link to a government source. Never write that DPDP.js makes anyone compliant.
- A new runtime dependency needs a very good reason.

## Decisions and releases

The owners of the [dpdpjs organisation](https://github.com/dpdpjs) are the maintainers. They decide in the issue or pull request. The package follows semantic versioning. Before 1.0, a minor release may break the API, and the changelog says so.
