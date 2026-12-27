import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { createConsentEngine } from "@dpdpjs/consent";
import {
  createAnonymousIdentity,
  createConsentHandler,
  type ConsentHandlerOptions,
} from "@dpdpjs/consent/http";
import { toNodeListener } from "@dpdpjs/consent/node";
import type { ConsentResponse, ErrorResponse, HistoryResponse } from "@dpdpjs/core";
import { MemoryConsentStore } from "@dpdpjs/storage";
import { afterEach, describe, expect, it, vi } from "vitest";
import { config, noticeRef } from "../../core/test/fixtures.js";

const ORIGIN = "https://shop.example";
const secret = "0123456789abcdef0123456789abcdef";

function setup(options: Partial<ConsentHandlerOptions> = {}) {
  const engine = createConsentEngine({ ...config, store: new MemoryConsentStore() });
  const handler = createConsentHandler({
    engine,
    identify: createAnonymousIdentity({ secret }),
    ...options,
  });
  const get = (path: string, headers: Record<string, string> = {}) =>
    handler(new Request(`${ORIGIN}/api/privacy${path}`, { headers }));
  const post = (path: string, body: unknown, headers: Record<string, string> = {}) =>
    handler(
      new Request(`${ORIGIN}/api/privacy${path}`, {
        method: "POST",
        headers: { origin: ORIGIN, "content-type": "application/json", ...headers },
        body: typeof body === "string" ? body : JSON.stringify(body),
      }),
    );
  return { engine, handler, get, post };
}

const grant = (idempotencyKey = "k1") => ({
  choices: { analytics: true },
  notice: noticeRef,
  idempotencyKey,
});
const cookieOf = (response: Response) =>
  response.headers.getSetCookie()[0]?.split(";")[0] ?? "no cookie";
const codeOf = async (response: Response) => ((await response.json()) as ErrorResponse).error.code;

