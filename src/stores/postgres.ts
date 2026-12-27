import type { ConsentCommit, ConsentStore } from "../shared/consent.js";
import { DpdpError } from "../shared/errors.js";

/** The part of a `pg` Pool or Client that the store uses. */
export interface PostgresClient {
  query(text: string, values?: unknown[]): Promise<{ rows: unknown[] }>;
}

export interface PostgresOptions {
  /** Set to `false` when you create the table yourself with `postgresSchema`. Default: `true`. */
  createTable?: boolean;
}

// Safe to run again. The second statement upgrades tables made by version 0.1.
const statements = [
  `CREATE TABLE IF NOT EXISTS dpdp_consent (
  tenant_id       text    NOT NULL,
  subject_id      text    NOT NULL,
  sequence        integer NOT NULL,
  idempotency_key text    NOT NULL,
  fingerprint     text    NOT NULL,
  events          jsonb   NOT NULL,
  hash            text    NOT NULL,
  PRIMARY KEY (tenant_id, subject_id, sequence),
  UNIQUE (tenant_id, subject_id, idempotency_key)
)`,
  "ALTER TABLE dpdp_consent ADD COLUMN IF NOT EXISTS pending boolean NOT NULL DEFAULT false",
  "CREATE INDEX IF NOT EXISTS dpdp_consent_pending ON dpdp_consent (tenant_id) WHERE pending",
];

/** SQL for your own migration. Run it again when you update from version 0.1. */
export const postgresSchema = `${statements.join(";\n")};\n`;

const UNIQUE_VIOLATION = "23505";
/** Two servers can create the same thing at the same moment. The second one gets one of these. */
const ALREADY_EXISTS = [UNIQUE_VIOLATION, "42P07", "42701"];
const codeOf = (error: unknown) => (error as { code?: unknown } | null)?.code;

/** Stores consent in PostgreSQL through your own `pg` pool. Creates the table on first use. */
export function postgres(client: PostgresClient, options: PostgresOptions = {}): ConsentStore {
  const prepare = async () => {
    // The index is made last, so nothing is left to do when it is there.
    const { rows } = await client.query("SELECT to_regclass('dpdp_consent_pending') AS found");
    if ((rows[0] as { found: unknown } | undefined)?.found) return;
    for (const statement of statements) {
      await client.query(statement).catch((error: unknown) => {
        if (!ALREADY_EXISTS.includes(String(codeOf(error)))) throw error;
      });
    }
  };
  let prepared: Promise<void> | undefined;
  const query = async (text: string, values: unknown[]) => {
    if (options.createTable !== false) {
      prepared ??= prepare().catch((error: unknown) => {
        prepared = undefined;
        throw error;
      });
      await prepared;
    }
    return client.query(text, values);
  };
  return {
    async read({ tenantId, subjectId }) {
      const { rows } = await query(
        "SELECT * FROM dpdp_consent WHERE tenant_id = $1 AND subject_id = $2 ORDER BY sequence",
        [tenantId, subjectId],
      );
      return rows.map(toCommit);
    },
    async append(commit) {
      try {
        await query(
          `INSERT INTO dpdp_consent
           (tenant_id, subject_id, sequence, idempotency_key, fingerprint, events, hash, pending)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
          [
            commit.tenantId,
            commit.subjectId,
            commit.sequence,
            commit.idempotencyKey,
            commit.fingerprint,
            JSON.stringify(commit.events),
            commit.hash,
            commit.pending,
          ],
        );
      } catch (cause) {
        if (codeOf(cause) !== UNIQUE_VIOLATION) throw cause;
        throw new DpdpError("STORE_CONFLICT", "sequence or key is taken", { cause });
      }
    },
    async readPending(tenantId) {
      const { rows } = await query("SELECT * FROM dpdp_consent WHERE tenant_id = $1 AND pending", [
        tenantId,
      ]);
      return rows.map(toCommit);
    },
    async markDone({ tenantId, subjectId, sequence }) {
      await query(
        `UPDATE dpdp_consent SET pending = false
         WHERE tenant_id = $1 AND subject_id = $2 AND sequence = $3`,
        [tenantId, subjectId, sequence],
      );
    },
    async deleteSubject({ tenantId, subjectId }) {
      await query("DELETE FROM dpdp_consent WHERE tenant_id = $1 AND subject_id = $2", [
        tenantId,
        subjectId,
      ]);
    },
  };
}

function toCommit(value: unknown): ConsentCommit {
  const row = value as Record<string, unknown>;
  return {
    tenantId: String(row.tenant_id),
    subjectId: String(row.subject_id),
    sequence: Number(row.sequence),
    idempotencyKey: String(row.idempotency_key),
    fingerprint: String(row.fingerprint),
    events: row.events as ConsentCommit["events"],
    hash: String(row.hash),
    pending: row.pending === true,
  };
}
