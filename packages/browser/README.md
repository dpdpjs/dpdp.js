# @dpdpjs/browser

The [DPDP.js](https://github.com/dpdpjs/dpdp.js) SDK for websites. It asks for consent, sends the answer to your server, and lets people change it. About 8.5 kB after gzip.

```html
<script src="/assets/dpdp.min.js"></script>
<script>
  DPDP.init({ apiUrl: "/api/privacy" });
</script>
```

Or with a bundler:

```js
import * as DPDP from "@dpdpjs/browser";

await DPDP.init({ apiUrl: "/api/privacy" });
```

No server yet? `DPDP.init({ mode: "development" })` shows the interface with placeholder texts and keeps choices in the tab.

| File                   | Use                                  |
| ---------------------- | ------------------------------------ |
| `dist/dpdp.min.js`     | Script tag, global `DPDP`            |
| `dist/dpdp.js`         | The same, readable                   |
| `dist/dpdp.esm.min.js` | `<script type="module">`, no bundler |
| `dist/integrity.json`  | Subresource Integrity hashes         |
| `dist/index.js`        | npm import                           |

## More

[Documentation](https://github.com/dpdpjs/dpdp.js/tree/main/docs) · [Security policy](https://github.com/dpdpjs/dpdp.js/blob/main/SECURITY.md) · Apache-2.0

Installing DPDP.js does not make an organisation compliant with the DPDP Act.
