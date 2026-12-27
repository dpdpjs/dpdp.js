import { createServer, type IncomingMessage, type RequestListener, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import express from "express";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  createDpdp,
  memory,
  type ConsentEvent,
  type ConsentState,
  type DpdpOptions,
} from "../src/server/index.js";
import { config, secret, seen } from "./fixtures.js";

const ORIGIN = "https://shop.example";

function setup(options: Partial<DpdpOptions> = {}) {
  const dpdp = createDpdp({ ...config, secret, store: memory(), ...options });
  const get = (path: string, headers: Record<string, string> = {}) =>
    dpdp.fetch(new Request(`${ORIGIN}/api/privacy${path}`, { headers }));
  const post = (path: string, body: unknown, headers: Record<string, string> = {}) =>
    dpdp.fetch(
      new Request(`${ORIGIN}/api/privacy${path}`, {
        method: "POST",
        headers: { origin: ORIGIN, "content-type": "application/json", ...headers },
        body: typeof body === "string" ? body : JSON.stringify(body),
      }),
    );
  return { dpdp, get, post };
}

const grant = { choices: { analytics: true }, notice: seen, idempotencyKey: "k1" };
const cookieOf = (response: Response) =>
  response.headers.getSetCookie()[0]?.split(";")[0] ?? "no cookie";
const codeOf = async (response: Response) =>
  ((await response.json()) as { error: { code: string } }).error.code;
const statusOf = async (response: Response) =>
  ((await response.json()) as ConsentState).purposes.analytics?.status;

