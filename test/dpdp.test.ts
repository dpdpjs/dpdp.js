import { afterEach, describe, expect, it, vi } from "vitest";
import { createDpdp, memory, type ConsentCommit, type DpdpOptions } from "../src/server/index.js";
import { config, notice, secret } from "./fixtures.js";

const all = { tenantId: "default", subjectId: "u1" };

function setup(options: Partial<DpdpOptions> = {}) {
  const store = memory();
  return { store, dpdp: createDpdp({ ...config, secret, store, ...options }) };
}

afterEach(() => void vi.useRealTimers());

const MINUTE = 60_000;

describe("choices", () => {
  it("starts with no consent and asks for every purpose that needs it", async () => {
    const state = await setup().dpdp.getConsent("u1");
    expect(state.needsDecision).toEqual(["analytics", "marketing"]);
    expect(state.purposes.analytics?.status).toBe("not_asked");
    expect(state.purposes.orders).toBeUndefined();
  });

  it("records grants and refusals with server time, notice and source", async () => {
    vi.useFakeTimers({ now: Date.parse("2027-06-01T00:00:00Z") });
    const { dpdp } = setup();
    const choices = { marketing: false, analytics: true };
    const state = await dpdp.recordConsent("u1", choices, { source: "support-desk" });
    expect(state.needsDecision).toEqual([]);
    const at = "2027-06-01T00:00:00.000Z";
    const rest = { notice: { version: "2", language: "en" }, at, source: "support-desk" };
    expect(await dpdp.getHistory("u1")).toEqual([
      { type: "granted", purpose: "analytics", ...rest },
      { type: "refused", purpose: "marketing", ...rest },
    ]);
    expect(await dpdp.hasConsent("u1", "analytics")).toBe(true);
    expect(await dpdp.hasConsent("u1", "marketing")).toBe(false);
  });

  it("follows the status transitions and keeps the full history", async () => {
    const { dpdp } = setup();
    for (const analytics of [false, false, true, true, false, false, true]) {
      await dpdp.recordConsent("u1", { analytics });
    }
    expect((await dpdp.getHistory("u1")).map((event) => event.type)).toEqual([
      "refused",
      "granted",
      "withdrawn",
      "granted",
    ]);
  });

  it("asks again only for grants made under another notice version", async () => {
    const { dpdp, store } = setup();
    await dpdp.recordConsent("u1", { analytics: true, marketing: false });
    const next = createDpdp({ ...config, notice: { ...notice, version: "3" }, secret, store });
    expect((await next.getConsent("u1")).needsDecision).toEqual(["analytics"]);
    await next.recordConsent("u1", { analytics: true });
    expect((await next.getConsent("u1")).needsDecision).toEqual([]);
  });

  it.each([
    ["u1", { orders: true }, "PURPOSE_WITHOUT_CONSENT"],
    ["u1", { nope: true }, "UNKNOWN_PURPOSE"],
    ["u1", { constructor: true }, "UNKNOWN_PURPOSE"],
    ["u1", {}, "INVALID_INPUT"],
    ["u1", { analytics: "yes" as unknown as boolean }, "INVALID_INPUT"],
    ["person@example.com", { analytics: true }, "INVALID_INPUT"],
  ])("rejects %s %j and stores nothing", async (userId, choices, code) => {
    const { dpdp, store } = setup();
    await expect(dpdp.recordConsent(userId, choices)).rejects.toMatchObject({ code });
    expect(await store.read(all)).toEqual([]);
  });

  it("rejects a language the notice does not have", async () => {
    const { dpdp } = setup();
    await expect(
      dpdp.recordConsent("u1", { analytics: true }, { language: "ta" }),
    ).rejects.toMatchObject({ code: "UNKNOWN_NOTICE" });
  });

  it("separates tenants in one store", async () => {
    const { dpdp, store } = setup({ tenantId: "a" });
    const other = createDpdp({ ...config, secret, store, tenantId: "b" });
    await dpdp.recordConsent("u1", { analytics: true });
    expect(await dpdp.hasConsent("u1", "analytics")).toBe(true);
    expect(await other.hasConsent("u1", "analytics")).toBe(false);
  });

  it("deletes one person", async () => {
    const { dpdp } = setup();
    await dpdp.recordConsent("u1", { analytics: true });
    await dpdp.recordConsent("u2", { analytics: true });
    await dpdp.deleteUser("u1");
    expect(await dpdp.getHistory("u1")).toEqual([]);
    expect(await dpdp.hasConsent("u2", "analytics")).toBe(true);
  });
});

