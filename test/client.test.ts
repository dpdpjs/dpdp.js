import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { destroy, getConsent, hasConsent, init, on } from "../src/browser/index.js";
import { createDpdp, memory } from "../src/server/index.js";
import { DpdpError } from "../src/shared/errors.js";
import { config, secret } from "./fixtures.js";

// These tests run without a DOM. The interface is covered by the Playwright tests in /e2e.

/** Sends the SDK's fetch calls to a real handler and keeps cookies like a browser. */
function connect() {
  const dpdp = createDpdp({ ...config, secret, store: memory() });
  let cookie = "";
  const control = { failing: false, keys: [] as string[], loseAnswer: false };
  vi.stubGlobal("fetch", async (url: string, request: RequestInit) => {
    if (control.failing) throw new TypeError("offline");
    const headers = new Headers(request.headers);
    headers.set("origin", "https://shop.example");
    if (cookie) headers.set("cookie", cookie);
    const response = await dpdp.fetch(
      new Request(`https://shop.example${url}`, {
        method: request.method,
        headers,
        body: request.body,
      }),
    );
    cookie = response.headers.getSetCookie()[0]?.split(";")[0] ?? cookie;
    if (request.method === "POST") {
      const { idempotencyKey } = JSON.parse(request.body as string) as { idempotencyKey: string };
      control.keys.push(idempotencyKey);
      if (control.loseAnswer) throw new TypeError("connection lost");
    }
    return response;
  });
  return control;
}

