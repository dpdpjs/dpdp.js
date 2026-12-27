import {
  assertId,
  assertPrivacyConfig,
  DpdpError,
  isDpdpError,
  randomIds,
  systemClock,
  type Clock,
  type ConsentCommit,
  type ConsentEvent,
  type ConsentEventType,
  type ConsentState,
  type ConsentStore,
  type IdGenerator,
  type NoticeRef,
  type PrivacyConfig,
  type SubjectScope,
} from "@dpdpjs/core";

const MAX_ATTEMPTS = 20;

export interface SubjectInput {
  subjectId: string;
  /** Default: `"default"`. */
  tenantId?: string;
}

interface OperationInput extends SubjectInput {
  /** Send the same key when you retry. The engine then returns the first result. */
  idempotencyKey?: string;
  /** Default: `"web"`. */
  source?: string;
}

export interface RecordChoicesInput extends OperationInput {
  /** `true` grants. `false` refuses, or withdraws when consent was granted before. */
  choices: Readonly<Record<string, boolean>>;
  /** The notice that was shown with the request. */
  notice: NoticeRef;
}

export interface GrantInput extends OperationInput {
  purposes: readonly string[];
  notice: NoticeRef;
}

export interface WithdrawInput extends OperationInput {
  purposes: readonly string[] | "all";
}

/** An event together with the subject it belongs to. */
export type ScopedConsentEvent = ConsentEvent & SubjectScope;

/** Tells one system to stop processing. It can run more than once, so it must be idempotent. */
export interface WithdrawalHandler {
  name: string;
  /** Default: every purpose. */
  purposes?: readonly string[];
  handle(event: ScopedConsentEvent, signal: AbortSignal): void | Promise<void>;
}

export interface PropagationResult {
  handler: string;
  purposeId: string;
  ok: boolean;
  error?: unknown;
}

export interface OperationResult {
  consent: ConsentState;
  /** Events this operation recorded. For a replay, the events the first call recorded. */
  events: readonly ConsentEvent[];
  /** `true` when the idempotency key was already used for the same request. */
  replayed: boolean;
  propagation: readonly PropagationResult[];
}

export interface ConsentEngineOptions extends PrivacyConfig {
  store: ConsentStore;
  /** Older notice versions that open pages may still send. */
  previousNotices?: readonly Pick<NoticeRef, "id" | "version">[];
  withdrawalHandlers?: readonly WithdrawalHandler[];
  /** Default: 10000. */
  withdrawalTimeoutMs?: number;
  /** Runs after each event is stored. Not called for replays. */
  onEvent?: (event: ScopedConsentEvent) => void | Promise<void>;
  /** Receives errors from `onEvent` and from withdrawal handlers. */
  onError?: (error: unknown) => void;
  clock?: Clock;
  ids?: IdGenerator;
}

type Draft = Pick<ConsentEvent, "type" | "purposeId" | "notice">;

export class ConsentEngine {
  readonly config: PrivacyConfig;
  readonly #options: ConsentEngineOptions;
  readonly #consentPurposes: ReadonlySet<string>;
  readonly #otherPurposes: ReadonlySet<string>;
  readonly #clock: Clock;
  readonly #ids: IdGenerator;

  constructor(options: ConsentEngineOptions) {
    assertPrivacyConfig(options);
    this.#options = options;
    this.config = { purposes: options.purposes, notice: options.notice };
    const idsWhere = (consent: boolean) =>
      new Set(options.purposes.filter((p) => (p.basis === "consent") === consent).map((p) => p.id));
    this.#consentPurposes = idsWhere(true);
    this.#otherPurposes = idsWhere(false);
    this.#clock = options.clock ?? systemClock;
    this.#ids = options.ids ?? randomIds;
  }

