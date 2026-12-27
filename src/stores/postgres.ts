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

export const postgresSchema = `CREATE TABLE IF NOT EXISTS dpdp_consent (
  tenant_id       text    NOT NULL,
  subject_id      text    NOT NULL,
  sequence        integer NOT NULL,
  idempotency_key text    NOT NULL,
  fingerprint     text    NOT NULL,
  events          jsonb   NOT NULL,
  hash            text    NOT NULL,
  PRIMARY KEY (tenant_id, subject_id, sequence),
  UNIQUE (tenant_id, subject_id, idempotency_key)
)`;

const UNIQUE_VIOLATION = "23505";
const codeOf = (error: unknown) => (error as { code?: unknown } | null)?.code;

/** Stores consent in PostgreSQL through your own `pg` pool. Creates the table on first use. */
export function postgres(client: PostgresClient, options: PostgresOptions = {}): ConsentStore {
  let table: Promise<unknown> | undefined;
  const ready = async () => {
    if (options.createTable === false) return;
    table ??= client.query(postgresSchema).catch((error: unknown) => {
      // Another server created the table at the same moment.
      if (codeOf(error) === UNIQUE_VIOLATION) return;
      table = undefined;
      throw error;
    });
    await table;
  };
  return {
    async read({ tenantId, subjectId }) {
      await ready();
      const { rows } = await client.query(
        `SELECT sequence, idempotency_key, fingerprint, events, hash FROM dpdp_consent
         WHERE tenant_id = $1 AND subject_id = $2 ORDER BY sequence`,
        [tenantId, subjectId],
      );
      return (rows as Record<string, unknown>[]).map((row) => ({
        tenantId,
        subjectId,
        sequence: Number(row.sequence),
        idempotencyKey: String(row.idempotency_key),
        fingerprint: String(row.fingerprint),
        events: row.events as ConsentCommit["events"],
        hash: String(row.hash),
      }));
    },
    async append(commit) {
      await ready();
      try {
        await client.query("INSERT INTO dpdp_consent VALUES ($1, $2, $3, $4, $5, $6, $7)", [
          commit.tenantId,
          commit.subjectId,
          commit.sequence,
          commit.idempotencyKey,
          commit.fingerprint,
          JSON.stringify(commit.events),
          commit.hash,
        ]);
      } catch (cause) {
        if (codeOf(cause) !== UNIQUE_VIOLATION) throw cause;
        throw new DpdpError("STORE_CONFLICT", "sequence or key is taken", { cause });
      }
    },
    async deleteSubject({ tenantId, subjectId }) {
      await ready();
      await client.query("DELETE FROM dpdp_consent WHERE tenant_id = $1 AND subject_id = $2", [
        tenantId,
        subjectId,
      ]);
    },
  };
}
