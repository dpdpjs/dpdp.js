// A ConsentStore on SQLite, using the driver that ships with Node.js 22.13 and later.
import { DatabaseSync } from "node:sqlite";
import { DpdpError } from "@dpdpjs/core";

const SQLITE_CONSTRAINT = 19;

export class SqliteConsentStore {
  #db;

  /** @param {string} path A file path, or ":memory:". */
  constructor(path) {
    this.#db = new DatabaseSync(path);
    this.#db.exec(`
      PRAGMA journal_mode = WAL;
      CREATE TABLE IF NOT EXISTS consent_commits (
        tenant_id       TEXT NOT NULL,
        subject_id      TEXT NOT NULL,
        sequence        INTEGER NOT NULL,
        idempotency_key TEXT NOT NULL,
        fingerprint     TEXT NOT NULL,
        recorded_at     TEXT NOT NULL,
        events          TEXT NOT NULL,
        PRIMARY KEY (tenant_id, subject_id, sequence),
        UNIQUE (tenant_id, subject_id, idempotency_key)
      ) STRICT;
    `);
  }

  async read({ tenantId, subjectId }) {
    return this.#db
      .prepare(
        "SELECT * FROM consent_commits WHERE tenant_id = ? AND subject_id = ? ORDER BY sequence",
      )
      .all(tenantId, subjectId)
      .map((row) => ({
        tenantId: row.tenant_id,
        subjectId: row.subject_id,
        sequence: row.sequence,
        idempotencyKey: row.idempotency_key,
        fingerprint: row.fingerprint,
        recordedAt: row.recorded_at,
        events: JSON.parse(row.events),
      }));
  }

  async append(commit) {
    try {
      this.#db
        .prepare("INSERT INTO consent_commits VALUES (?, ?, ?, ?, ?, ?, ?)")
        .run(
          commit.tenantId,
          commit.subjectId,
          commit.sequence,
          commit.idempotencyKey,
          commit.fingerprint,
          commit.recordedAt,
          JSON.stringify(commit.events),
        );
    } catch (error) {
      // The low byte of an extended SQLite code is the primary code.
      if ((error.errcode & 0xff) === SQLITE_CONSTRAINT) {
        throw new DpdpError("STORE_CONFLICT", "sequence or idempotency key is taken", {
          cause: error,
        });
      }
      throw error;
    }
  }

  async deleteSubject({ tenantId, subjectId }) {
    this.#db
      .prepare("DELETE FROM consent_commits WHERE tenant_id = ? AND subject_id = ?")
      .run(tenantId, subjectId);
  }

  close() {
    this.#db.close();
  }
}
