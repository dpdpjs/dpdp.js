# @dpdpjs/storage

Consent stores for [DPDP.js](https://github.com/dpdpjs/dpdp.js). This version has an in-memory store for tests, and a set of tests for the store you write for your own database.

```js
import { consentStoreContract } from "@dpdpjs/storage/testing";
import { describe, it } from "vitest";
import { MyStore } from "./my-store.js";

describe("MyStore", () => {
  for (const { name, run } of consentStoreContract(() => new MyStore())) it(name, run);
});
```

The [SQLite store](https://github.com/dpdpjs/dpdp.js/blob/main/examples/vanilla-html/sqlite-store.mjs) in the example is about 80 lines and passes these tests.

## More

[Documentation](https://github.com/dpdpjs/dpdp.js/tree/main/docs) · [Security policy](https://github.com/dpdpjs/dpdp.js/blob/main/SECURITY.md) · Apache-2.0

Installing DPDP.js does not make an organisation compliant with the DPDP Act.
