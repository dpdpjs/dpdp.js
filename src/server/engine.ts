import { createHmac } from "node:crypto";
import {
  assertPrivacyConfig,
  defaultLanguage,
  needsConsent,
  type NoticeRef,
  type PrivacyConfig,
} from "../shared/config.js";
import type {
  ConsentCommit,
  ConsentEvent,
  ConsentState,
  ConsentStore,
  SubjectScope,
} from "../shared/consent.js";
import { DpdpError, isDpdpError } from "../shared/errors.js";
import { newId } from "../shared/runtime.js";
import { assertId } from "../shared/validate.js";

const MAX_ATTEMPTS = 20;
const WITHDRAW_TIMEOUT_MS = 10_000;

export interface Withdrawal {
  userId: string;
  purpose: string;
  /** Server time of the withdrawal, ISO 8601 UTC. */
  at: string;
}

export interface EngineOptions extends PrivacyConfig {
  store: ConsentStore;
  secret: string;
  tenantId?: string;
  previousVersions?: readonly string[];
  onWithdraw?: (withdrawal: Withdrawal, signal: AbortSignal) => void | Promise<void>;
  onError?: (error: unknown) => void;
  now?: () => Date;
}

export interface OperationOptions {
  idempotencyKey?: string;
  source?: string;
}

export type Verification = { valid: true } | { valid: false; brokenAt: number };

type Draft = Pick<ConsentEvent, "type" | "purpose" | "notice">;

/** Decides what a choice changes, and records it. */
export class ConsentEngine {
  readonly #options: EngineOptions;
  readonly #asked: readonly string[];

  constructor(options: EngineOptions) {
    assertPrivacyConfig(options);
    if (typeof options.secret !== "string" || options.secret.length < 32) {
      throw new DpdpError("INVALID_CONFIG", "secret must have at least 32 characters");
    }
    this.#options = options;
    this.#asked = options.purposes.filter(needsConsent).map((purpose) => purpose.id);
  }

