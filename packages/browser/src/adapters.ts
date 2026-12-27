import {
  assertPrivacyConfig,
  DpdpError,
  isRecord,
  type BackendAdapter,
  type ConfigResponse,
  type ConsentEventType,
  type ConsentResponse,
  type ConsentState,
  type HistoryEntry,
  type HistoryResponse,
  type NoticeRef,
  type PrivacyConfig,
} from "@dpdpjs/core";

export interface HttpAdapterOptions {
  /** Base URL of the consent API, for example `/api/privacy`. */
  apiUrl: string;
  /** Default: `"same-origin"`. Use `"include"` when the API is on another origin. */
  credentials?: RequestCredentials;
  /** Extra headers. Everything here is public: never put a secret in it. */
  headers?: Readonly<Record<string, string>>;
}

export function httpAdapter(options: HttpAdapterOptions): BackendAdapter {
  const base = options.apiUrl.replace(/\/+$/, "");

  async function call(path: string, signal: AbortSignal, body?: unknown): Promise<unknown> {
    let response: Response;
    let data: unknown;
    try {
      response = await fetch(base + path, {
        method: body === undefined ? "GET" : "POST",
        credentials: options.credentials ?? "same-origin",
        cache: "no-store",
        signal,
        headers: {
          accept: "application/json",
          ...(body === undefined ? {} : { "content-type": "application/json" }),
          ...options.headers,
        },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      data = await response.json().catch(() => undefined);
    } catch (cause) {
      throw new DpdpError("NETWORK", `the consent API at ${base} did not answer`, { cause });
    }
    if (!response.ok) {
      const error = isRecord(data) && isRecord(data.error) ? data.error : undefined;
      const detail = typeof error?.code === "string" ? ` (${error.code})` : "";
      throw new DpdpError("BACKEND", `the consent API returned ${response.status}${detail}`);
    }
    return data;
  }

  const consent = (data: unknown): ConsentState => {
    if (!isRecord(data) || !isConsentState(data.consent)) {
      throw new DpdpError("BACKEND", "the consent API returned an unexpected response");
    }
    return (data as unknown as ConsentResponse).consent;
  };

  return {
    authoritative: true,
    async getConfig(signal) {
      const data = await call("/config", signal);
      assertPrivacyConfig(data);
      return data satisfies ConfigResponse;
    },
    getConsent: async (signal) => consent(await call("/consent", signal)),
    submitChoices: async (request, signal) => consent(await call("/consent", signal, request)),
    withdraw: async (request, signal) => consent(await call("/consent/withdraw", signal, request)),
    async getHistory(signal) {
      const data = await call("/consent/history", signal);
      if (!isRecord(data) || !Array.isArray(data.history)) {
        throw new DpdpError("BACKEND", "the consent API returned an unexpected response");
      }
      return (data as unknown as HistoryResponse).history;
    },
  };
}

function isConsentState(value: unknown): value is ConsentState {
  return isRecord(value) && isRecord(value.purposes) && Array.isArray(value.needsDecision);
}

const STORAGE_KEY = "dpdp:development";

/**
 * Development only. Keeps choices in `sessionStorage` of one tab. Nothing reaches a server, so
 * nothing here proves consent.
 */
export function developmentAdapter(config: PrivacyConfig): BackendAdapter {
  const load = (): HistoryEntry[] => {
    try {
      const data: unknown = JSON.parse(sessionStorage.getItem(STORAGE_KEY) ?? "[]");
      return Array.isArray(data) ? (data as HistoryEntry[]) : [];
    } catch {
      return [];
    }
  };
  const purposeIds = config.purposes.filter((p) => p.basis === "consent").map((p) => p.id);
  const derive = (history: HistoryEntry[]): ConsentState => {
    const state: ConsentState = { sequence: history.length, purposes: {}, needsDecision: [] };
    for (const id of purposeIds) {
      const last = history.findLast((entry) => entry.purposeId === id);
      state.purposes[id] = {
        status: last?.type ?? "not_asked",
        notice: last?.notice ?? null,
        updatedAt: last?.occurredAt ?? null,
      };
      const outdated = last?.type === "granted" && last.notice?.version !== config.notice.version;
      if (!last || outdated) state.needsDecision.push(id);
    }
    return state;
  };
  const save = (changes: [string, boolean][], notice: NoticeRef | null): ConsentState => {
    const history = load();
    const before = derive(history);
    for (const [purposeId, granted] of changes) {
      const status = before.purposes[purposeId]?.status;
      let type: ConsentEventType = "granted";
      if (!granted) type = status === "granted" ? "withdrawn" : "refused";
      if (status === type || (!granted && status === "withdrawn")) continue;
      const occurredAt = new Date().toISOString();
      history.push({ type, purposeId, notice, occurredAt, source: "development" });
    }
    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(history));
    } catch {
      // Storage is blocked. The choice then lasts until the next page load.
    }
    return derive(history);
  };
  return {
    authoritative: false,
    getConfig: () => Promise.resolve(config),
    getConsent: () => Promise.resolve(derive(load())),
    submitChoices: ({ choices, notice }) => Promise.resolve(save(Object.entries(choices), notice)),
    withdraw: ({ purposes }) =>
      Promise.resolve(
        save(
          purposes
            .filter((id) => derive(load()).purposes[id]?.status === "granted")
            .map((id) => [id, false]),
          null,
        ),
      ),
    getHistory: () => Promise.resolve(load()),
  };
}
