import {
  createConsentEngine,
  type ConsentEngineOptions,
  type ScopedConsentEvent,
} from "@dpdpjs/consent";
import { MemoryConsentStore } from "@dpdpjs/storage";
import { describe, expect, it, vi } from "vitest";
import { config, noticeRef } from "../../core/test/fixtures.js";

const subject = { subjectId: "s1" };
const oldNotice = { ...noticeRef, version: "1" };

function setup(options: Partial<ConsentEngineOptions> = {}) {
  let time = Date.parse("2027-06-01T00:00:00Z");
  const store = new MemoryConsentStore();
  const engine = createConsentEngine({
    ...config,
    store,
    clock: { now: () => new Date((time += 1000)) },
    previousNotices: [oldNotice],
    ...options,
  });
  return { engine, store };
}

describe("choices", () => {
  it("starts with no consent and asks for every consent purpose", async () => {
    const state = await setup().engine.getConsent(subject);
    expect(state.needsDecision).toEqual(["analytics", "marketing"]);
    expect(state.purposes.analytics?.status).toBe("not_asked");
    expect(state.purposes.orders).toBeUndefined();
  });

  it("records grants and refusals with server time and the notice", async () => {
    const { engine } = setup();
    const { consent, events } = await engine.recordChoices({
      ...subject,
      choices: { marketing: false, analytics: true },
      notice: noticeRef,
    });
    expect(events.map((event) => [event.purposeId, event.type])).toEqual([
      ["analytics", "granted"],
      ["marketing", "refused"],
    ]);
    expect(events[0]).toMatchObject({
      notice: noticeRef,
      occurredAt: "2027-06-01T00:00:01.000Z",
      source: "web",
    });
    expect(consent.needsDecision).toEqual([]);
    expect(await engine.hasConsent(subject, "analytics")).toBe(true);
    expect(await engine.hasConsent(subject, "marketing")).toBe(false);
  });

  it("follows the status transitions and keeps the full history", async () => {
    const { engine } = setup();
    const choose = (analytics: boolean) =>
      engine.recordChoices({ ...subject, choices: { analytics }, notice: noticeRef });
    for (const choice of [false, false, true, true, false, false, true]) await choose(choice);
    expect((await engine.getHistory(subject)).map((event) => event.type)).toEqual([
      "refused",
      "granted",
      "withdrawn",
      "granted",
    ]);
  });

  it("asks again only for grants made under another notice version", async () => {
    const { engine } = setup();
    await engine.recordChoices({
      ...subject,
      choices: { analytics: true, marketing: false },
      notice: oldNotice,
    });
    expect((await engine.getConsent(subject)).needsDecision).toEqual(["analytics"]);
    const { events } = await engine.grant({
      ...subject,
      purposes: ["analytics"],
      notice: noticeRef,
    });
    expect(events).toHaveLength(1);
    expect((await engine.getConsent(subject)).needsDecision).toEqual([]);
  });

  it.each([
    [{ choices: { orders: true } }, "PURPOSE_NOT_CONSENT_BASED"],
    [{ choices: { nope: true } }, "UNKNOWN_PURPOSE"],
    [{ choices: { constructor: true } }, "UNKNOWN_PURPOSE"],
    [{ choices: {} }, "INVALID_INPUT"],
    [{ choices: { analytics: "yes" as unknown as boolean } }, "INVALID_INPUT"],
    [{ notice: { ...noticeRef, version: "9" } }, "UNKNOWN_NOTICE"],
    [{ notice: { ...noticeRef, language: "ta" } }, "UNKNOWN_NOTICE"],
    [{ subjectId: "person@example.com" }, "INVALID_INPUT"],
  ])("rejects %j and stores nothing", async (change, code) => {
    const { engine, store } = setup();
    const input = { ...subject, choices: { analytics: true }, notice: noticeRef, ...change };
    await expect(engine.recordChoices(input)).rejects.toMatchObject({ code });
    expect(await store.read({ tenantId: "default", subjectId: "s1" })).toEqual([]);
  });

  it("separates tenants", async () => {
    const { engine } = setup();
    await engine.grant({
      ...subject,
      tenantId: "a",
      purposes: ["analytics"],
      notice: noticeRef,
    });
    expect(await engine.hasConsent({ ...subject, tenantId: "a" }, "analytics")).toBe(true);
    expect(await engine.hasConsent({ ...subject, tenantId: "b" }, "analytics")).toBe(false);
  });
});