describe("fetch", () => {
  it("serves the config and sets no cookie on reads", async () => {
    const { get } = setup();
    expect(await (await get("/config")).json()).toEqual(config);
    const consent = await get("/consent");
    expect(consent.headers.getSetCookie()).toEqual([]);
    expect(consent.headers.get("cache-control")).toBe("no-store");
  });

  it("saves, reads, lists and withdraws consent for one visitor", async () => {
    const { get, post } = setup();
    const saved = await post("/consent", grant);
    expect(saved.status).toBe(200);
    expect(saved.headers.getSetCookie()[0]).toMatch(/HttpOnly; SameSite=Lax; Secure$/);
    const cookie = cookieOf(saved);
    expect(await statusOf(await get("/consent", { cookie }))).toBe("granted");
    const withdrawal = { purposes: ["analytics"], idempotencyKey: "k2" };
    expect(await statusOf(await post("/consent/withdraw", withdrawal, { cookie }))).toBe(
      "withdrawn",
    );
    const history = (await (await get("/consent/history", { cookie })).json()) as ConsentEvent[];
    expect(history.map((event) => event.type)).toEqual(["granted", "withdrawn"]);
  });

  it("uses the signed-in person before the visitor cookie", async () => {
    const { dpdp, post } = setup({ getUserId: (request) => request.headers.get("x-session") });
    const response = await post("/consent", grant, { "x-session": "user_42" });
    expect(response.headers.getSetCookie()).toEqual([]);
    expect(await dpdp.hasConsent("user_42", "analytics")).toBe(true);
  });

  it("ignores a forged or altered cookie", async () => {
    const { get, post } = setup();
    const cookie = cookieOf(await post("/consent", grant));
    const [name, value = ""] = cookie.split("=");
    const flipped = value.startsWith("a") ? `b${value.slice(1)}` : `a${value.slice(1)}`;
    for (const forged of [`${name}=${flipped}`, `${name}=x.y`, `${name}=${value.slice(0, 36)}`]) {
      expect(await statusOf(await get("/consent", { cookie: forged }))).toBe("not_asked");
    }
  });

  it.each([
    ["another origin", { origin: "https://evil.example" }],
    ["the null origin", { origin: "null" }],
    ["the same host name on another port", { origin: "https://shop.example:8443" }],
  ])("rejects a write from %s", async (_name, headers) => {
    const response = await setup().post("/consent", grant, headers);
    expect(response.status).toBe(403);
    expect(await codeOf(response)).toBe("FORBIDDEN_ORIGIN");
  });

  it("rejects a write without an Origin header", async () => {
    const response = await setup().dpdp.fetch(
      new Request(`${ORIGIN}/api/privacy/consent`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(grant),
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
  });

  it.each([
    ["broken JSON", "{", 400, "INVALID_INPUT"],
    ["an array", [], 400, "INVALID_INPUT"],
    ["no key", { ...grant, idempotencyKey: undefined }, 400, "INVALID_INPUT"],
    ["a non-boolean", { ...grant, choices: { analytics: 1 } }, 400, "INVALID_INPUT"],
    ["an unknown purpose", { ...grant, choices: { x: true } }, 400, "UNKNOWN_PURPOSE"],
    ["an old notice", { ...grant, notice: { ...seen, version: "1" } }, 409, "UNKNOWN_NOTICE"],
    ["17 kB", { ...grant, padding: "x".repeat(17 * 1024) }, 400, "INVALID_INPUT"],
  ])("rejects %s", async (_name, body, status, code) => {
    const response = await setup().post("/consent", body);
    expect(response.status).toBe(status);
    expect(await codeOf(response)).toBe(code);
  });

  it("accepts a listed older notice version", async () => {
    const { post } = setup({ previousVersions: ["1"] });
    const response = await post("/consent", { ...grant, notice: { ...seen, version: "1" } });
    expect(response.status).toBe(200);
  });

  it("rejects a form content type, which skips the CORS preflight", async () => {
    const response = await setup().post("/consent", grant, { "content-type": "text/plain" });
    expect(response.status).toBe(400);
  });

  it("ignores a person that the client names", async () => {
    const { dpdp, post } = setup();
    await post("/consent", { ...grant, userId: "victim", subjectId: "victim" });
    expect(await dpdp.hasConsent("victim", "analytics")).toBe(false);
  });

  it("answers 401 when a stranger withdraws", async () => {
    const body = { purposes: ["analytics"], idempotencyKey: "k" };
    expect((await setup().post("/consent/withdraw", body)).status).toBe(401);
  });

  it("answers 404, 405 and preflight requests", async () => {
    const { dpdp, get } = setup();
    expect((await get("/nope")).status).toBe(404);
    expect((await get("/constructor")).status).toBe(404);
    const call = (method: string) =>
      dpdp.fetch(new Request(`${ORIGIN}/api/privacy/consent`, { method }));
    expect((await call("DELETE")).headers.get("allow")).toBe("GET, POST");
    expect((await call("OPTIONS")).status).toBe(204);
  });

  it("hides internal errors from the response", async () => {
    const onError = vi.fn();
    const getUserId = () => Promise.reject(new Error("password=hunter2"));
    const response = await setup({ getUserId, onError }).get("/consent");
    expect(response.status).toBe(500);
    expect(await response.text()).not.toContain("hunter2");
    expect(onError).toHaveBeenCalledTimes(1);
  });
});

describe("handler", () => {
  let server: Server | undefined;
  afterEach(() => server?.close());

  async function listen(listener: RequestListener) {
    server = createServer(listener);
    await new Promise<void>((resolve) => server?.listen(0, "127.0.0.1", resolve));
    return `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  }
  const save = (base: string) =>
    fetch(`${base}/api/privacy/consent`, {
      method: "POST",
      headers: { origin: base, "content-type": "application/json" },
      body: JSON.stringify(grant),
    });

  it("works with node:http and passes other paths on", async () => {
    const { dpdp } = setup();
    const base = await listen((request, response) => {
      void dpdp.handler(request, response, () => response.end("my page"));
    });
    const cookie = cookieOf(await save(base));
    const read = await fetch(`${base}/api/privacy/consent`, { headers: { cookie } });
    expect(await statusOf(read)).toBe("granted");
    expect(await (await fetch(`${base}/about`)).text()).toBe("my page");
    expect(await (await fetch(`${base}/api/privacy-policy`)).text()).toBe("my page");
  });

  it.each(["before", "after"])("works with Express, %s express.json()", async (order) => {
    const getUserId = (_request: Request, original?: IncomingMessage) =>
      (original as { user?: string } | undefined)?.user;
    const { dpdp } = setup({ getUserId });
    const app = express();
    app.use((request, _response, next) => {
      Object.assign(request, { user: "user_42" });
      next();
    });
    if (order === "after") app.use(express.json());
    app.use(dpdp.handler);
    if (order === "before") app.use(express.json());
    app.get("/about", (_request, response) => void response.send("my page"));
    const base = await listen(app);
    expect((await save(base)).status).toBe(200);
    expect(await dpdp.hasConsent("user_42", "analytics")).toBe(true);
    expect(await (await fetch(`${base}/about`)).text()).toBe("my page");
  });
});
