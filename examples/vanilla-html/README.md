# Example: plain HTML with a Node.js server

A shop page without a framework or a build step. The server uses `node:http` and stores consent in SQLite.

From the root of the repository:

```sh
pnpm install
pnpm build
pnpm example
```

Open <http://localhost:4173>, make a choice, restart the server and reload the page. Set `DPDP_SECRET` to a random value of 32 or more characters first, or the restart gives you a new visitor identity.

| File                 | What it shows                                      |
| -------------------- | -------------------------------------------------- |
| `public/index.html`  | The script tag and a script held back for consent  |
| `public/site.js`     | `DPDP.init` under a strict Content-Security-Policy |
| `privacy.config.mjs` | Purposes and notice                                |
| `sqlite-store.mjs`   | A storage adapter for a real database              |
| `server.mjs`         | Engine, HTTP handler and withdrawal handler        |

The texts are examples. Write your own and have them reviewed.
