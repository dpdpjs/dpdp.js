import type { NoticeRef } from "./config.js";

export type ConsentEventType = "granted" | "refused" | "withdrawn";
export type ConsentStatus = "not_asked" | ConsentEventType;

/** Whose consent. `subjectId` must be opaque and must come from the server. */
export interface SubjectScope {
  tenantId: string;
  subjectId: string;
}

export interface ConsentEvent {
  id: string;
  type: ConsentEventType;
  purposeId: string;
  /** The notice shown with the request. `null` for withdrawals, which need no notice. */
  notice: NoticeRef | null;
  /** Server time, ISO 8601 UTC. */
  occurredAt: string;
  /** Where the choice was made, for example `web` or `support-desk`. */
  source: string;
}

/** One stored operation. A repeated request that changed nothing has an empty `events` list. */
export interface ConsentCommit extends SubjectScope {
  /** 1 for the subject's first commit, then rises by 1. */
  sequence: number;
  idempotencyKey: string;
  /** Canonical form of the request, used to detect a key that is reused for a different request. */
  fingerprint: string;
  recordedAt: string;
  events: readonly ConsentEvent[];
}

export interface PurposeConsent {
  status: ConsentStatus;
  notice: NoticeRef | null;
  updatedAt: string | null;
}

export interface ConsentState {
  sequence: number;
  purposes: Record<string, PurposeConsent>;
  /** Consent purposes never asked about, or granted under another notice version. */
  needsDecision: string[];
}

/**
 * Append-only storage. `append` must be atomic and must throw `STORE_CONFLICT` when the subject
 * already has a commit with the same `sequence` or the same `idempotencyKey`.
 */
export interface ConsentStore {
  /** All commits of one subject, in rising `sequence` order. */
  read(scope: SubjectScope): Promise<readonly ConsentCommit[]>;
  append(commit: ConsentCommit): Promise<void>;
  /** Removes all commits of one subject. DPDP.js never calls this by itself. */
  deleteSubject(scope: SubjectScope): Promise<void>;
}