beforeEach(() => void vi.spyOn(console, "warn").mockImplementation(() => undefined));
afterEach(() => {
  destroy();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const api = { apiUrl: "/api/privacy/" };

describe("init", () => {
  it("loads the config and the state from the backend", async () => {
    connect();
    await init(api);
    expect(getConsent()).toMatchObject({
      status: "ready",
      authoritative: true,
      needsDecision: ["analytics", "marketing"],
    });
  });

  it("selects purposes by ID and rejects unknown ones through an error event", async () => {
    connect();
    const errors: DpdpError[] = [];
    on("error", (error) => errors.push(error));
    const client = await init({ ...api, purposes: ["marketing"] });
    expect(client.getPurposes().map((purpose) => purpose.id)).toEqual(["marketing"]);
    expect(client.getConsent().needsDecision).toEqual(["marketing"]);
    destroy();
    on("error", (error) => errors.push(error));
    await init({ ...api, purposes: ["nope"] });
    expect(errors.map((error) => error.code)).toEqual(["INVALID_CONFIG"]);
  });

  it("rejects a missing API address and a second call", async () => {
    connect();
    await expect(init({})).rejects.toMatchObject({ code: "INVALID_CONFIG" });
    await init(api);
    await expect(init(api)).rejects.toMatchObject({ code: "ALREADY_INITIALIZED" });
  });

  it("reports a failed backend without rejecting and grants nothing", async () => {
    const control = connect();
    control.failing = true;
    const error = vi.fn();
    const ready = vi.fn();
    on("error", error);
    on("ready", ready);
    await init(api);
    expect(error.mock.calls[0]?.[0]).toMatchObject({ code: "NETWORK" });
    expect(ready).toHaveBeenCalledTimes(1);
    expect(hasConsent("analytics")).toBe(false);
    expect(getConsent()).toMatchObject({ status: "error", authoritative: false });
  });

  it("returns no consent before init", () => {
    expect(hasConsent("analytics")).toBe(false);
    expect(() => getConsent()).toThrow("init()");
  });
});

describe("saving", () => {
  it("grants and withdraws on the server", async () => {
    connect();
    const client = await init(api);
    await client.updateConsent({ analytics: true, marketing: true });
    expect(hasConsent("marketing")).toBe(true);
    await client.withdrawConsent({ purposes: ["marketing"] });
    expect(hasConsent("marketing")).toBe(false);
    await client.withdrawConsent();
    expect(hasConsent("analytics")).toBe(false);
    const history = await client.getHistory();
    expect(history.map((entry) => `${entry.purpose} ${entry.type}`)).toEqual([
      "analytics granted",
      "marketing granted",
      "marketing withdrawn",
      "analytics withdrawn",
    ]);
  });

  it("stops counting consent at once when a withdrawal starts, even if saving fails", async () => {
    const control = connect();
    const client = await init(api);
    await client.updateConsent({ analytics: true });
    control.failing = true;
    const saving = client.withdrawConsent({ purposes: ["analytics"] });
    expect(client.hasConsent("analytics")).toBe(false);
    await expect(saving).rejects.toMatchObject({ code: "NETWORK" });
    expect(client.getConsent().purposes.analytics?.status).toBe("withdrawn");
    expect(client.getConsent().pending).toEqual(["analytics"]);
    control.failing = false;
    await client.refresh();
    expect(client.hasConsent("analytics")).toBe(false);
    await client.withdrawConsent({ purposes: ["analytics"] });
    expect(client.getConsent().pending).toEqual([]);
    expect((await client.getHistory()).at(-1)?.type).toBe("withdrawn");
  });

  it("does not show a grant that was not saved", async () => {
    const control = connect();
    const client = await init(api);
    control.failing = true;
    await expect(client.updateConsent({ analytics: true })).rejects.toBeInstanceOf(DpdpError);
    expect(client.hasConsent("analytics")).toBe(false);
  });

  it("reuses the idempotency key when an answer was lost, and changes it after success", async () => {
    const control = connect();
    const client = await init(api);
    control.loseAnswer = true;
    await expect(client.updateConsent({ analytics: true })).rejects.toThrow();
    control.loseAnswer = false;
    await client.updateConsent({ analytics: true });
    await client.updateConsent({ marketing: true });
    expect(control.keys[0]).toBe(control.keys[1]);
    expect(control.keys[2]).not.toBe(control.keys[1]);
    expect(await client.getHistory()).toHaveLength(2);
  });

  it("applies concurrent calls in order", async () => {
    connect();
    const client = await init(api);
    await Promise.all([
      client.updateConsent({ analytics: true }),
      client.updateConsent({ analytics: false }),
      client.updateConsent({ analytics: true }),
    ]);
    expect(client.hasConsent("analytics")).toBe(true);
    expect(await client.getHistory()).toHaveLength(3);
  });

  it("stops a request that takes too long", async () => {
    vi.stubGlobal("fetch", (url: string, { signal }: RequestInit) =>
      url.endsWith("/config")
        ? Promise.resolve(Response.json(config))
        : new Promise((_resolve, reject) =>
            signal?.addEventListener("abort", () => reject(new Error("aborted"))),
          ),
    );
    await init({ ...api, timeoutMs: 20 });
    expect(getConsent().status).toBe("error");
  });

  it("keeps working when a listener throws", async () => {
    connect();
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const client = await init(api);
    client.on("change", () => {
      throw new Error("broken listener");
    });
    await client.updateConsent({ analytics: true });
    expect(client.hasConsent("analytics")).toBe(true);
  });
});

describe("responses", () => {
  it.each([
    ["HTML", () => new Response("<html>")],
    ["another shape", () => Response.json({})],
  ])("treats %s as an error", async (_name, respond) => {
    vi.stubGlobal("fetch", (url: string) =>
      Promise.resolve(url.endsWith("/config") ? Response.json(config) : respond()),
    );
    await init(api);
    expect(getConsent().status).toBe("error");
  });
});

describe("development mode", () => {
  it("works without a server and marks its state as not authoritative", async () => {
    const fetch = vi.fn();
    vi.stubGlobal("fetch", fetch);
    const data = new Map<string, string>();
    vi.stubGlobal("sessionStorage", {
      getItem: (key: string) => data.get(key) ?? null,
      setItem: (key: string, value: string) => data.set(key, value),
    });
    const client = await init({ mode: "development", purposes: ["analytics", "ads"] });
    await client.updateConsent({ analytics: true, ads: false });
    expect(client.hasConsent("analytics")).toBe(true);
    expect(client.getConsent()).toMatchObject({ authoritative: false, needsDecision: [] });
    await client.withdrawConsent();
    expect((await client.getHistory()).map((entry) => entry.type)).toEqual([
      "granted",
      "refused",
      "withdrawn",
    ]);
    expect(fetch).not.toHaveBeenCalled();
    expect(console.warn).toHaveBeenCalledWith(expect.stringContaining("Development mode"));
  });
});