describe("retries and parallel requests", () => {
  const key = (idempotencyKey: string) => ({ idempotencyKey });

  it("records a repeated request once", async () => {
    const { dpdp } = setup();
    await dpdp.recordConsent("u1", { analytics: true }, key("k1"));
    await dpdp.recordConsent("u1", { analytics: true }, key("k1"));
    expect(await dpdp.getHistory("u1")).toHaveLength(1);
  });

  it("does not apply a late copy over a newer withdrawal", async () => {
    const { dpdp } = setup();
    await dpdp.recordConsent("u1", { analytics: true }, key("k1"));
    // Changes nothing, but its key must still be remembered.
    await dpdp.recordConsent("u1", { analytics: true }, key("k2"));
    await dpdp.withdraw("u1", ["analytics"]);
    await dpdp.recordConsent("u1", { analytics: true }, key("k2"));
    expect(await dpdp.hasConsent("u1", "analytics")).toBe(false);
  });

  it("rejects a key that is reused for another request", async () => {
    const { dpdp } = setup();
    await dpdp.recordConsent("u1", { analytics: true }, key("k1"));
    await expect(dpdp.recordConsent("u1", { marketing: true }, key("k1"))).rejects.toMatchObject({
      code: "IDEMPOTENCY_MISMATCH",
    });
  });

  it("keeps every one of 15 parallel choices", async () => {
    const { dpdp, store } = setup();
    await Promise.all(
      Array.from({ length: 15 }, (_, n) => dpdp.recordConsent("u1", { analytics: n % 2 === 0 })),
    );
    expect((await store.read(all)).map((commit) => commit.sequence)).toEqual(
      Array.from({ length: 15 }, (_, n) => n + 1),
    );
    expect(await dpdp.verifyHistory("u1")).toEqual({ valid: true });
  });

  it("passes other storage errors on without a retry", async () => {
    const append = vi.fn(() => Promise.reject(new Error("disk full")));
    const { dpdp } = setup({ store: { ...memory(), append } });
    await expect(dpdp.recordConsent("u1", { analytics: true })).rejects.toThrow("disk full");
    expect(append).toHaveBeenCalledTimes(1);
  });
});