  /** Records a full or partial set of choices as one atomic operation. */
  recordChoices(input: RecordChoicesInput): Promise<OperationResult> {
    return this.#run(input, () => {
      const notice = this.#checkNotice(input.notice);
      const choices = Object.entries(input.choices);
      if (choices.length === 0) throw new DpdpError("INVALID_INPUT", "choices must not be empty");
      for (const [purposeId, granted] of choices) {
        this.#checkPurpose(purposeId);
        if (typeof granted !== "boolean") {
          throw new DpdpError("INVALID_INPUT", `choices.${purposeId} must be true or false`);
        }
      }
      choices.sort(([a], [b]) => (a < b ? -1 : 1));
      return {
        fingerprint: JSON.stringify(["choices", choices, notice]),
        plan: (state) =>
          choices.flatMap(([purposeId, granted]) => transition(state, purposeId, granted, notice)),
      };
    });
  }

  grant(input: GrantInput): Promise<OperationResult> {
    const { purposes, ...rest } = input;
    return this.recordChoices({
      ...rest,
      choices: Object.fromEntries(purposes.map((id) => [id, true])),
    });
  }

  /** Withdraws consent. Purposes that are not granted stay as they are. */
  withdraw(input: WithdrawInput): Promise<OperationResult> {
    return this.#run(input, () => {
      const requested = input.purposes === "all" ? "all" : [...new Set(input.purposes)].sort();
      if (requested !== "all") {
        if (requested.length === 0) {
          throw new DpdpError("INVALID_INPUT", "purposes must not be empty");
        }
        for (const purposeId of requested) this.#checkPurpose(purposeId);
      }
      return {
        fingerprint: JSON.stringify(["withdraw", requested]),
        plan: (state) =>
          (requested === "all" ? [...this.#consentPurposes] : requested)
            .filter((purposeId) => state.purposes[purposeId]?.status === "granted")
            .map((purposeId) => ({ type: "withdrawn", purposeId, notice: null })),
      };
    });
  }

  async getConsent(input: SubjectInput): Promise<ConsentState> {
    return this.#derive(await this.#options.store.read(toScope(input)));
  }

  /** `true` only while consent is granted. Purposes with another basis throw. */
  async hasConsent(input: SubjectInput, purposeId: string): Promise<boolean> {
    this.#checkPurpose(purposeId);
    return (await this.getConsent(input)).purposes[purposeId]?.status === "granted";
  }

  /** All events, oldest first, including purposes that are no longer configured. */
  async getHistory(input: SubjectInput): Promise<ConsentEvent[]> {
    return (await this.#options.store.read(toScope(input))).flatMap((commit) => commit.events);
  }

  async #run(
    input: OperationInput,
    prepare: () => { fingerprint: string; plan: (state: ConsentState) => Draft[] },
  ): Promise<OperationResult> {
    const scope = toScope(input);
    const idempotencyKey = input.idempotencyKey ?? this.#ids.next();
    const source = input.source ?? "web";
    assertId(idempotencyKey, "idempotencyKey");
    assertId(source, "source");
    const { fingerprint, plan } = prepare();

    for (let attempt = 1; ; attempt++) {
      const commits = await this.#options.store.read(scope);
      const previous = commits.find((commit) => commit.idempotencyKey === idempotencyKey);
      if (previous) {
        if (previous.fingerprint !== fingerprint) {
          throw new DpdpError(
            "IDEMPOTENCY_MISMATCH",
            "idempotencyKey was already used for a different request",
          );
        }
        const consent = this.#derive(commits);
        // Runs again because the first call may have stopped before its handlers finished.
        // Purposes granted again since then are skipped.
        const open = previous.events.filter(
          (event) => consent.purposes[event.purposeId]?.status === "withdrawn",
        );
        return {
          consent,
          events: previous.events,
          replayed: true,
          propagation: await this.#propagate(scope, open),
        };
      }

      const occurredAt = this.#clock.now().toISOString();
      const events = plan(this.#derive(commits)).map((draft): ConsentEvent => ({
        id: this.#ids.next(),
        ...draft,
        occurredAt,
        source,
      }));
      const commit: ConsentCommit = {
        ...scope,
        sequence: (commits.at(-1)?.sequence ?? 0) + 1,
        idempotencyKey,
        fingerprint,
        recordedAt: occurredAt,
        events,
      };
      try {
        await this.#options.store.append(commit);
      } catch (error) {
        if (isDpdpError(error, "STORE_CONFLICT") && attempt < MAX_ATTEMPTS) continue;
        throw error;
      }
      await Promise.all(events.map((event) => this.#notify({ ...event, ...scope })));
      return {
        consent: this.#derive([...commits, commit]),
        events,
        replayed: false,
        propagation: await this.#propagate(scope, events),
      };
    }
  }

  #derive(commits: readonly ConsentCommit[]): ConsentState {
    const latest = new Map<string, ConsentEvent>();
    for (const commit of commits) {
      for (const event of commit.events) latest.set(event.purposeId, event);
    }
    const state: ConsentState = {
      sequence: commits.at(-1)?.sequence ?? 0,
      purposes: {},
      needsDecision: [],
    };
    const current = this.config.notice;
    for (const purposeId of this.#consentPurposes) {
      const event = latest.get(purposeId);
      state.purposes[purposeId] = {
        status: event?.type ?? "not_asked",
        notice: event?.notice ?? null,
        updatedAt: event?.occurredAt ?? null,
      };
      const outdated = event?.type === "granted" && !sameVersion(event.notice, current);
      if (!event || outdated) state.needsDecision.push(purposeId);
    }
    return state;
  }

  #checkPurpose(purposeId: string): void {
    if (this.#consentPurposes.has(purposeId)) return;
    if (this.#otherPurposes.has(purposeId)) {
      throw new DpdpError(
        "PURPOSE_NOT_CONSENT_BASED",
        `purpose "${purposeId}" does not rely on consent, so consent cannot be recorded for it`,
      );
    }
    throw new DpdpError("UNKNOWN_PURPOSE", "purpose is not configured");
  }

  #checkNotice(notice: NoticeRef): NoticeRef {
    const known = [this.config.notice, ...(this.#options.previousNotices ?? [])];
    if (!known.some((entry) => sameVersion(entry, notice))) {
      throw new DpdpError("UNKNOWN_NOTICE", "notice id and version are not configured");
    }
    assertId(notice.language, "notice.language");
    const current = this.config.notice;
    if (
      sameVersion(current, notice) &&
      notice.language !== current.language &&
      !Object.hasOwn(current.translations ?? {}, notice.language)
    ) {
      throw new DpdpError("UNKNOWN_NOTICE", "notice is not available in that language");
    }
    return { id: notice.id, version: notice.version, language: notice.language };
  }

  async #notify(event: ScopedConsentEvent): Promise<void> {
    try {
      await this.#options.onEvent?.(event);
    } catch (error) {
      this.#options.onError?.(error);
    }
  }

  /** The withdrawal is stored before this runs, so a failing handler cannot undo it. */
  #propagate(scope: SubjectScope, events: readonly ConsentEvent[]): Promise<PropagationResult[]> {
    const timeout = this.#options.withdrawalTimeoutMs ?? 10_000;
    const jobs = events
      .filter((event) => event.type === "withdrawn")
      .flatMap((event) =>
        (this.#options.withdrawalHandlers ?? [])
          .filter((handler) => handler.purposes?.includes(event.purposeId) ?? true)
          .map(async (handler): Promise<PropagationResult> => {
            const result = { handler: handler.name, purposeId: event.purposeId };
            try {
              await withTimeout(timeout, (signal) =>
                handler.handle({ ...event, ...scope }, signal),
              );
              return { ...result, ok: true };
            } catch (error) {
              this.#options.onError?.(error);
              return { ...result, ok: false, error };
            }
          }),
      );
    return Promise.all(jobs);
  }
}

