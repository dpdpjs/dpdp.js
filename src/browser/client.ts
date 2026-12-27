import { defaultLanguage, type PrivacyConfig, type Purpose } from "../shared/config.js";
import type { ConsentEvent, ConsentState, PurposeConsent } from "../shared/consent.js";
import { DpdpError } from "../shared/errors.js";
import { newId } from "../shared/runtime.js";
import { developmentBackend, httpBackend, type Backend } from "./adapters.js";
import { activateScripts } from "./scripts.js";
import { createConsentUI, type ConsentUI, type UIOptions } from "./ui.js";

export interface InitOptions {
  /** Base URL of the consent API, for example `/api/privacy`. */
  apiUrl?: string;
  /** IDs of the purposes to show on this page, in this order. Default: all of them. */
  purposes?: readonly string[];
  /** `"development"` keeps choices in this tab and never calls a server. */
  mode?: "production" | "development";
  /** Interface options, or `false` to build your own interface. */
  ui?: false | (UIOptions & { /** Default: `true`. */ autoShow?: boolean });
  /** Default: 10000. */
  timeoutMs?: number;
}

export interface ConsentSnapshot {
  /** `error` means the last load failed. No purpose then counts as granted. */
  status: "loading" | "ready" | "error";
  /** `true` when a server confirmed this state. */
  authoritative: boolean;
  purposes: Record<string, PurposeConsent>;
  needsDecision: string[];
  /** Purposes whose withdrawal the backend has not confirmed yet. */
  pending: string[];
}

export interface ClientEvents {
  /** The first load finished, with or without an error. */
  ready: ConsentSnapshot;
  change: ConsentSnapshot;
  error: DpdpError;
}

type Listeners = { [K in keyof ClientEvents]: Set<(payload: ClientEvents[K]) => void> };

const OPEN_SELECTOR = "[data-dpdp-open]";

export class ConsentClient {
  #backend: Backend | undefined;
  #config: PrivacyConfig | undefined;
  #state: ConsentState | null = null;
  #status: ConsentSnapshot["status"] = "loading";
  #ui: ConsentUI | undefined;
  #channel: BroadcastChannel | undefined;
  #timeoutMs = 10_000;
  #autoShow = true;
  /** Purposes whose withdrawal is not confirmed yet. They stop counting as granted at once. */
  readonly #withdrawing = new Set<string>();
  #lastAttempt: { payload: string; key: string } | undefined;
  #queue: Promise<unknown> = Promise.resolve();
  readonly #abort = new AbortController();
  readonly #listeners: Listeners = { ready: new Set(), change: new Set(), error: new Set() };

