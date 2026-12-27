# DPDP.js

**Build privacy into your applications.** Open-source privacy libraries for JavaScript developers, made for India's Digital Personal Data Protection Act, 2023 and the DPDP Rules, 2025.

DPDP.js asks people for consent, records the answer on your own server, and lets them withdraw it as easily as they gave it. Use the npm packages in an application, or one script tag on any website.

> **Status: before the first release.** Nothing is on npm yet, and the API can change. No lawyer has reviewed this project. Installing it does not make an organisation compliant, and DPDP.js is not a registered Consent Manager.

## What it does

- Shows a consent banner and a preference centre that work with a keyboard, a screen reader and a phone. "Accept all" and "Reject all" look the same, and nothing is switched on in advance.
- Records grants, refusals and withdrawals as an append-only history with server time and the notice version the person saw.
- Holds back the scripts you mark until their purpose has consent. It never touches a script you did not mark.
- Tells your other systems about a withdrawal through handlers you write.
- Runs on your server and your database. No hosted service, no telemetry and no third-party requests.

## Try it

You need Node.js 22.18 or later and pnpm 12.

```sh
git clone https://github.com/dpdpjs/dpdp.js.git
cd dpdp.js
pnpm install
pnpm build
pnpm example
```

Open <http://localhost:4173>. Your choices are stored in a SQLite file, so they are still there after you restart the server.

## Add it to a website

```html
<script src="/assets/dpdp.min.js"></script>
<script>
  DPDP.init({ apiUrl: "/api/privacy" });
</script>
```

The script is about 8.5 kB after gzip and has no dependencies. It reads your purposes and your notice from the server. The [quick start](docs/guides/quick-start.md) sets up both sides.

## Packages

| Package                               | What it is for                                                    |
| ------------------------------------- | ----------------------------------------------------------------- |
| [`@dpdpjs/browser`](packages/browser) | Script-tag and ES module SDK for any website                      |
| [`@dpdpjs/ui`](packages/ui)           | The banner and preference centre, without a framework             |
| [`@dpdpjs/consent`](packages/consent) | Consent engine, HTTP handler and Node.js listener for your server |
| [`@dpdpjs/storage`](packages/storage) | In-memory store, and tests for the store you write                |
| [`@dpdpjs/core`](packages/core)       | Shared types, validation, errors and storage contracts            |

PostgreSQL, React, Next.js, Express, notice, audit, rights and retention packages are planned. The [roadmap](docs/architecture/roadmap.md) lists them in order.

## Documentation

- [Introduction](docs/guides/introduction.md) and [quick start](docs/guides/quick-start.md)
- [Browser SDK](docs/browser-sdk/index.md), [customisation](docs/browser-sdk/customisation.md) and [self-hosting or a CDN](docs/browser-sdk/distribution.md)
- [Consent](docs/guides/consent.md), [withdrawal](docs/guides/withdrawal.md) and [storage adapters](docs/guides/storage-adapters.md)
- [API reference](docs/api-reference/index.md) and [troubleshooting](docs/guides/troubleshooting.md)
- [What the law asks and what DPDP.js covers](docs/regulatory-mapping/index.md)
- [Security guide](docs/security/index.md) and [threat model](docs/security/threat-model.md)
- [Architecture](docs/architecture/index.md)

## Contributing

Read [CONTRIBUTING.md](CONTRIBUTING.md). Report security problems in private, as [SECURITY.md](SECURITY.md) explains.

## License

[Apache-2.0](LICENSE)
