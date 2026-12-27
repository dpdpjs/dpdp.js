import type { ConsentCommit, ConsentStore, SubjectScope } from "../shared/consent.js";
import { DpdpError } from "../shared/errors.js";

const keyOf = (scope: SubjectScope) => JSON.stringify([scope.tenantId, scope.subjectId]);

/** Keeps consent in memory. Everything is lost on restart: use it for tests only. */
export function memory(): ConsentStore {
  const subjects = new Map<string, ConsentCommit[]>();
  return {
    read: (scope) => Promise.resolve(structuredClone(subjects.get(keyOf(scope)) ?? [])),
    append(commit) {
      const existing = subjects.get(keyOf(commit)) ?? [];
      const taken = existing.some(
        (other) =>
          other.sequence === commit.sequence || other.idempotencyKey === commit.idempotencyKey,
      );
      if (taken) {
        return Promise.reject(new DpdpError("STORE_CONFLICT", "sequence or key is taken"));
      }
      subjects.set(keyOf(commit), [...existing, structuredClone(commit)]);
      return Promise.resolve();
    },
    readPending(tenantId) {
      const commits = [...subjects.values()].flat();
      return Promise.resolve(
        structuredClone(commits.filter((entry) => entry.pending && entry.tenantId === tenantId)),
      );
    },
    markDone(commit) {
      const entry = subjects.get(keyOf(commit))?.find((e) => e.sequence === commit.sequence);
      if (entry) entry.pending = false;
      return Promise.resolve();
    },
    deleteSubject(scope) {
      subjects.delete(keyOf(scope));
      return Promise.resolve();
    },
  };
}