  /**
   * Rejects for a wrong configuration. A backend failure does not reject: it emits `error` and
   * leaves every purpose without consent.
   */
  async start(options: InitOptions): Promise<this> {
    this.#timeoutMs = options.timeoutMs ?? this.#timeoutMs;
    const uiOptions = options.ui ?? {};
    this.#autoShow = uiOptions !== false && uiOptions.autoShow !== false;
    const backend = chooseBackend(options);
    this.#backend = backend;
    try {
      const config = await this.#timed((signal) => backend.getConfig(signal));
      this.#config = selectPurposes(config, options.purposes);
    } catch (error) {
      if (this.#abort.signal.aborted) return this;
      this.#status = "error";
      this.#emitError(error);
      this.#emit("ready", this.getConsent());
      return this;
    }
    if (typeof document !== "undefined") {
      await documentReady(this.#abort.signal);
      if (this.#abort.signal.aborted) return this;
      if (uiOptions !== false) {
        this.#ui = createConsentUI({
          ...uiOptions,
          ...this.#config,
          getState: () => this.#state,
          onSubmit: (choices, language) => this.updateConsent(choices, { language }),
        });
      }
      document.addEventListener("click", this.#onDocumentClick, { signal: this.#abort.signal });
    }
    if (backend.authoritative && typeof BroadcastChannel !== "undefined") {
      this.#channel = new BroadcastChannel("dpdp:consent");
      this.#channel.onmessage = () => void this.refresh();
    }
    await this.refresh();
    if (!this.#abort.signal.aborted) this.#emit("ready", this.getConsent());
    return this;
  }

  /** Current state. This is a copy for page logic. The proof of consent is on the server. */
  getConsent(): ConsentSnapshot {
    const purposes = structuredClone(this.#state?.purposes ?? {});
    for (const [id, consent] of Object.entries(purposes)) {
      if (!this.hasConsent(id) && consent.status === "granted") consent.status = "withdrawn";
    }
    return {
      status: this.#status,
      authoritative: this.#status === "ready" && this.#backend?.authoritative === true,
      purposes,
      needsDecision: [...(this.#state?.needsDecision ?? [])],
      pending: [...this.#withdrawing],
    };
  }

  /** `false` until the backend confirms consent, and again as soon as a withdrawal starts. */
  hasConsent(purposeId: string): boolean {
    return (
      this.#status === "ready" &&
      !this.#withdrawing.has(purposeId) &&
      this.#state?.purposes[purposeId]?.status === "granted"
    );
  }

  getPurposes(): readonly Purpose[] {
    return this.#requireConfig().purposes;
  }

  /** Loads the state again. Failures emit `error`. */
  async refresh(): Promise<ConsentSnapshot> {
    const backend = this.#requireBackend();
    await this.#enqueue(async () => {
      try {
        this.#accept(await this.#timed((signal) => backend.getConsent(signal)));
      } catch (error) {
        if (this.#abort.signal.aborted) return;
        // An earlier confirmed state stays in use, so a short outage does not undo a choice.
        if (this.#state === null) this.#status = "error";
        this.#emitError(error);
      }
    });
    return this.getConsent();
  }

  /**
   * Saves choices from your own interface. Call it only from a clear action by the person, after
   * you showed them the notice.
   */
  updateConsent(
    choices: Readonly<Record<string, boolean>>,
    options: { language?: string } = {},
  ): Promise<ConsentSnapshot> {
    const backend = this.#requireBackend();
    const { notice } = this.#requireConfig();
    const seen = {
      version: notice.version,
      language: options.language ?? defaultLanguage(notice),
    };
    const refused = Object.keys(choices).filter((id) => choices[id] === false);
    return this.#save(refused, ["choices", choices, seen], (key, signal) =>
      backend.submit(choices, seen, key, signal),
    );
  }

  /** Withdraws the listed purposes, or every granted purpose. */
  withdrawConsent(options: { purposes?: readonly string[] } = {}): Promise<ConsentSnapshot> {
    const backend = this.#requireBackend();
    const purposes = [
      ...(options.purposes ??
        Object.entries(this.#state?.purposes ?? {})
          .filter(([, consent]) => consent.status === "granted")
          .map(([id]) => id)),
    ];
    if (purposes.length === 0) return Promise.resolve(this.getConsent());
    return this.#save(purposes, ["withdraw", purposes], (key, signal) =>
      backend.withdraw(purposes, key, signal),
    );
  }

  getHistory(): Promise<ConsentEvent[]> {
    const backend = this.#requireBackend();
    return this.#timed((signal) => backend.getHistory(signal));
  }

  showPreferences(): void {
    this.#requireUI().showPreferences();
  }

  showBanner(): void {
    this.#requireUI().showBanner();
  }

  /** Returns a function that removes the listener. */
  on<K extends keyof ClientEvents>(
    event: K,
    listener: (payload: ClientEvents[K]) => void,
  ): () => void {
    this.#listeners[event].add(listener);
    return () => void this.#listeners[event].delete(listener);
  }

  /** Removes the interface and all listeners. Recorded consent stays on the server. */
  destroy(): void {
    this.#abort.abort();
    this.#channel?.close();
    this.#ui?.destroy();
    this.#ui = undefined;
    for (const set of Object.values(this.#listeners)) set.clear();
  }

  #save(
    stopping: readonly string[],
    payload: unknown,
    send: (idempotencyKey: string, signal: AbortSignal) => Promise<ConsentState>,
  ): Promise<ConsentSnapshot> {
    const before = stopping.filter((id) => this.hasConsent(id));
    for (const id of before) this.#withdrawing.add(id);
    if (before.length > 0) this.#emit("change", this.getConsent());

    const text = JSON.stringify(payload);
    return this.#enqueue(async () => {
      // A retry of a failed request reuses its key, so the server records it once.
      if (this.#lastAttempt?.payload !== text) {
        this.#lastAttempt = { payload: text, key: newId() };
      }
      const { key } = this.#lastAttempt;
      let state: ConsentState;
      try {
        state = await this.#timed((signal) => send(key, signal));
      } catch (error) {
        this.#emitError(error);
        throw error;
      }
      this.#lastAttempt = undefined;
      this.#withdrawing.clear();
      this.#accept(state);
      this.#channel?.postMessage("changed");
      return this.getConsent();
    });
  }

  #accept(state: ConsentState): void {
    if (this.#abort.signal.aborted) return;
    const offered = new Set(this.#config?.purposes.map((purpose) => purpose.id));
    const next = { ...state, needsDecision: state.needsDecision.filter((id) => offered.has(id)) };
    const changed =
      this.#status !== "ready" || JSON.stringify(this.#state) !== JSON.stringify(next);
    this.#state = next;
    this.#status = "ready";
    if (typeof document !== "undefined") activateScripts((id) => this.hasConsent(id));
    if (next.needsDecision.length > 0) {
      if (this.#autoShow) this.#ui?.showBanner();
    } else {
      this.#ui?.hideBanner();
    }
    if (changed) this.#emit("change", this.getConsent());
  }

  /** Runs requests one after another, so a late answer cannot replace a newer one. */
  #enqueue<T>(task: () => Promise<T>): Promise<T> {
    const result = this.#queue.then(task);
    this.#queue = result.catch(() => undefined);
    return result;
  }

  async #timed<T>(run: (signal: AbortSignal) => Promise<T>): Promise<T> {
    const controller = new AbortController();
    const stop = () => controller.abort();
    const timer = setTimeout(stop, this.#timeoutMs);
    this.#abort.signal.addEventListener("abort", stop);
    try {
      return await run(controller.signal);
    } finally {
      clearTimeout(timer);
      this.#abort.signal.removeEventListener("abort", stop);
    }
  }

  #emit<K extends keyof ClientEvents>(event: K, payload: ClientEvents[K]): void {
    for (const listener of this.#listeners[event]) {
      try {
        listener(payload);
      } catch (error) {
        // One broken listener must not stop the others or the save itself.
        console.error("[DPDP] a listener threw an error", error);
      }
    }
  }

  #emitError(cause: unknown): void {
    if (this.#abort.signal.aborted) return;
    const error =
      cause instanceof DpdpError
        ? cause
        : new DpdpError("BACKEND", "the consent backend failed", { cause });
    // Without a listener the failure would be invisible. The message holds no personal data.
    if (this.#listeners.error.size === 0) console.warn(`[DPDP] ${error.code}: ${error.message}`);
    this.#emit("error", error);
  }

  readonly #onDocumentClick = (event: Event): void => {
    const target = event.target;
    if (this.#ui && target instanceof Element && target.closest(OPEN_SELECTOR)) {
      event.preventDefault();
      this.#ui.showPreferences();
    }
  };

  #requireBackend(): Backend {
    return this.#backend ?? notReady();
  }

  #requireConfig(): PrivacyConfig {
    return this.#config ?? notReady();
  }

  #requireUI(): ConsentUI {
    return this.#ui ?? notReady();
  }
}

function notReady(): never {
  throw new DpdpError(
    "NOT_INITIALIZED",
    "not available: wait for init(), check that the backend answered, and that `ui` is not false",
  );
}

function chooseBackend(options: InitOptions): Backend {
  if (options.mode === "development") {
    console.warn(
      "[DPDP] Development mode: choices stay in this tab and are not evidence of consent. Do not use it on a live site.",
    );
    return developmentBackend(options.purposes);
  }
  if (typeof options.apiUrl !== "string" || options.apiUrl === "") {
    throw new DpdpError("INVALID_CONFIG", 'set `apiUrl` or `mode: "development"` in DPDP.init()');
  }
  return httpBackend(options.apiUrl);
}

function selectPurposes(config: PrivacyConfig, ids: readonly string[] = []): PrivacyConfig {
  if (ids.length === 0) return config;
  const purposes = ids.map((id) => {
    const purpose = config.purposes.find((entry) => entry.id === id);
    if (!purpose) {
      throw new DpdpError("INVALID_CONFIG", `the server does not offer a purpose "${id}"`);
    }
    return purpose;
  });
  return { ...config, purposes };
}

function documentReady(signal: AbortSignal): Promise<void> {
  if (document.readyState !== "loading") return Promise.resolve();
  return new Promise((resolve) => {
    const done = () => resolve();
    document.addEventListener("DOMContentLoaded", done, { once: true });
    signal.addEventListener("abort", done, { once: true });
  });
}
