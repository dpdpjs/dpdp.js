import { DatabaseSync } from "node:sqlite";
import type { ConsentCommit, ConsentStore } from "../shared/consent.js";
import { DpdpError } from "../shared/errors.js";

const SQLITE_CONSTRAINT = 19;

/**
 * Stores consent in a SQLite file, with the driver that is part of Node.js. Creates the file and
 * the table. Pass `":memory:"` for tests.
 */
export function sqlite(path: string): ConsentStore & { close(): void } {
  const db = new DatabaseSync(path);
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA busy_timeout = 5000;
    CREATE TABLE IF NOT EXISTS dpdp_consent (
      tenant_id       TEXT NOT NULL,
      subject_id      TEXT NOT NULL,
      sequence        INTEGER NOT NULL,
      idempotency_key TEXT NOT NULL,
      fingerprint     TEXT NOT NULL,
      events          TEXT NOT NULL,
      hash            TEXT NOT NULL,
      pending         INTEGER NOT NULL DEFAULT 0,
      PRIMARY KEY (tenant_id, subject_id, sequence),
      UNIQUE (tenant_id, subject_id, idempotency_key)
    ) STRICT;
  `);
  // Tables made by version 0.1 do not have this column.
  const columns = db.prepare("PRAGMA table_info(dpdp_consent)").all();
  if (!columns.some((column) => column.name === "pending")) {
    db.exec("ALTER TABLE dpdp_consent ADD COLUMN pending INTEGER NOT NULL DEFAULT 0");
  }
  db.exec(
    "CREATE INDEX IF NOT EXISTS dpdp_consent_pending ON dpdp_consent (tenant_id) WHERE pending = 1",
  );
  const selectPending = db.prepare(
    "SELECT * FROM dpdp_consent WHERE tenant_id = ? AND pending = 1",
  );
  const done = db.prepare(
    "UPDATE dpdp_consent SET pending = 0 WHERE tenant_id = ? AND subject_id = ? AND sequence = ?",
  );
  const select = db.prepare(
    "SELECT * FROM dpdp_consent WHERE tenant_id = ? AND subject_id = ? ORDER BY sequence",
  );
  const insert = db.prepare("INSERT INTO dpdp_consent VALUES (?, ?, ?, ?, ?, ?, ?, ?)");
  const remove = db.prepare("DELETE FROM dpdp_consent WHERE tenant_id = ? AND subject_id = ?");

  // async turns a thrown driver error into a rejected promise.
  /* eslint-disable @typescript-eslint/require-await */
  return {
    async read({ tenantId, subjectId }) {
      return select.all(tenantId, subjectId).map(toCommit);
    },
    async readPending(tenantId) {
      return selectPending.all(tenantId).map(toCommit);
    },
    async markDone({ tenantId, subjectId, sequence }) {
      done.run(tenantId, subjectId, sequence);
    },
    async append(commit) {
      try {
        insert.run(
          commit.tenantId,
          commit.subjectId,
          commit.sequence,
          commit.idempotencyKey,
          commit.fingerprint,
          JSON.stringify(commit.events),
          commit.hash,
          commit.pending ? 1 : 0,
        );
      } catch (cause) {
        // The low byte of an extended SQLite code is the primary code.
        const code = (cause as { errcode?: number }).errcode ?? 0;
        if ((code & 0xff) !== SQLITE_CONSTRAINT) throw cause;
        throw new DpdpError("STORE_CONFLICT", "sequence or key is taken", { cause });
      }
    },
    async deleteSubject({ tenantId, subjectId }) {
      remove.run(tenantId, subjectId);
    },
    close: () => db.close(),
  };
}

function toCommit(row: Record<string, unknown>): ConsentCommit {
  return {
    tenantId: String(row.tenant_id),
    subjectId: String(row.subject_id),
    sequence: Number(row.sequence),
    idempotencyKey: String(row.idempotency_key),
    fingerprint: String(row.fingerprint),
    events: JSON.parse(String(row.events)) as ConsentCommit["events"],
    hash: String(row.hash),
    pending: row.pending === 1,
  };
}