describe("idempotency and concurrency", () => {
  it("records a repeated request once", async () => {
    const onEvent = vi.fn();
    const { engine } = setup({ onEvent });
    const input = {
      ...subject,
      purposes: ["analytics"],
      notice: noticeRef,
      idempotencyKey: "k1",
    };
    const first = await engine.grant(input);
    const second = await engine.grant(input);
    expect([first.replayed, second.replayed]).toEqual([false, true]);
    expect(second.events).toEqual(first.events);
    expect(await engine.getHistory(subject)).toHaveLength(1);
    expect(onEvent).toHaveBeenCalledTimes(1);
  });

  it("does not apply a late replay over a newer withdrawal", async () => {
    const { engine } = setup();
    const grant = (idempotencyKey: string) =>
      engine.grant({ ...subject, purposes: ["analytics"], notice: noticeRef, idempotencyKey });
    await grant("k1");
    await grant("k2"); // Changes nothing, but its key must still be remembered.
    await engine.withdraw({ ...subject, purposes: ["analytics"] });
    await grant("k2");
    expect(await engine.hasConsent(subject, "analytics")).toBe(false);
  });

  it("rejects a key that is reused for another request", async () => {
    const { engine } = setup();
    const base = { ...subject, notice: noticeRef, idempotencyKey: "k1" };
    await engine.grant({ ...base, purposes: ["analytics"] });
    await expect(engine.grant({ ...base, purposes: ["marketing"] })).rejects.toMatchObject({
      code: "IDEMPOTENCY_MISMATCH",
    });
  });

  it("keeps every one of 15 concurrent operations", async () => {
    const { engine, store } = setup();
    await Promise.all(
      Array.from({ length: 15 }, (_, n) =>
        engine.recordChoices({
          ...subject,
          choices: { analytics: n % 2 === 0 },
          notice: noticeRef,
        }),
      ),
    );
    const commits = await store.read({ tenantId: "default", subjectId: "s1" });
    expect(commits.map((commit) => commit.sequence)).toEqual(
      Array.from({ length: 15 }, (_, n) => n + 1),
    );
  });

  it("records 10 concurrent copies of one request once", async () => {
    const { engine } = setup();
    const results = await Promise.all(
      Array.from({ length: 10 }, () =>
        engine.grant({
          ...subject,
          purposes: ["analytics"],
          notice: noticeRef,
          idempotencyKey: "same",
        }),
      ),
    );
    expect(results.filter((result) => !result.replayed)).toHaveLength(1);
    expect(await engine.getHistory(subject)).toHaveLength(1);
  });

  it("passes other storage errors on without a retry", async () => {
    class Failing extends MemoryConsentStore {
      attempts = 0;
      override append(): Promise<void> {
        this.attempts++;
        return Promise.reject(new Error("disk full"));
      }
    }
    const store = new Failing();
    const { engine } = setup({ store });
    await expect(
      engine.grant({ ...subject, purposes: ["analytics"], notice: noticeRef }),
    ).rejects.toThrow("disk full");
    expect(store.attempts).toBe(1);
  });
});

describe("withdrawal", () => {
  const both = { ...subject, purposes: ["analytics", "marketing"], notice: noticeRef };

  it("withdraws one purpose or all of them without a notice", async () => {
    const { engine } = setup();
    await engine.grant(both);
    await engine.withdraw({ ...subject, purposes: ["marketing"] });
    expect(await engine.hasConsent(subject, "analytics")).toBe(true);
    const { events } = await engine.withdraw({ ...subject, purposes: "all" });
    expect(events).toMatchObject([{ purposeId: "analytics", type: "withdrawn", notice: null }]);
  });

  it("does not turn an unanswered purpose into a withdrawal", async () => {
    const { engine } = setup();
    const { events, consent } = await engine.withdraw({ ...subject, purposes: ["marketing"] });
    expect(events).toEqual([]);
    expect(consent.purposes.marketing?.status).toBe("not_asked");
  });

  it("tells matching handlers and reports failures, but keeps the withdrawal", async () => {
    const handled: ScopedConsentEvent[] = [];
    const onError = vi.fn();
    const { engine } = setup({
      onError,
      withdrawalHandlers: [
        { name: "all", handle: (event) => void handled.push(event) },
        {
          name: "mail",
          purposes: ["marketing"],
          handle: () => Promise.reject(new Error("mail is down")),
        },
      ],
    });
    await engine.grant(both);
    const { propagation } = await engine.withdraw({ ...subject, purposes: "all" });
    expect(propagation.map(({ handler, purposeId, ok }) => [handler, purposeId, ok])).toEqual([
      ["all", "analytics", true],
      ["all", "marketing", true],
      ["mail", "marketing", false],
    ]);
    expect(handled[0]).toMatchObject({ tenantId: "default", subjectId: "s1" });
    expect(onError).toHaveBeenCalledTimes(1);
    expect(await engine.hasConsent(subject, "marketing")).toBe(false);
  });

  it("runs handlers again on a retry, except after a new grant", async () => {
    const handle = vi.fn();
    const { engine } = setup({ withdrawalHandlers: [{ name: "h", handle }] });
    await engine.grant(both);
    const withdrawal = { ...subject, purposes: ["marketing"], idempotencyKey: "w1" };
    await engine.withdraw(withdrawal);
    await engine.withdraw(withdrawal);
    expect(handle).toHaveBeenCalledTimes(2);
    await engine.grant(both);
    await engine.withdraw(withdrawal);
    expect(handle).toHaveBeenCalledTimes(2);
  });

  it("stops waiting for a handler that hangs", async () => {
    let aborted = false;
    const { engine } = setup({
      withdrawalTimeoutMs: 20,
      withdrawalHandlers: [
        {
          name: "slow",
          handle: (_event, signal) =>
            new Promise(() => signal.addEventListener("abort", () => (aborted = true))),
        },
      ],
    });
    await engine.grant(both);
    const { propagation } = await engine.withdraw({ ...subject, purposes: ["marketing"] });
    expect(propagation[0]?.ok).toBe(false);
    expect(aborted).toBe(true);
  });

  it("keeps the record when an event hook fails", async () => {
    const onError = vi.fn();
    const { engine } = setup({ onError, onEvent: () => Promise.reject(new Error("hook")) });
    await engine.grant(both);
    expect(await engine.hasConsent(subject, "analytics")).toBe(true);
    expect(onError).toHaveBeenCalledTimes(2);
  });
});