export function createConsentEngine(options: ConsentEngineOptions): ConsentEngine {
  return new ConsentEngine(options);
}

function transition(
  state: ConsentState,
  purposeId: string,
  granted: boolean,
  notice: NoticeRef,
): Draft[] {
  const current = state.purposes[purposeId];
  let type: ConsentEventType;
  if (granted) {
    if (current?.status === "granted" && sameVersion(current.notice, notice)) return [];
    type = "granted";
  } else {
    if (current?.status === "refused" || current?.status === "withdrawn") return [];
    type = current?.status === "granted" ? "withdrawn" : "refused";
  }
  return [{ type, purposeId, notice: type === "withdrawn" ? null : notice }];
}

function sameVersion(
  a: Pick<NoticeRef, "id" | "version"> | null,
  b: Pick<NoticeRef, "id" | "version">,
): boolean {
  return a?.id === b.id && a.version === b.version;
}

function toScope(input: SubjectInput): SubjectScope {
  const scope = { tenantId: input.tenantId ?? "default", subjectId: input.subjectId };
  assertId(scope.tenantId, "tenantId");
  assertId(scope.subjectId, "subjectId");
  return scope;
}

async function withTimeout(
  ms: number,
  run: (signal: AbortSignal) => void | Promise<void>,
): Promise<void> {
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    await Promise.race([
      run(controller.signal),
      new Promise<never>((_resolve, reject) => {
        timer = setTimeout(() => {
          const error = new Error(`withdrawal handler took longer than ${ms} ms`);
          controller.abort(error);
          reject(error);
        }, ms);
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}
