import { readFile } from "node:fs/promises";
import type { IncomingMessage } from "node:http";
import type { NoticeRef, PrivacyConfig } from "../shared/config.js";
import { DpdpError, isDpdpError, type DpdpErrorCode } from "../shared/errors.js";
import { isRecord } from "../shared/validate.js";
import type { ConsentEngine } from "./engine.js";
import type { VisitorCookie } from "./identity.js";
import { clientIp, clientKey, rateLimiter } from "./rate-limit.js";

const MAX_BODY_BYTES = 16 * 1024;

const STATUS: Partial<Record<DpdpErrorCode, number>> = {
  INVALID_INPUT: 400,
  UNKNOWN_PURPOSE: 400,
  PURPOSE_WITHOUT_CONSENT: 400,
  UNKNOWN_NOTICE: 409,
  IDEMPOTENCY_MISMATCH: 409,
  STORE_CONFLICT: 409,
  UNAUTHENTICATED: 401,
  FORBIDDEN_ORIGIN: 403,
};

export type GetUserId = (
  request: Request,
  /** The original request of `node:http` or Express. Missing when you call `dpdp.fetch`. */
  nodeRequest?: IncomingMessage,
) => string | null | undefined | Promise<string | null | undefined>;

export type GetClientIp = (
  request: Request,
  nodeRequest?: IncomingMessage,
) => string | null | undefined;

export interface HttpOptions {
  engine: ConsentEngine;
  config: PrivacyConfig;
  basePath: string;
  visitor: VisitorCookie;
  getUserId?: GetUserId;
  allowedOrigins?: readonly string[];
  /** Writes per client and minute, or `false`. */
  rateLimit: number | false;
  getClientIp?: GetClientIp;
  onError?: (error: unknown) => void;
}

export type FetchHandler = (request: Request, nodeRequest?: IncomingMessage) => Promise<Response>;

const ROUTES: Record<string, string[]> = {
  "/dpdp.js": ["GET"],
  "/config": ["GET"],
  "/consent": ["GET", "POST"],
  "/consent/withdraw": ["POST"],
  "/consent/history": ["GET"],
};