describe("withdrawal", () => {
  const both = { analytics: true, marketing: true };

  it("withdraws one purpose or all of them", async () => {
    const { dpdp } = setup();
    await dpdp.recordConsent("u1", both);
    await dpdp.withdraw("u1", ["marketing"]);
    expect(await dpdp.hasConsent("u1", "analytics")).toBe(true);
    await dpdp.withdraw("u1", "all");
    expect((await dpdp.getHistory("u1")).at(-1)).toMatchObject({
      purpose: "analytics",
      type: "withdrawn",
      notice: null,
    });
  });

  it("does not turn an unanswered purpose into a withdrawal", async () => {
    const state = await setup().dpdp.withdraw("u1", ["marketing"]);
    expect(state.purposes.marketing?.status).toBe("not_asked");
  });

  it("calls onWithdraw, and keeps the withdrawal when it fails", async () => {
    const onError = vi.fn();
    const onWithdraw = vi.fn(() => Promise.reject(new Error("mail is down")));
    const { dpdp } = setup({ onError, onWithdraw });
    await dpdp.recordConsent("u1", both);
    await dpdp.withdraw("u1", ["marketing"]);
    expect(onWithdraw).toHaveBeenCalledWith(
      expect.objectContaining({ userId: "u1", purpose: "marketing" }),
      expect.any(AbortSignal),
    );
    expect(onError).toHaveBeenCalledWith(new Error("mail is down"));
    expect(await dpdp.hasConsent("u1", "marketing")).toBe(false);
  });

  it("runs onWithdraw after a crash, when the server starts again", async () => {
    vi.useFakeTimers();
    const store = memory();
    // The process ends while onWithdraw runs, so the call never finishes.
    const crashed = createDpdp({
      ...config,
      secret,
      store,
      onWithdraw: () => new Promise(() => undefined),
    });
    await crashed.recordConsent("u1", both);
    void crashed.withdraw("u1", ["marketing"]);
    await vi.advanceTimersByTimeAsync(1);
    crashed.close();
    expect((await store.read(all)).at(-1)?.pending).toBe(true);

    vi.setSystemTime(Date.now() + MINUTE);
    const onWithdraw = vi.fn();
    const { dpdp } = setup({ store, onWithdraw });
    await vi.advanceTimersByTimeAsync(1);
    expect(onWithdraw).toHaveBeenCalledTimes(1);
    expect(onWithdraw.mock.calls[0]?.[0]).toMatchObject({ userId: "u1", purpose: "marketing" });
    await vi.advanceTimersByTimeAsync(10 * MINUTE);
    expect(onWithdraw).toHaveBeenCalledTimes(1);
    expect(await dpdp.verifyHistory("u1")).toEqual({ valid: true });
    dpdp.close();
  });

  it("repeats a failed onWithdraw with longer waits until it succeeds", async () => {
    vi.useFakeTimers();
    let broken = true;
    const onWithdraw = vi.fn(() => {
      if (broken) throw new Error("mail is down");
    });
    const { dpdp, store } = setup({ onWithdraw, onError: () => undefined });
    await dpdp.recordConsent("u1", both);
    await dpdp.withdraw("u1", ["marketing"]);
    await vi.advanceTimersByTimeAsync(60 * MINUTE);
    const tries = onWithdraw.mock.calls.length;
    expect(tries).toBeGreaterThan(4);
    expect(tries).toBeLessThan(10);
    broken = false;
    await vi.advanceTimersByTimeAsync(61 * MINUTE);
    expect(onWithdraw).toHaveBeenCalledTimes(tries + 1);
    expect(await store.readPending("default")).toEqual([]);
    dpdp.close();
  });

  it("skips the repeat when the person agreed again", async () => {
    vi.useFakeTimers();
    const onWithdraw = vi.fn(() => Promise.reject(new Error("mail is down")));
    const { dpdp, store } = setup({ onWithdraw, onError: () => undefined });
    await dpdp.recordConsent("u1", both);
    await dpdp.withdraw("u1", ["marketing"]);
    await dpdp.recordConsent("u1", both);
    await vi.advanceTimersByTimeAsync(5 * MINUTE);
    expect(onWithdraw).toHaveBeenCalledTimes(1);
    expect(await store.readPending("default")).toEqual([]);
    dpdp.close();
  });

  it("reports a storage error during a repeat and tries again later", async () => {
    vi.useFakeTimers();
    const onError = vi.fn();
    const store = memory();
    const readPending = vi
      .fn((tenantId: string) => store.readPending(tenantId))
      .mockRejectedValueOnce(new Error("no database"));
    const { dpdp } = setup({ store: { ...store, readPending }, onError, onWithdraw: vi.fn() });
    await vi.advanceTimersByTimeAsync(MINUTE + 1);
    expect(onError).toHaveBeenCalledTimes(1);
    expect(readPending).toHaveBeenCalledTimes(2);
    dpdp.close();
  });

  it("stops waiting for onWithdraw after 10 seconds", async () => {
    vi.useFakeTimers();
    const onError = vi.fn();
    let aborted = false;
    const { dpdp } = setup({
      onError,
      onWithdraw: (_withdrawal, signal) =>
        new Promise(() => signal.addEventListener("abort", () => (aborted = true))),
    });
    await dpdp.recordConsent("u1", both);
    const done = dpdp.withdraw("u1", ["marketing"]);
    await vi.advanceTimersByTimeAsync(10_000);
    await done;
    expect(aborted).toBe(true);
    expect(onError).toHaveBeenCalledTimes(1);
  });
});

describe("verifyHistory", () => {
  const change: Record<string, (commits: ConsentCommit[]) => void> = {
    "a changed event": (commits) => {
      const [, second] = commits;
      if (second) commits[1] = { ...second, events: [] };
    },
    "a removed record": (commits) => void commits.splice(1, 1),
    "swapped records": (commits) => void commits.splice(1, 2, ...commits.slice(1, 3).reverse()),
  };
  it.each(Object.keys(change))("finds %s", async (name) => {
    const { dpdp, store } = setup();
    for (const analytics of [true, false, true]) await dpdp.recordConsent("u1", { analytics });
    expect(await dpdp.verifyHistory("u1")).toEqual({ valid: true });
    const commits = [...(await store.read(all))];
    change[name]?.(commits);
    const read = () => Promise.resolve(commits);
    const changed = createDpdp({ ...config, secret, store: { ...store, read } });
    expect(await changed.verifyHistory("u1")).toEqual({ valid: false, brokenAt: 2 });
  });
});

describe("options", () => {
  it.each([
    [{ secret: "short" }, "32 characters"],
    [{ secret: undefined as unknown as string }, "32 characters"],
    [{ basePath: "api/" }, "basePath"],
    [{ allowedOrigins: ["*"] }, "exact origins"],
    [{ rateLimit: 0 }, "rateLimit"],
    [{ rateLimit: 1.5 }, "rateLimit"],
  ])("rejects %j", (options, message) => {
    expect(() => setup(options)).toThrow(message);
  });
});
