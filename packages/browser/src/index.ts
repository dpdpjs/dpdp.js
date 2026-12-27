import { DpdpError, type HistoryEntry } from "@dpdpjs/core";
import {
  ConsentClient,
  type ClientEvents,
  type ConsentSnapshot,
  type InitOptions,
} from "./client.js";

export { DpdpError, isDpdpError } from "@dpdpjs/core";
export type { BackendAdapter, HistoryEntry, Notice, Purpose } from "@dpdpjs/core";
export type { Messages, Theme, UIOptions } from "@dpdpjs/ui";
export { httpAdapter, type HttpAdapterOptions } from "./adapters.js";
export { ConsentClient } from "./client.js";
export type { ClientEvents, ConsentSnapshot, InitOptions } from "./client.js";

declare const __DPDP_VERSION__: string;
export const version: string = __DPDP_VERSION__;

let active: ConsentClient | undefined;

function client(): ConsentClient {
  if (!active) throw new DpdpError("NOT_INITIALIZED", "call DPDP.init() first");
  return active;
}

/** Starts the SDK. Resolves after the first load, also when the backend failed. */
export async function init(options: InitOptions): Promise<ConsentClient> {
  if (active) {
    throw new DpdpError("ALREADY_INITIALIZED", "call DPDP.destroy() before you call init() again");
  }
  const created = new ConsentClient();
  active = created;
  for (const attach of pending.splice(0)) attach(created);
  try {
    return await created.start(options);
  } catch (error) {
    created.destroy();
    destroyIfActive(created);
    throw error;
  }
}

const pending: ((target: ConsentClient) => void)[] = [];

/** Adds a listener. Works before `init()`, so no event is missed. */
export function on<K extends keyof ClientEvents>(
  event: K,
  listener: (payload: ClientEvents[K]) => void,
): () => void {
  if (active) return active.on(event, listener);
  let off: (() => void) | undefined;
  const attach = (target: ConsentClient) => {
    off = target.on(event, listener);
  };
  pending.push(attach);
  return () => {
    const index = pending.indexOf(attach);
    if (index >= 0) pending.splice(index, 1);
    off?.();
  };
}

export const getConsent = (): ConsentSnapshot => client().getConsent();
export const hasConsent = (purposeId: string): boolean => active?.hasConsent(purposeId) ?? false;
export const getHistory = (): Promise<HistoryEntry[]> => client().getHistory();
export const refresh = (): Promise<ConsentSnapshot> => client().refresh();
export const showPreferences = (): void => client().showPreferences();
export const showBanner = (): void => client().showBanner();
export const updateConsent = (
  choices: Readonly<Record<string, boolean>>,
  options?: { language?: string },
): Promise<ConsentSnapshot> => client().updateConsent(choices, options);
export const withdrawConsent = (options?: {
  purposes?: readonly string[];
}): Promise<ConsentSnapshot> => client().withdrawConsent(options);

/** Removes the interface and all listeners. Recorded consent stays on the server. */
export function destroy(): void {
  active?.destroy();
  active = undefined;
}

function destroyIfActive(target: ConsentClient): void {
  if (active === target) active = undefined;
}
