import { DpdpError, type ConsentCommit, type ConsentStore, type SubjectScope } from "@dpdpjs/core";

const keyOf = (scope: SubjectScope) => JSON.stringify([scope.tenantId, scope.subjectId]);

/** Keeps consent in process memory. Data is lost on restart: use it for tests and local work. */
export class MemoryConsentStore implements ConsentStore {
  readonly #commits = new Map<string, ConsentCommit[]>();

  read(scope: SubjectScope): Promise<readonly ConsentCommit[]> {
    return Promise.resolve(structuredClone(this.#commits.get(keyOf(scope)) ?? []));
  }

  append(commit: ConsentCommit): Promise<void> {
    const key = keyOf(commit);
    const existing = this.#commits.get(key) ?? [];
    const taken = existing.some(
      (other) =>
        other.sequence === commit.sequence || other.idempotencyKey === commit.idempotencyKey,
    );
    if (taken) {
      return Promise.reject(
        new DpdpError("STORE_CONFLICT", "sequence or idempotency key is taken"),
      );
    }
    this.#commits.set(key, [...existing, structuredClone(commit)]);
    return Promise.resolve();
  }

  deleteSubject(scope: SubjectScope): Promise<void> {
    this.#commits.delete(keyOf(scope));
    return Promise.resolve();
  }
}