describe("consent handler", () => {
  it("serves the config and sets no cookie on reads", async () => {
    const { get } = setup();
    const response = await get("/config");
    expect(await response.json()).toEqual(config);
    const consent = await get("/consent");
    expect(consent.headers.getSetCookie()).toEqual([]);
    expect(consent.headers.get("cache-control")).toBe("no-store");
  });

  it("saves, reads, lists and withdraws consent for one visitor", async () => {
    const { get, post } = setup();
    const saved = await post("/consent", grant());
    expect(saved.status).toBe(200);
    expect(saved.headers.getSetCookie()[0]).toMatch(/HttpOnly; SameSite=Lax; Secure$/);
    const cookie = cookieOf(saved);

    const read = (await (await get("/consent", { cookie })).json()) as ConsentResponse;
    expect(read.consent.purposes.analytics?.status).toBe("granted");
    expect(JSON.stringify(read)).not.toContain("subjectId");

    const withdrawal = { purposes: ["analytics"], idempotencyKey: "k2" };
    const after = await post("/consent/withdraw", withdrawal, { cookie });
    expect(((await after.json()) as ConsentResponse).consent.purposes.analytics?.status).toBe(
      "withdrawn",
    );
    const list = (await (await get("/consent/history", { cookie })).json()) as HistoryResponse;
    expect(list.history.map((entry) => entry.type)).toEqual(["granted", "withdrawn"]);
    expect(list.history[0]).not.toHaveProperty("id");
  });

  it("ignores a forged or altered cookie", async () => {
    const { get, post } = setup();
    const cookie = cookieOf(await post("/consent", grant()));
    const [name, value = ""] = cookie.split("=");
    const flipped = value.startsWith("a") ? `b${value.slice(1)}` : `a${value.slice(1)}`;
    for (const forged of [`${name}=${flipped}`, `${name}=x.y`, `${name}=${value.slice(0, 36)}`]) {
      const body = (await (await get("/consent", { cookie: forged })).json()) as ConsentResponse;
      expect(body.consent.purposes.analytics?.status).toBe("not_asked");
    }
  });

  it.each([
    ["another origin", { origin: "https://evil.example" }],
    ["the null origin", { origin: "null" }],
    ["the same host name on another port", { origin: "https://shop.example:8443" }],
  ])("rejects a write from %s", async (_name, headers) => {
    const response = await setup().post("/consent", grant(), headers);
    expect(response.status).toBe(403);
    expect(await codeOf(response)).toBe("FORBIDDEN_ORIGIN");
  });

  it("rejects a write without an Origin header", async () => {
    const { handler } = setup();
    const response = await handler(
      new Request(`${ORIGIN}/api/privacy/consent`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(grant()),
      }),
    );
    expect(response.status).toBe(403);
  });

  it("sends CORS headers to listed origins only", async () => {
    const { get } = setup({ allowedOrigins: ["https://www.example"] });
    const listed = await get("/config", { origin: "https://www.example" });
    expect(listed.headers.get("access-control-allow-origin")).toBe("https://www.example");
    expect(listed.headers.get("access-control-allow-credentials")).toBe("true");
    const other = await get("/config", { origin: "https://evil.example" });
    expect(other.headers.has("access-control-allow-origin")).toBe(false);
    expect(() => setup({ allowedOrigins: ["*"] })).toThrow("exact origins");
  });

  it.each([
    ["broken JSON", "{", 400, "INVALID_INPUT"],
    ["an array", [], 400, "INVALID_INPUT"],
    ["no key", { choices: { analytics: true }, notice: noticeRef }, 400, "INVALID_INPUT"],
    ["a non-boolean", { ...grant(), choices: { analytics: 1 } }, 400, "INVALID_INPUT"],
    ["an unknown purpose", { ...grant(), choices: { x: true } }, 400, "UNKNOWN_PURPOSE"],
    [
      "an old notice",
      { ...grant(), notice: { ...noticeRef, version: "0" } },
      409,
      "UNKNOWN_NOTICE",
    ],
    ["17 kB", { ...grant(), padding: "x".repeat(17 * 1024) }, 400, "INVALID_INPUT"],
  ])("rejects %s", async (_name, body, status, code) => {
    const response = await setup().post("/consent", body);
    expect(response.status).toBe(status);
    expect(await codeOf(response)).toBe(code);
  });

  it("rejects a form content type, which skips the CORS preflight", async () => {
    const response = await setup().post("/consent", grant(), { "content-type": "text/plain" });
    expect(response.status).toBe(400);
  });

  it("ignores a subject that the client sends", async () => {
    const { engine, post } = setup();
    await post("/consent", { ...grant(), subjectId: "victim", tenantId: "other" });
    expect(await engine.hasConsent({ subjectId: "victim" }, "analytics")).toBe(false);
  });

  it("answers 401 when nobody is identified", async () => {
    const { post } = setup({ identify: () => null });
    expect((await post("/consent", grant())).status).toBe(401);
  });

  it("answers 404, 405 and preflight requests", async () => {
    const { handler, get } = setup();
    expect((await get("/nope")).status).toBe(404);
    const call = (method: string) =>
      handler(new Request(`${ORIGIN}/api/privacy/consent`, { method }));
    expect((await call("DELETE")).headers.get("allow")).toBe("GET, POST");
    expect((await call("OPTIONS")).status).toBe(204);
  });

  it("hides internal errors from the response", async () => {
    const onError = vi.fn();
    const identify = () => Promise.reject(new Error("password=hunter2"));
    const response = await setup({ identify, onError }).get("/consent");
    expect(response.status).toBe(500);
    expect(await response.text()).not.toContain("hunter2");
    expect(onError).toHaveBeenCalledTimes(1);
  });
});

describe("node listener", () => {
  let server: Server | undefined;
  afterEach(() => server?.close());

  async function listen(parsed: boolean) {
    const engine = createConsentEngine({ ...config, store: new MemoryConsentStore() });
    const listener = toNodeListener(
      createConsentHandler({ engine, identify: createAnonymousIdentity({ secret }) }),
    );
    server = createServer((request, response) => {
      if (!parsed) return void listener(request, response);
      // What express.json() leaves behind.
      const chunks: Buffer[] = [];
      request.on("data", (chunk: Buffer) => chunks.push(chunk));
      request.on("end", () => {
        const body = chunks.length ? (JSON.parse(Buffer.concat(chunks).toString()) as unknown) : {};
        queueMicrotask(() => void listener(Object.assign(request, { body }), response));
      });
    });
    await new Promise<void>((resolve) => server?.listen(0, "127.0.0.1", resolve));
    return `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  }

  it.each([false, true])("serves the API over node:http (parsed body: %s)", async (parsed) => {
    const base = await listen(parsed);
    const response = await fetch(`${base}/api/privacy/consent`, {
      method: "POST",
      headers: { origin: base, "content-type": "application/json" },
      body: JSON.stringify(grant()),
    });
    expect(response.status).toBe(200);
    const cookie = cookieOf(response);
    const read = await fetch(`${base}/api/privacy/consent`, { headers: { cookie } });
    expect(((await read.json()) as ConsentResponse).consent.purposes.analytics?.status).toBe(
      "granted",
    );
  });
});
