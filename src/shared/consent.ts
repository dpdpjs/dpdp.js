import type { NoticeRef } from "./config.js";

export type ConsentEventType = "granted" | "refused" | "withdrawn";
export type ConsentStatus = "not_asked" | ConsentEventType;

/** Whose record it is. */
export interface SubjectScope {
  tenantId: string;
  subjectId: string;
}

export interface ConsentEvent {
  type: ConsentEventType;
  purpose: string;
  /** The notice shown with the request. `null` for withdrawals, which need no notice. */
  notice: NoticeRef | null;
  /** Server time, ISO 8601 UTC. */
  at: string;
  /** Where the choice was made, for example `web` or `support-desk`. */
  source: string;
}

/** One stored operation. A request that changed nothing has an empty `events` list. */
export interface ConsentCommit extends SubjectScope {
  /** 1 for the subject's first commit, then rises by 1. */
  sequence: number;
  idempotencyKey: string;
  /** Canonical form of the request, used to detect a key that is reused for a different request. */
  fingerprint: string;
  events: readonly ConsentEvent[];
  /** Signature over this commit and the `hash` before it. */
  hash: string;
  /** `true` until `onWithdraw` has finished for the withdrawals in this commit. Not signed. */
  pending: boolean;
}

export interface PurposeConsent {
  status: ConsentStatus;
  notice: NoticeRef | null;
  updatedAt: string | null;
}

export interface ConsentState {
  purposes: Record<string, PurposeConsent>;
  /** Purposes never asked about, or granted under another notice version. */
  needsDecision: string[];
}

/**
 * Append-only storage. `append` must be atomic and must throw a `DpdpError` with the code
 * `STORE_CONFLICT` when the subject already has a commit with the same `sequence` or the same
 * `idempotencyKey`.
 */
export interface ConsentStore {
  /** All commits of one subject, in rising `sequence` order. */
  read(scope: SubjectScope): Promise<readonly ConsentCommit[]>;
  append(commit: ConsentCommit): Promise<void>;
  /** All commits of one tenant with `pending: true`, in any order. */
  readPending(tenantId: string): Promise<readonly ConsentCommit[]>;
  /** Sets `pending` to `false`. Does nothing when the commit is gone. */
  markDone(commit: SubjectScope & Pick<ConsentCommit, "sequence">): Promise<void>;
  /** Removes all commits of one subject. */
  deleteSubject(scope: SubjectScope): Promise<void>;
}