export function createHttpHandler(options: HttpOptions): FetchHandler {
  const { engine, config, basePath, visitor, getUserId, allowedOrigins } = options;
  if (allowedOrigins?.some((origin) => !isOrigin(origin))) {
    throw new DpdpError(
      "INVALID_CONFIG",
      'allowedOrigins must hold exact origins such as "https://example.com"; "*" is not supported',
    );
  }

  const limit = options.rateLimit === false ? undefined : rateLimiter(options.rateLimit);

  /** Without an address, the person is counted. A new visitor without an address is not. */
  const clientOf = (request: Request, known: string | null, nodeRequest?: IncomingMessage) => {
    const ip = options.getClientIp
      ? options.getClientIp(request, nodeRequest)
      : clientIp(nodeRequest);
    if (ip) return `ip ${clientKey(ip)}`;
    return known === null ? null : `id ${known}`;
  };

  const isAllowed = (origin: string, request: Request) => {
    if (allowedOrigins) return allowedOrigins.includes(origin);
    const host = request.headers.get("host") ?? new URL(request.url).host;
    return isOrigin(origin) && new URL(origin).host === host;
  };

  async function route(request: Request, nodeRequest?: IncomingMessage): Promise<Response> {
    const { pathname } = new URL(request.url);
    const path = pathname.startsWith(`${basePath}/`) ? pathname.slice(basePath.length) : "";
    const methods = Object.hasOwn(ROUTES, path) ? ROUTES[path] : undefined;
    if (!methods) return failure(404, "INVALID_INPUT", "no such endpoint");
    if (request.method === "OPTIONS") {
      return new Response(null, {
        status: 204,
        headers: {
          "access-control-allow-methods": methods.join(", "),
          "access-control-allow-headers": "content-type",
          "access-control-max-age": "600",
        },
      });
    }
    if (!methods.includes(request.method)) {
      const response = failure(405, "INVALID_INPUT", "method not allowed");
      response.headers.set("allow", methods.join(", "));
      return response;
    }

    if (path === "/dpdp.js") return browserScript();
    if (path === "/config") return Response.json(config);

    const known = (await getUserId?.(request, nodeRequest)) ?? visitor.read(request);
    if (request.method === "GET") {
      if (path === "/consent") return Response.json(await engine.getConsent(known));
      return Response.json(known === null ? [] : await engine.getHistory(known));
    }

    // Browsers send Origin on every POST, so a request without it did not come from a page.
    const origin = request.headers.get("origin");
    if (origin === null || !isAllowed(origin, request)) {
      throw new DpdpError("FORBIDDEN_ORIGIN", "origin is not allowed");
    }
    const client = limit && clientOf(request, known, nodeRequest);
    const wait = client ? limit(client) : 0;
    if (wait > 0) {
      const response = failure(429, "RATE_LIMITED", "too many requests, try again later");
      response.headers.set("retry-after", String(wait));
      return response;
    }
    const { choices, notice, purposes, idempotencyKey } = await readJson(request);
    if (typeof idempotencyKey !== "string") {
      throw new DpdpError("INVALID_INPUT", "idempotencyKey must be a string");
    }

    if (path === "/consent/withdraw") {
      if (!Array.isArray(purposes) || !purposes.every((id) => typeof id === "string")) {
        throw new DpdpError("INVALID_INPUT", "purposes must be an array of strings");
      }
      if (known === null) throw new DpdpError("UNAUTHENTICATED", "no record for this visitor");
      return Response.json(await engine.withdraw(known, purposes, { idempotencyKey }));
    }

    if (!isRecord(choices)) throw new DpdpError("INVALID_INPUT", "choices must be an object");
    if (!isNoticeRef(notice)) throw new DpdpError("INVALID_INPUT", "notice is not valid");
    // The cookie is created here only, so a visitor who has not chosen anything never gets one.
    const created = known === null ? visitor.create() : undefined;
    const state = await engine.record(
      known ?? created?.id ?? "",
      // The engine checks that every value is a boolean.
      choices as Record<string, boolean>,
      notice,
      { idempotencyKey },
    );
    const response = Response.json(state);
    if (created) response.headers.append("set-cookie", created.setCookie);
    return response;
  }

  return async (request, nodeRequest) => {
    let response: Response;
    try {
      response = await route(request, nodeRequest);
    } catch (error) {
      const status = isDpdpError(error) ? STATUS[error.code] : undefined;
      if (isDpdpError(error) && status !== undefined) {
        response = failure(status, error.code, error.message);
      } else {
        options.onError?.(error);
        response = failure(500, "BACKEND", "internal error");
      }
    }
    if (!response.headers.has("cache-control")) response.headers.set("cache-control", "no-store");
    response.headers.set("x-content-type-options", "nosniff");
    response.headers.append("vary", "Origin");
    const origin = request.headers.get("origin");
    if (origin !== null && allowedOrigins?.includes(origin)) {
      response.headers.set("access-control-allow-origin", origin);
      response.headers.set("access-control-allow-credentials", "true");
    }
    return response;
  };
}

let script: Promise<string> | undefined;

async function browserScript(): Promise<Response> {
  // The build puts this file next to the server code.
  script ??= readFile(new URL("./dpdp.min.js", import.meta.url), "utf8");
  return new Response(await script, {
    headers: {
      "content-type": "text/javascript; charset=utf-8",
      "cache-control": "public, max-age=3600",
    },
  });
}

function isOrigin(value: string): boolean {
  return URL.canParse(value) && new URL(value).origin === value;
}

function isNoticeRef(value: unknown): value is NoticeRef {
  return isRecord(value) && typeof value.version === "string" && typeof value.language === "string";
}

async function readJson(request: Request): Promise<Record<string, unknown>> {
  // A JSON content type makes browsers send a CORS preflight for cross-origin requests.
  const type = request.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase();
  if (type !== "application/json") {
    throw new DpdpError("INVALID_INPUT", "content-type must be application/json");
  }
  const decoder = new TextDecoder();
  let size = 0;
  let text = "";
  const reader = request.body?.getReader();
  for (;;) {
    const chunk = await reader?.read();
    if (!chunk || chunk.done) break;
    const bytes = chunk.value as Uint8Array;
    size += bytes.byteLength;
    if (size > MAX_BODY_BYTES) {
      await reader?.cancel();
      throw new DpdpError("INVALID_INPUT", "request body is too large");
    }
    text += decoder.decode(bytes, { stream: true });
  }
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    throw new DpdpError("INVALID_INPUT", "request body is not valid JSON");
  }
  if (!isRecord(body)) throw new DpdpError("INVALID_INPUT", "request body must be a JSON object");
  return body;
}

function failure(status: number, code: DpdpErrorCode, message: string): Response {
  return Response.json({ error: { code, message } }, { status });
}
