# Contributing

Thank you for helping. Open an issue before a large change, so nobody does work that cannot be merged.

## Set up

You need Node.js 22.18 or later and pnpm 12.

```sh
pnpm install
pnpm build
pnpm exec playwright install chromium firefox webkit
```

## Check your change

| Command               | What it checks                                              |
| --------------------- | ----------------------------------------------------------- |
| `pnpm test`           | Unit, API and storage tests, from source                    |
| `pnpm typecheck`      | Types, including the type tests                             |
| `pnpm lint`           | ESLint                                                      |
| `pnpm format:check`   | Prettier. `pnpm format` fixes the files                     |
| `pnpm build`          | The files that go to npm                                    |
| `pnpm test:e2e`       | The built script in Chromium, Firefox and WebKit            |
| `pnpm check:packages` | Package contents, exports and types. Run `pnpm build` first |

Browser tests use the built files. Run `pnpm build` again after you change `packages/`.

## Pull requests

- Keep one change per pull request.
- Add a test that fails without your change.
- Run `pnpm changeset` when a published package changes.
- Update the documentation in the same pull request.
- Write commit messages in the imperative, for example `Reject notice versions the server does not know`.

## Legal texts

A change to [the regulatory mapping](docs/regulatory-mapping/index.md) needs a link to a government source: MeitY, the Data Protection Board, the Gazette of India or India Code. Mark what the law requires and what is only a technical suggestion. Never write that DPDP.js makes anyone compliant.

## Dependencies

Published packages have no third-party runtime dependencies. A pull request that adds one must explain why the code cannot live here.
