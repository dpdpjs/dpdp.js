import type { IncomingMessage } from "node:http";
import { afterEach, describe, expect, it, vi } from "vitest";
import { clientIp, clientKey } from "../src/server/rate-limit.js";
import { createDpdp, memory, type DpdpOptions } from "../src/server/index.js";
import { config, secret, seen } from "./fixtures.js";

const from = (remoteAddress: string, forwarded?: string) =>
  ({
    socket: { remoteAddress },
    headers: forwarded === undefined ? {} : { "x-forwarded-for": forwarded },
  }) as unknown as IncomingMessage;

afterEach(() => void vi.useRealTimers());

describe("clientIp", () => {
  it.each([
    ["a direct visitor", "203.0.113.7", undefined, "203.0.113.7"],
    ["a direct visitor who invents a header", "203.0.113.7", "198.51.100.1", "203.0.113.7"],
    ["an IPv4 address in IPv6 form", "::ffff:203.0.113.7", undefined, "203.0.113.7"],
    ["a local proxy", "127.0.0.1", "203.0.113.7", "203.0.113.7"],
    ["a visitor who adds to the header", "10.0.0.2", "1.1.1.1, 203.0.113.7", "203.0.113.7"],
    ["two private proxies", "::1", "203.0.113.7, 10.0.0.5", "203.0.113.7"],
    ["a proxy that sends no header", "127.0.0.1", undefined, null],
    ["a broken header", "127.0.0.1", "unknown, x", null],
  ])("finds %s", (_name, peer, header, expected) => {
    expect(clientIp(from(peer, header))).toBe(expected);
  });
});

describe("clientKey", () => {
  it("counts one IPv6 network as one client", () => {
    expect(clientKey("2001:db8:1:2:aaaa::1")).toBe(clientKey("2001:0db8:0001:0002:bbbb:0:0:9"));
    expect(clientKey("2001:db8:1:2::1")).not.toBe(clientKey("2001:db8:1:3::1"));
    expect(clientKey("2001:db8::1")).toBe("2001:db8:0:0");
    expect(clientKey("203.0.113.7")).toBe("203.0.113.7");
  });
});

describe("rateLimit", () => {
  function setup(options: Partial<DpdpOptions> = {}) {
    const dpdp = createDpdp({ ...config, secret, store: memory(), rateLimit: 3, ...options });
    let key = 0;
    return (nodeRequest?: IncomingMessage, headers: Record<string, string> = {}) =>
      dpdp.fetch(
        new Request("https://shop.example/api/privacy/consent", {
          method: "POST",
          headers: {
            origin: "https://shop.example",
            "content-type": "application/json",
            ...headers,
          },
          body: JSON.stringify({
            choices: { analytics: true },
            notice: seen,
            idempotencyKey: `k${key++}`,
          }),
        }),
        nodeRequest,
      );
  }

  it("stops one address, not the others, and opens again after a minute", async () => {
    vi.useFakeTimers();
    const save = setup();
    const visitor = from("203.0.113.7");
    for (let n = 0; n < 3; n++) expect((await save(visitor)).status).toBe(200);
    const stopped = await save(visitor);
    expect(stopped.status).toBe(429);
    expect(Number(stopped.headers.get("retry-after"))).toBeGreaterThan(0);
    expect(stopped.headers.getSetCookie()).toEqual([]);
    expect((await save(from("203.0.113.8"))).status).toBe(200);
    vi.setSystemTime(Date.now() + 60_000);
    expect((await save(visitor)).status).toBe(200);
  });

  it("counts a signed-in person when the address is unknown", async () => {
    const save = setup({ getUserId: (request) => request.headers.get("x-session") });
    for (let n = 0; n < 3; n++) await save(undefined, { "x-session": "u1" });
    expect((await save(undefined, { "x-session": "u1" })).status).toBe(429);
    expect((await save(undefined, { "x-session": "u2" })).status).toBe(200);
  });

  it("does not block everybody behind a proxy that hides addresses", async () => {
    const save = setup();
    for (let n = 0; n < 10; n++) expect((await save(from("127.0.0.1"))).status).toBe(200);
  });

  it("uses getClientIp, and can be turned off", async () => {
    const save = setup({ getClientIp: (request) => request.headers.get("cf-connecting-ip") });
    const visitor = { "cf-connecting-ip": "203.0.113.7" };
    for (let n = 0; n < 3; n++) await save(from("198.51.100.1"), visitor);
    expect((await save(from("198.51.100.1"), visitor)).status).toBe(429);
    const other = { "cf-connecting-ip": "203.0.113.8" };
    expect((await save(from("198.51.100.1"), other)).status).toBe(200);
    const unlimited = setup({ rateLimit: false });
    for (let n = 0; n < 10; n++) {
      expect((await unlimited(from("203.0.113.7"))).status).toBe(200);
    }
  });
});
