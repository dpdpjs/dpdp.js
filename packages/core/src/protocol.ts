import type { NoticeRef, PrivacyConfig } from "./config.js";
import type { ConsentEvent, ConsentState } from "./consent.js";
import type { DpdpErrorCode } from "./errors.js";

/** `POST {apiUrl}/consent` */
export interface SubmitChoicesRequest {
  choices: Record<string, boolean>;
  notice: NoticeRef;
  idempotencyKey: string;
}

/** `POST {apiUrl}/consent/withdraw` */
export interface WithdrawRequest {
  purposes: string[];
  idempotencyKey: string;
}

export type HistoryEntry = Omit<ConsentEvent, "id">;

/** `GET {apiUrl}/config` */
export type ConfigResponse = PrivacyConfig;
/** `GET {apiUrl}/consent` and both `POST` endpoints */
export interface ConsentResponse {
  consent: ConsentState;
}
/** `GET {apiUrl}/consent/history` */
export interface HistoryResponse {
  history: HistoryEntry[];
}
export interface ErrorResponse {
  error: { code: DpdpErrorCode; message: string };
}

/** What the browser SDK needs from a backend. Implement it to use a different protocol. */
export interface BackendAdapter {
  /** `false` marks state that no server confirmed, as in development mode. */
  readonly authoritative: boolean;
  getConfig(signal: AbortSignal): Promise<PrivacyConfig>;
  getConsent(signal: AbortSignal): Promise<ConsentState>;
  submitChoices(request: SubmitChoicesRequest, signal: AbortSignal): Promise<ConsentState>;
  withdraw(request: WithdrawRequest, signal: AbortSignal): Promise<ConsentState>;
  getHistory(signal: AbortSignal): Promise<HistoryEntry[]>;
}
