import { defaultLanguage, type PrivacyConfig } from "../shared/config.js";
import type { ConsentEvent, ConsentState, ConsentStore } from "../shared/consent.js";
import { DpdpError } from "../shared/errors.js";
import { ConsentEngine, type Verification, type Withdrawal } from "./engine.js";
import { createHttpHandler, type FetchHandler, type GetClientIp, type GetUserId } from "./http.js";
import { visitorCookie } from "./identity.js";
import { toNodeHandler, type NodeHandler } from "./node.js";

export type { Notice, NoticeTranslation, Purpose, PurposeTranslation } from "../shared/config.js";
export type {
  ConsentCommit,
  ConsentEvent,
  ConsentState,
  ConsentStatus,
  ConsentStore,
  PurposeConsent,
  SubjectScope,
} from "../shared/consent.js";
export { DpdpError, isDpdpError, type DpdpErrorCode } from "../shared/errors.js";
export { memory } from "../stores/memory.js";
export type { FetchHandler, GetClientIp, GetUserId, NodeHandler, Verification, Withdrawal };

const RETRY_INTERVAL_MS = 60_000;

export interface DpdpOptions extends PrivacyConfig {
  /** `sqlite("consent.db")`, `postgres(pool)`, `memory()` or your own store. */
  store: ConsentStore;
  /**
   * At least 32 random characters. Signs the visitor cookie and the history. If you change it,
   * visitors are asked again and `verifyHistory` fails for older records.
   */
  secret: string;
  /**
   * Returns the ID of the signed-in person, from your session. Return `null` for visitors, who are
   * then recognised by a signed cookie. Never read the ID from the body or the query string.
   */
  getUserId?: GetUserId;
  /**
   * Runs after a withdrawal is stored. Stop the processing here. It has 10 seconds. After an error
   * or a crash it runs again until it succeeds, so make it safe to repeat.
   */
  onWithdraw?: (withdrawal: Withdrawal, signal: AbortSignal) => void | Promise<void>;
  /** Receives unexpected errors and errors from `onWithdraw`. Default: `console.error`. */
  onError?: (error: unknown) => void;
  /** Older notice versions that open pages may still send. */
  previousVersions?: readonly string[];
  /** Default: `"/api/privacy"`. */
  basePath?: string;
  /** Needed when the website and this server have different hosts. */
  allowedOrigins?: readonly string[];
  /**
   * Saved choices and withdrawals that one IP address may send in a minute. `false` turns the
   * limit off. Default: 60.
   */
  rateLimit?: number | false;
  /**
   * Returns the visitor's IP address. Needed behind a CDN such as Cloudflare, for example
   * `(request) => request.headers.get("cf-connecting-ip")`.
   */
  getClientIp?: GetClientIp;
  /** Set to `false` only for plain HTTP during development. Default: `true`. */
  secureCookie?: boolean;
  /** Keeps organisations apart in one store. Create one instance for each. */
  tenantId?: string;
}

export interface Dpdp {
  /** For `node:http`, Express and Connect. */
  handler: NodeHandler;
  /** For servers that use `Request` and `Response`. */
  fetch: FetchHandler;
  /** Check this right before you process personal data. */
  hasConsent(userId: string, purpose: string): Promise<boolean>;
  getConsent(userId: string): Promise<ConsentState>;
  /** Records choices made outside the website, such as on the phone or in an app. */
  recordConsent(
    userId: string,
    choices: Readonly<Record<string, boolean>>,
    options?: RecordOptions,
  ): Promise<ConsentState>;
  withdraw(
    userId: string,
    purposes: readonly string[] | "all",
    options?: Pick<RecordOptions, "source" | "idempotencyKey">,
  ): Promise<ConsentState>;
  /** All grants, refusals and withdrawals, oldest first. */
  getHistory(userId: string): Promise<ConsentEvent[]>;
  /** Detects records that were changed, reordered or removed in the middle. */
  verifyHistory(userId: string): Promise<Verification>;
  /** Deletes the consent record, which is also your proof of consent. */
  deleteUser(userId: string): Promise<void>;
  /**
   * Calls `onWithdraw` again where it failed or was interrupted. A running server does this every
   * minute. Call it from a scheduled job if your server does not keep running.
   */
  retryWithdrawals(): Promise<void>;
  /** Stops the retries, for example before you close the database. */
  close(): void;
}

export interface RecordOptions {
  /** Where the choice was made. Default: `"web"`. */
  source?: string;
  /** Language of the notice the person got. Default: the notice's own language. */
  language?: string;
  /** Send the same key when you retry, and the choice is recorded once. */
  idempotencyKey?: string;
}

export function createDpdp(options: DpdpOptions): Dpdp {
  const onError =
    options.onError ??
    ((error: unknown) => {
      console.error("[dpdp.js]", error);
    });
  const engine = new ConsentEngine({ ...options, onError });
  const basePath = options.basePath ?? "/api/privacy";
  if (!/^(\/[\w.~-]+)+$/.test(basePath)) {
    throw new DpdpError("INVALID_CONFIG", 'basePath must look like "/api/privacy"');
  }
  const { purposes, notice, rateLimit = 60 } = options;
  if (rateLimit !== false && !(Number.isInteger(rateLimit) && rateLimit > 0)) {
    throw new DpdpError("INVALID_CONFIG", "rateLimit must be a whole number above 0, or false");
  }
  const fetch = createHttpHandler({
    engine,
    config: { purposes, notice },
    basePath,
    visitor: visitorCookie(options.secret, options.secureCookie !== false),
    getUserId: options.getUserId,
    allowedOrigins: options.allowedOrigins,
    rateLimit,
    getClientIp: options.getClientIp,
    onError,
  });
  const retry = () => void engine.retryWithdrawals().catch(onError);
  let timer: ReturnType<typeof setInterval> | undefined;
  if (options.onWithdraw) {
    // unref, so that this timer alone does not keep the process running.
    timer = setInterval(retry, RETRY_INTERVAL_MS).unref();
    retry();
  }
  return {
    handler: toNodeHandler(fetch, basePath),
    fetch,
    hasConsent: (userId, purpose) => engine.hasConsent(userId, purpose),
    getConsent: (userId) => engine.getConsent(userId),
    // async, so that wrong input rejects the promise like every other failure.
    recordConsent: async (userId, choices, { language, ...rest } = {}) =>
      engine.record(
        userId,
        choices,
        { version: notice.version, language: language ?? defaultLanguage(notice) },
        rest,
      ),
    withdraw: async (userId, withdrawn, rest) => engine.withdraw(userId, withdrawn, rest),
    getHistory: (userId) => engine.getHistory(userId),
    verifyHistory: (userId) => engine.verifyHistory(userId),
    deleteUser: (userId) => engine.deleteUser(userId),
    retryWithdrawals: () => engine.retryWithdrawals(),
    close: () => clearInterval(timer),
  };
}