  record(
    userId: string,
    choices: Readonly<Record<string, boolean>>,
    notice: NoticeRef,
    options?: OperationOptions,
  ): Promise<ConsentState> {
    this.#checkNotice(notice);
    const entries = Object.entries(choices).sort(([a], [b]) => (a < b ? -1 : 1));
    if (entries.length === 0) throw new DpdpError("INVALID_INPUT", "choices must not be empty");
    for (const [purpose, granted] of entries) {
      this.#checkPurpose(purpose);
      if (typeof granted !== "boolean") {
        throw new DpdpError("INVALID_INPUT", `the choice for "${purpose}" must be true or false`);
      }
    }
    const seen = { version: notice.version, language: notice.language };
    return this.#run(userId, ["choices", entries, seen], options, (state) =>
      entries.flatMap(([purpose, granted]) => transition(state, purpose, granted, seen)),
    );
  }

  withdraw(
    userId: string,
    purposes: readonly string[] | "all",
    options?: OperationOptions,
  ): Promise<ConsentState> {
    const requested = purposes === "all" ? purposes : [...new Set(purposes)].sort();
    if (requested.length === 0) throw new DpdpError("INVALID_INPUT", "purposes must not be empty");
    if (requested !== "all") requested.forEach((purpose) => this.#checkPurpose(purpose));
    return this.#run(userId, ["withdraw", requested], options, (state) =>
      (requested === "all" ? this.#asked : requested)
        .filter((purpose) => state.purposes[purpose]?.status === "granted")
        .map((purpose) => ({ type: "withdrawn", purpose, notice: null })),
    );
  }

  async getConsent(userId: string | null): Promise<ConsentState> {
    return this.#derive(userId === null ? [] : await this.#read(userId));
  }

  async hasConsent(userId: string, purpose: string): Promise<boolean> {
    this.#checkPurpose(purpose);
    return (await this.getConsent(userId)).purposes[purpose]?.status === "granted";
  }

  async getHistory(userId: string): Promise<ConsentEvent[]> {
    return (await this.#read(userId)).flatMap((commit) => commit.events);
  }

  async verifyHistory(userId: string): Promise<Verification> {
    let previous = "";
    let expected = 1;
    for (const commit of await this.#read(userId)) {
      if (commit.sequence !== expected || commit.hash !== this.#sign(commit, previous)) {
        return { valid: false, brokenAt: expected };
      }
      previous = commit.hash;
      expected++;
    }
    return { valid: true };
  }

  async deleteUser(userId: string): Promise<void> {
    await this.#options.store.deleteSubject(this.#scope(userId));
  }

  async #run(
    userId: string,
    request: unknown,
    { idempotencyKey = newId(), source = "web" }: OperationOptions = {},
    plan: (state: ConsentState) => Draft[],
  ): Promise<ConsentState> {
    assertId(idempotencyKey, "idempotencyKey");
    assertId(source, "source");
    const scope = this.#scope(userId);
    const fingerprint = JSON.stringify(request);

    for (let attempt = 1; ; attempt++) {
      const commits = await this.#options.store.read(scope);
      const earlier = commits.find((commit) => commit.idempotencyKey === idempotencyKey);
      if (earlier) {
        if (earlier.fingerprint !== fingerprint) {
          throw new DpdpError(
            "IDEMPOTENCY_MISMATCH",
            "idempotencyKey was already used for a different request",
          );
        }
        const state = this.#derive(commits);
        // Runs again because the first call may have stopped before onWithdraw finished.
        // Purposes granted again since then are skipped.
        await this.#reportWithdrawals(
          userId,
          earlier.events.filter((event) => state.purposes[event.purpose]?.status === "withdrawn"),
        );
        return state;
      }

      const at = (this.#options.now?.() ?? new Date()).toISOString();
      const events = plan(this.#derive(commits)).map((draft) => ({ ...draft, at, source }));
      const last = commits.at(-1);
      // Stored even without events. Otherwise a late copy of this request could run again after a
      // newer choice and overwrite it.
      const unsigned = {
        ...scope,
        sequence: (last?.sequence ?? 0) + 1,
        idempotencyKey,
        fingerprint,
        events,
      };
      const commit = { ...unsigned, hash: this.#sign(unsigned, last?.hash ?? "") };
      try {
        await this.#options.store.append(commit);
      } catch (error) {
        if (isDpdpError(error, "STORE_CONFLICT") && attempt < MAX_ATTEMPTS) continue;
        throw error;
      }
      await this.#reportWithdrawals(userId, events);
      return this.#derive([...commits, commit]);
    }
  }

  #read(userId: string): Promise<readonly ConsentCommit[]> {
    return this.#options.store.read(this.#scope(userId));
  }

  #scope(userId: string): SubjectScope {
    const scope = { tenantId: this.#options.tenantId ?? "default", subjectId: userId };
    assertId(scope.tenantId, "tenantId");
    assertId(scope.subjectId, "user ID");
    return scope;
  }

  /** Lists the fields one by one, because a database may return object keys in another order. */
  #sign(commit: Omit<ConsentCommit, "hash">, previous: string): string {
    const content = [
      "history",
      previous,
      commit.tenantId,
      commit.subjectId,
      commit.sequence,
      commit.idempotencyKey,
      commit.fingerprint,
      commit.events.map(({ type, purpose, notice, at, source }) => [
        type,
        purpose,
        notice && [notice.version, notice.language],
        at,
        source,
      ]),
    ];
    return createHmac("sha256", this.#options.secret).update(JSON.stringify(content)).digest("hex");
  }

  #derive(commits: readonly ConsentCommit[]): ConsentState {
    const latest = new Map<string, ConsentEvent>();
    for (const commit of commits) {
      for (const event of commit.events) latest.set(event.purpose, event);
    }
    const state: ConsentState = { purposes: {}, needsDecision: [] };
    for (const purpose of this.#asked) {
      const event = latest.get(purpose);
      state.purposes[purpose] = {
        status: event?.type ?? "not_asked",
        notice: event?.notice ?? null,
        updatedAt: event?.at ?? null,
      };
      const outdated =
        event?.type === "granted" && event.notice?.version !== this.#options.notice.version;
      if (!event || outdated) state.needsDecision.push(purpose);
    }
    return state;
  }

  #checkPurpose(purpose: string): void {
    if (this.#asked.includes(purpose)) return;
    if (this.#options.purposes.some((entry) => entry.id === purpose)) {
      throw new DpdpError(
        "PURPOSE_WITHOUT_CONSENT",
        `purpose "${purpose}" is marked withoutConsent, so there is no consent to record or check`,
      );
    }
    throw new DpdpError("UNKNOWN_PURPOSE", "purpose is not configured");
  }

  #checkNotice({ version, language }: NoticeRef): void {
    const { notice, previousVersions = [] } = this.#options;
    if (version !== notice.version) {
      if (!previousVersions.includes(version)) {
        throw new DpdpError("UNKNOWN_NOTICE", "notice version is not configured");
      }
      assertId(language, "language");
    } else if (
      language !== defaultLanguage(notice) &&
      !Object.hasOwn(notice.translations ?? {}, language)
    ) {
      throw new DpdpError("UNKNOWN_NOTICE", "notice is not available in that language");
    }
  }

  /** The withdrawal is stored before this runs, so a failure here cannot undo it. */
  async #reportWithdrawals(userId: string, events: readonly ConsentEvent[]): Promise<void> {
    const { onWithdraw, onError } = this.#options;
    if (!onWithdraw) return;
    await Promise.all(
      events
        .filter((event) => event.type === "withdrawn")
        .map(async ({ purpose, at }) => {
          try {
            await withTimeout((signal) => onWithdraw({ userId, purpose, at }, signal));
          } catch (error) {
            onError?.(error);
          }
        }),
    );
  }
}

function transition(
  state: ConsentState,
  purpose: string,
  granted: boolean,
  notice: NoticeRef,
): Draft[] {
  const current = state.purposes[purpose];
  if (granted) {
    const same = current?.status === "granted" && current.notice?.version === notice.version;
    return same ? [] : [{ type: "granted", purpose, notice }];
  }
  if (current?.status === "granted") return [{ type: "withdrawn", purpose, notice: null }];
  return current?.status === "not_asked" ? [{ type: "refused", purpose, notice }] : [];
}

async function withTimeout(run: (signal: AbortSignal) => void | Promise<void>): Promise<void> {
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    await Promise.race([
      run(controller.signal),
      new Promise<never>((_resolve, reject) => {
        timer = setTimeout(() => {
          const error = new Error(`onWithdraw took longer than ${WITHDRAW_TIMEOUT_MS} ms`);
          controller.abort(error);
          reject(error);
        }, WITHDRAW_TIMEOUT_MS);
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}
