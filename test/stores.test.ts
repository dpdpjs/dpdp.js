import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import pg from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createDpdp, memory } from "../src/server/index.js";
import { postgres, type PostgresClient } from "../src/stores/postgres.js";
import { sqlite } from "../src/stores/sqlite.js";
import { consentStoreContract } from "../src/stores/testing.js";
import { config, secret } from "./fixtures.js";

describe("memory", () => {
  for (const { name, run } of consentStoreContract(memory)) it(name, run);
});

describe("sqlite", () => {
  for (const { name, run } of consentStoreContract(() => sqlite(":memory:"))) it(name, run);

  it("keeps consent after the file is closed and opened again", async () => {
    const folder = mkdtempSync(join(tmpdir(), "dpdp-"));
    const path = join(folder, "consent.db");
    try {
      const first = sqlite(path);
      await createDpdp({ ...config, secret, store: first }).recordConsent("u1", {
        analytics: true,
      });
      first.close();
      const second = sqlite(path);
      const dpdp = createDpdp({ ...config, secret, store: second });
      expect(await dpdp.hasConsent("u1", "analytics")).toBe(true);
      expect(await dpdp.verifyHistory("u1")).toEqual({ valid: true });
      second.close();
    } finally {
      rmSync(folder, { recursive: true, force: true });
    }
  });
});

function postgresTests(connect: () => PostgresClient) {
  for (const { name, run } of consentStoreContract(async () => {
    await connect().query("DROP TABLE IF EXISTS dpdp_consent");
    return postgres(connect());
  })) {
    it(name, run);
  }

  it("verifies a history whose JSON keys PostgreSQL reordered", async () => {
    await connect().query("DROP TABLE IF EXISTS dpdp_consent");
    const dpdp = createDpdp({ ...config, secret, store: postgres(connect()) });
    await dpdp.recordConsent("u1", { analytics: true, marketing: false });
    await dpdp.withdraw("u1", "all");
    expect(await dpdp.verifyHistory("u1")).toEqual({ valid: true });
    await connect().query(
      `UPDATE dpdp_consent SET events = '[]' WHERE subject_id = 'u1' AND sequence = 2`,
    );
    expect(await dpdp.verifyHistory("u1")).toEqual({ valid: false, brokenAt: 2 });
  });
}

describe("postgres (PGlite)", () => {
  let db: PGlite;
  beforeAll(async () => {
    db = await PGlite.create();
    // The first start compiles WebAssembly, which is slow on a busy computer.
  }, 60_000);
  afterAll(() => db.close());
  postgresTests(() => db);

  it("does not create a table when createTable is false", async () => {
    await db.query("DROP TABLE IF EXISTS dpdp_consent");
    const store = postgres(db, { createTable: false });
    await expect(store.read({ tenantId: "t", subjectId: "s" })).rejects.toThrow("dpdp_consent");
  });
});

describe.skipIf(!process.env.DATABASE_URL)("postgres (server)", () => {
  let pool: pg.Pool;
  beforeAll(() => {
    pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
  });
  afterAll(() => pool.end());
  postgresTests(() => pool);

  it("creates the table when several servers start at once", async () => {
    await pool.query("DROP TABLE IF EXISTS dpdp_consent");
    await Promise.all(
      Array.from({ length: 8 }, () =>
        postgres(pool).read({ tenantId: "default", subjectId: "nobody" }),
      ),
    );
  });

  it("keeps 15 parallel choices of one person", async () => {
    await pool.query("DROP TABLE IF EXISTS dpdp_consent");
    const dpdp = createDpdp({ ...config, secret, store: postgres(pool) });
    await Promise.all(
      Array.from({ length: 15 }, (_, n) => dpdp.recordConsent("u1", { analytics: n % 2 === 0 })),
    );
    const { rows } = await pool.query("SELECT sequence FROM dpdp_consent ORDER BY sequence");
    expect(rows).toHaveLength(15);
    expect(await dpdp.verifyHistory("u1")).toEqual({ valid: true });
  });
});

describe("consentStoreContract", () => {
  it("fails for a store that saves nothing", async () => {
    const broken = () => ({ ...memory(), append: () => Promise.resolve() });
    const results = await Promise.allSettled(consentStoreContract(broken).map(({ run }) => run()));
    expect(results.filter((result) => result.status === "rejected").length).toBeGreaterThan(5);
  });
});
