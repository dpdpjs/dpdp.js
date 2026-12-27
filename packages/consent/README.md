# @dpdpjs/consent

Records consent on your server for [DPDP.js](https://github.com/dpdpjs/dpdp.js): grants, refusals, withdrawals and their history.

```js
import { createConsentEngine } from "@dpdpjs/consent";
import { MemoryConsentStore } from "@dpdpjs/storage";
import { privacyConfig } from "./privacy.config.js";

const engine = createConsentEngine({ ...privacyConfig, store: new MemoryConsentStore() });

await engine.grant({
  subjectId: "user_42",
  purposes: ["analytics"],
  notice: { id: "website", version: "2027-01", language: "en" },
});

await engine.hasConsent({ subjectId: "user_42" }, "analytics"); // true
await engine.withdraw({ subjectId: "user_42", purposes: ["analytics"] });
```

- `@dpdpjs/consent/http` serves the browser SDK from any runtime with `Request` and `Response`.
- `@dpdpjs/consent/node` connects that handler to `node:http`.

`MemoryConsentStore` loses its data on restart. Use a database on a real site.

## More

[Documentation](https://github.com/dpdpjs/dpdp.js/tree/main/docs) · [Security policy](https://github.com/dpdpjs/dpdp.js/blob/main/SECURITY.md) · Apache-2.0

Installing DPDP.js does not make an organisation compliant with the DPDP Act.
