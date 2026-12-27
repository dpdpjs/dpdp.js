# Storage adapters

`@dpdpjs/storage` has `MemoryConsentStore` for tests and local work. For a real site, write a class with three methods. A PostgreSQL adapter is planned.

```ts
interface ConsentStore {
  read(scope: { tenantId: string; subjectId: string }): Promise<readonly ConsentCommit[]>;
  append(commit: ConsentCommit): Promise<void>;
  deleteSubject(scope: { tenantId: string; subjectId: string }): Promise<void>;
}
```

## Rules

1. `read` returns all commits of one person, in rising `sequence` order.
2. `append` writes the whole commit or nothing.
3. `append` throws `new DpdpError("STORE_CONFLICT", "...")` when the person already has a commit with that `sequence` or that `idempotencyKey`. The engine then reads again and retries.
4. Other errors pass through unchanged.

Two unique constraints in a SQL database do most of this:

```sql
PRIMARY KEY (tenant_id, subject_id, sequence),
UNIQUE (tenant_id, subject_id, idempotency_key)
```

Do not check for duplicates with a `SELECT` before the `INSERT`. Two requests at the same time can both pass that check.

## Test your adapter

```js
import { consentStoreContract } from "@dpdpjs/storage/testing";
import { describe, it } from "vitest";
import { MyStore } from "./my-store.js";

describe("MyStore", () => {
  for (const { name, run } of consentStoreContract(() => new MyStore())) it(name, run);
});
```

The function you pass must return an empty store every time. The cases do not need Vitest: each one is a name and an async function that throws.

## A complete example

[`sqlite-store.mjs`](https://github.com/dpdpjs/dpdp.js/blob/main/examples/vanilla-html/sqlite-store.mjs) uses the SQLite driver of Node.js and passes the same tests.
