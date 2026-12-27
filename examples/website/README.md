# Example website

A shop page without a framework or a build step, with a Node.js server that stores consent in SQLite. From the root of the repository:

```sh
npm install
npm run build
npm run example
```

Open <http://localhost:4173> and make a choice. To keep your choice after a restart, set `DPDP_SECRET` to a random value of 32 or more characters first.

- [`server.mjs`](server.mjs) has the whole setup.
- [`public/index.html`](public/index.html) has the script tag, a script that waits for consent and a button to change choices.

The texts are examples. Write your own and have them reviewed.
