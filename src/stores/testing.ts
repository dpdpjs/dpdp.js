import type { ConsentCommit, ConsentStore } from "../shared/consent.js";
import { isDpdpError } from "../shared/errors.js";

export interface ContractCase {
  name: string;
  run: () => Promise<void>;
}

function check(condition: boolean, message: string): void {
  if (!condition) throw new Error(`ConsentStore contract: ${message}`);
}

function commit(sequence: number, overrides: Partial<ConsentCommit> = {}): ConsentCommit {
  return {
    tenantId: "t1",
    subjectId: "s1",
    sequence,
    idempotencyKey: `key-${sequence}`,
    fingerprint: `{"n":${sequence}}`,
    hash: `hash-${sequence}`,
    pending: false,
    events: [
      {
        type: "granted",
        purpose: "analytics",
        notice: { version: "1", language: "hi" },
        at: "2027-06-01T00:00:00.000Z",
        source: "web",
      },
    ],
    ...overrides,
  };
}

async function conflicts(append: Promise<void>): Promise<boolean> {
  try {
    await append;
    return false;
  } catch (error) {
    if (isDpdpError(error, "STORE_CONFLICT")) return true;
    throw error;
  }
}

/**
 * Cases every `ConsentStore` must pass. Run each one in your own test framework.
 * `createStore` must return an empty store on every call.
 */
export function consentStoreContract(
  createStore: () => ConsentStore | Promise<ConsentStore>,
): ContractCase[] {
  const scope = { tenantId: "t1", subjectId: "s1" };
  const define = (name: string, body: (store: ConsentStore) => Promise<void>): ContractCase => ({
    name,
    run: async () => body(await createStore()),
  });
  return [
    define("returns an empty list for an unknown subject", async (store) => {
      check((await store.read(scope)).length === 0, "expected no commits");
    }),
    define("returns a commit unchanged", async (store) => {
      const original = commit(1);
      await store.append(original);
      const [stored] = await store.read(scope);
      check(stored !== undefined, "commit is missing");
      check(canonical(stored) === canonical(original), "commit changed in storage");
    }),
    define("keeps commits that have no events", async (store) => {
      await store.append(commit(1, { events: [] }));
      check((await store.read(scope))[0]?.events.length === 0, "empty commit is missing");
    }),
    define("orders commits by sequence", async (store) => {
      for (let n = 1; n <= 12; n++) await store.append(commit(n));
      const order = (await store.read(scope)).map((entry) => entry.sequence);
      check(
        order.every((sequence, index) => sequence === index + 1) && order.length === 12,
        `wrong order: ${order.join(",")}`,
      );
    }),
    define("rejects a used sequence", async (store) => {
      await store.append(commit(1));
      check(await conflicts(store.append(commit(1, { idempotencyKey: "other" }))), "no conflict");
      check((await store.read(scope)).length === 1, "the rejected commit was stored");
    }),
    define("rejects a used idempotency key", async (store) => {
      await store.append(commit(1));
      check(await conflicts(store.append(commit(2, { idempotencyKey: "key-1" }))), "no conflict");
      check((await store.read(scope)).length === 1, "the rejected commit was stored");
    }),
    define("lets one of several concurrent writers win", async (store) => {
      const results = await Promise.all(
        Array.from({ length: 8 }, (_, n) =>
          conflicts(store.append(commit(1, { idempotencyKey: `writer-${n}` }))),
        ),
      );
      check(results.filter((lost) => !lost).length === 1, "expected exactly one winner");
    }),
    define("separates tenants and subjects", async (store) => {
      await store.append(commit(1));
      await store.append(commit(1, { tenantId: "t2" }));
      await store.append(commit(1, { subjectId: "s2" }));
      check((await store.read(scope)).length === 1, "scopes are mixed");
    }),
    define("lists pending commits of one tenant until they are done", async (store) => {
      await store.append(commit(1, { pending: true }));
      await store.append(commit(2));
      await store.append(commit(1, { subjectId: "s2", pending: true }));
      await store.append(commit(1, { tenantId: "t2", pending: true }));
      const pending = async () =>
        (await store.readPending("t1")).map((entry) => `${entry.subjectId} ${entry.sequence}`);
      check((await pending()).sort().join() === "s1 1,s2 1", "wrong pending commits");
      await store.markDone({ ...scope, sequence: 1 });
      await store.markDone({ ...scope, sequence: 99 });
      check((await pending()).join() === "s2 1", "markDone changed the wrong commit");
      check((await store.read(scope))[0]?.pending === false, "pending is still set");
      check((await store.readPending("t2")).length === 1, "another tenant was changed");
    }),
    define("deletes one subject only", async (store) => {
      await store.append(commit(1));
      await store.append(commit(1, { subjectId: "s2" }));
      await store.deleteSubject(scope);
      check((await store.read(scope)).length === 0, "subject was not deleted");
      const other = await store.read({ tenantId: "t1", subjectId: "s2" });
      check(other.length === 1, "another subject was deleted");
    }),
  ];
}

/** JSON with sorted keys, because databases may return keys in another order. */
function canonical(value: unknown): string {
  return JSON.stringify(value, (_key, inner: unknown) =>
    typeof inner === "object" && inner !== null && !Array.isArray(inner)
      ? Object.fromEntries(Object.entries(inner).sort(([a], [b]) => (a < b ? -1 : 1)))
      : inner,
  );
}
