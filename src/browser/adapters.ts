import {
  assertPrivacyConfig,
  defaultLanguage,
  needsConsent,
  type NoticeRef,
  type PrivacyConfig,
} from "../shared/config.js";
import type { ConsentEvent, ConsentState } from "../shared/consent.js";
import { DpdpError } from "../shared/errors.js";
import { isRecord } from "../shared/validate.js";

export interface Backend {
  /** `false` in development mode, where no server confirms anything. */
  readonly authoritative: boolean;
  getConfig(signal: AbortSignal): Promise<PrivacyConfig>;
  getConsent(signal: AbortSignal): Promise<ConsentState>;
  submit(
    choices: Readonly<Record<string, boolean>>,
    notice: NoticeRef,
    idempotencyKey: string,
    signal: AbortSignal,
  ): Promise<ConsentState>;
  withdraw(
    purposes: readonly string[],
    idempotencyKey: string,
    signal: AbortSignal,
  ): Promise<ConsentState>;
  getHistory(signal: AbortSignal): Promise<ConsentEvent[]>;
}

export function httpBackend(apiUrl: string): Backend {
  const base = apiUrl.replace(/\/+$/, "");

  async function call(path: string, signal: AbortSignal, body?: unknown): Promise<unknown> {
    let response: Response;
    let data: unknown;
    try {
      response = await fetch(base + path, {
        method: body === undefined ? "GET" : "POST",
        // Sends the visitor cookie. The server decides which origins may do this.
        credentials: "include",
        cache: "no-store",
        signal,
        ...(body === undefined
          ? {}
          : { headers: { "content-type": "application/json" }, body: JSON.stringify(body) }),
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
    if (!isRecord(data) || !isRecord(data.purposes) || !Array.isArray(data.needsDecision)) {
      throw unexpected();
    }
    return data as unknown as ConsentState;
  };

  return {
    authoritative: true,
    async getConfig(signal) {
      const data = await call("/config", signal);
      assertPrivacyConfig(data);
      return data;
    },
    getConsent: async (signal) => consent(await call("/consent", signal)),
    submit: async (choices, notice, idempotencyKey, signal) =>
      consent(await call("/consent", signal, { choices, notice, idempotencyKey })),
    withdraw: async (purposes, idempotencyKey, signal) =>
      consent(await call("/consent/withdraw", signal, { purposes, idempotencyKey })),
    async getHistory(signal) {
      const data = await call("/consent/history", signal);
      if (!Array.isArray(data)) throw unexpected();
      return data as ConsentEvent[];
    },
  };
}

const unexpected = () =>
  new DpdpError("BACKEND", "the consent API returned an unexpected response");

const STORAGE_KEY = "dpdp:development";

/**
 * Shows the interface before a server exists. Keeps choices in `sessionStorage` of one tab, so
 * nothing here proves consent.
 */
export function developmentBackend(ids: readonly string[] = ["analytics", "marketing"]): Backend {
  const config: PrivacyConfig = {
    purposes: ids.map((id) => ({
      id,
      name: id,
      description: "Placeholder. Describe the purpose and what it enables.",
      dataItems: ["Placeholder data item"],
    })),
    notice: {
      version: "0",
      title: "Development notice",
      summary: "Placeholder text. Your server sends the real notice.",
      rightsUrl: "#rights",
      complaintUrl: "#complaint",
      contact: "Placeholder contact",
    },
  };
  let history: ConsentEvent[] = [];
  try {
    const saved: unknown = JSON.parse(sessionStorage.getItem(STORAGE_KEY) ?? "[]");
    if (Array.isArray(saved)) history = saved as ConsentEvent[];
  } catch {
    // Storage is blocked or broken. Choices then last until the next page load.
  }
  const derive = (): ConsentState => {
    const state: ConsentState = { purposes: {}, needsDecision: [] };
    for (const { id } of config.purposes.filter(needsConsent)) {
      const last = history.findLast((event) => event.purpose === id);
      state.purposes[id] = {
        status: last?.type ?? "not_asked",
        notice: last?.notice ?? null,
        updatedAt: last?.at ?? null,
      };
      if (!last) state.needsDecision.push(id);
    }
    return state;
  };
  const save = (choices: Readonly<Record<string, boolean>>): Promise<ConsentState> => {
    const before = derive().purposes;
    const notice = { version: config.notice.version, language: defaultLanguage(config.notice) };
    for (const [purpose, granted] of Object.entries(choices)) {
      const wasGranted = before[purpose]?.status === "granted";
      if (granted ? wasGranted : !wasGranted && before[purpose]?.status !== "not_asked") continue;
      history.push({
        type: granted ? "granted" : wasGranted ? "withdrawn" : "refused",
        purpose,
        notice: wasGranted ? null : notice,
        at: new Date().toISOString(),
        source: "development",
      });
    }
    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(history));
    } catch {
      // See above.
    }
    return Promise.resolve(derive());
  };
  return {
    authoritative: false,
    getConfig: () => Promise.resolve(config),
    getConsent: () => Promise.resolve(derive()),
    submit: save,
    withdraw: (purposes) =>
      save(
        Object.fromEntries(
          purposes
            .filter((id) => derive().purposes[id]?.status === "granted")
            .map((id) => [id, false]),
        ),
      ),
    getHistory: () => Promise.resolve(structuredClone(history)),
  };
}
