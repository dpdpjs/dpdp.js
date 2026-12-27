import {
  DpdpError,
  isDpdpError,
  isRecord,
  randomIds,
  type ConfigResponse,
  type ConsentResponse,
  type DpdpErrorCode,
  type ErrorResponse,
  type HistoryResponse,
  type NoticeRef,
} from "@dpdpjs/core";
import type { ConsentEngine } from "./engine.js";

const MAX_BODY_BYTES = 16 * 1024;

const STATUS: Partial<Record<DpdpErrorCode, number>> = {
  INVALID_INPUT: 400,
  UNKNOWN_PURPOSE: 400,
  PURPOSE_NOT_CONSENT_BASED: 400,
  UNKNOWN_NOTICE: 409,
  IDEMPOTENCY_MISMATCH: 409,
  STORE_CONFLICT: 409,
  UNAUTHENTICATED: 401,
  FORBIDDEN_ORIGIN: 403,
};

export interface Identity {
  subjectId: string;
  tenantId?: string;
  /** Value for a `Set-Cookie` response header. */
  setCookie?: string;
}

/**
 * Finds the person behind a request from a session or a signed cookie. Never read the subject from
 * the body or the query string. `create` is true only when a choice is being saved, so an
 * identifier is never issued to a visitor who has not chosen anything.
 */
export type Identify = (
  request: Request,
  context: { create: boolean },
) => Identity | null | Promise<Identity | null>;

export interface ConsentHandlerOptions {
  engine: ConsentEngine;
  identify: Identify;
  /** Path the handler is mounted at. Default: `/api/privacy`. */
  basePath?: string;
  /**
   * Origins that may call the API, for example `["https://www.example.com"]`. Default: only the
   * origin whose host equals the `Host` header.
   */
  allowedOrigins?: readonly string[];
  /** Receives unexpected errors. The response never contains their details. */
  onError?: (error: unknown) => void;
}

export type FetchHandler = (request: Request) => Promise<Response>;

/** Serves the browser SDK protocol. Works in every runtime with `Request` and `Response`. */
export function createConsentHandler(options: ConsentHandlerOptions): FetchHandler {
  const { engine, identify, allowedOrigins } = options;
  const basePath = (options.basePath ?? "/api/privacy").replace(/\/+$/, "");
  if (allowedOrigins?.some((origin) => !isOrigin(origin))) {
    throw new DpdpError(
      "INVALID_CONFIG",
      'allowedOrigins must hold exact origins such as "https://example.com"; "*" is not supported',
    );
  }

  const isAllowed = (origin: string, request: Request) => {
    if (allowedOrigins) return allowedOrigins.includes(origin);
    const host = request.headers.get("host") ?? new URL(request.url).host;
    return isOrigin(origin) && new URL(origin).host === host;
  };

  async function route(request: Request): Promise<Response> {
    const { pathname } = new URL(request.url);
    const path = pathname.startsWith(`${basePath}/`) ? pathname.slice(basePath.length) : "";
    const methods = path === "/consent/withdraw" ? ["POST"] : ["GET"];
    if (path === "/consent") methods.push("POST");
    if (!["/config", "/consent", "/consent/history", "/consent/withdraw"].includes(path)) {
      return failure(404, "INVALID_INPUT", "no such endpoint");
    }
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

    if (path === "/config") return json(200, engine.config satisfies ConfigResponse);

    if (request.method === "GET") {
      const identity = await identify(request, { create: false });
      if (path === "/consent/history") {
        const events = identity ? await engine.getHistory(identity) : [];
        return json(200, {
          history: events.map(({ type, purposeId, notice, occurredAt, source }) => ({
            type,
            purposeId,
            notice,
            occurredAt,
            source,
          })),
        } satisfies HistoryResponse);
      }
      // A visitor without an identity gets the empty state. The random ID matches no stored record.
      const consent = await engine.getConsent(identity ?? { subjectId: randomIds.next() });
      return json(200, { consent } satisfies ConsentResponse, identity);
    }

    // Browsers send Origin on every POST, so a request without it did not come from a page.
    const origin = request.headers.get("origin");
    if (origin === null || !isAllowed(origin, request)) {
      throw new DpdpError("FORBIDDEN_ORIGIN", "origin is not allowed");
    }
    const body = await readJson(request);
    const idempotencyKey = body.idempotencyKey;
    if (typeof idempotencyKey !== "string") {
      throw new DpdpError("INVALID_INPUT", "idempotencyKey must be a string");
    }

    if (path === "/consent/withdraw") {
      const { purposes } = body;
      if (!Array.isArray(purposes) || !purposes.every((id) => typeof id === "string")) {
        throw new DpdpError("INVALID_INPUT", "purposes must be an array of strings");
      }
      const identity = await identify(request, { create: false });
      if (!identity) throw new DpdpError("UNAUTHENTICATED", "no consent record for this visitor");
      const { consent } = await engine.withdraw({ ...scopeOf(identity), purposes, idempotencyKey });
      return json(200, { consent } satisfies ConsentResponse, identity);
    }

    const { choices, notice } = body;
    if (!isRecord(choices)) throw new DpdpError("INVALID_INPUT", "choices must be an object");
    if (!isNoticeRef(notice)) throw new DpdpError("INVALID_INPUT", "notice is not valid");
    const identity = await identify(request, { create: true });
    if (!identity) throw new DpdpError("UNAUTHENTICATED", "sign in to save choices");
    const { consent } = await engine.recordChoices({
      ...scopeOf(identity),
      // The engine checks that every value is a boolean.
      choices: choices as Record<string, boolean>,
      notice,
      idempotencyKey,
    });
    return json(200, { consent } satisfies ConsentResponse, identity);
  }

  return async (request) => {
    let response: Response;
    try {
      response = await route(request);
    } catch (error) {
      const status = isDpdpError(error) ? STATUS[error.code] : undefined;
      if (isDpdpError(error) && status !== undefined) {
        response = failure(status, error.code, error.message);
      } else {
        options.onError?.(error);
        response = failure(500, "BACKEND", "internal error");
      }
    }
    response.headers.set("cache-control", "no-store");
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

export interface AnonymousIdentityOptions {
  /** At least 32 characters. Keep it on the server. */
  secret: string;
  /** Default: `dpdp_subject`. */
  cookieName?: string;
  /** Default: 365. */
  maxAgeDays?: number;
  /** Set to `false` only for plain HTTP on localhost. Default: `true`. */
  secure?: boolean;
}

/**
 * Identifies visitors who are not signed in by a random ID in a signed, HttpOnly cookie. The cookie
 * is set when a visitor saves a choice.
 */
export function createAnonymousIdentity(options: AnonymousIdentityOptions): Identify {
  if (options.secret.length < 32) {
    throw new DpdpError("INVALID_CONFIG", "secret must have at least 32 characters");
  }
  const cookieName = options.cookieName ?? "dpdp_subject";
  if (!/^[A-Za-z0-9_-]+$/.test(cookieName)) {
    throw new DpdpError("INVALID_CONFIG", "cookieName may hold letters, digits, _ and -");
  }
  const maxAge = (options.maxAgeDays ?? 365) * 86_400;
  const encoder = new TextEncoder();
  const hmac = { name: "HMAC", hash: "SHA-256" };
  let key: Promise<CryptoKey> | undefined;
  const getKey = () =>
    (key ??= crypto.subtle.importKey("raw", encoder.encode(options.secret), hmac, false, [
      "sign",
      "verify",
    ]));

  return async (request, { create }) => {
    for (const value of cookieValues(request.headers.get("cookie"), cookieName)) {
      const match = /^([0-9a-f-]{36})\.([0-9a-f]{64})$/.exec(value);
      const [, id, signature] = match ?? [];
      if (id === undefined || signature === undefined) continue;
      const bytes = Uint8Array.from(signature.match(/../g) ?? [], (hex) => parseInt(hex, 16));
      if (await crypto.subtle.verify("HMAC", await getKey(), bytes, encoder.encode(id))) {
        return { subjectId: id };
      }
    }
    if (!create) return null;
    const id = randomIds.next();
    const signed = await crypto.subtle.sign("HMAC", await getKey(), encoder.encode(id));
    const signature = Array.from(new Uint8Array(signed), (byte) =>
      byte.toString(16).padStart(2, "0"),
    ).join("");
    const secure = options.secure === false ? "" : "; Secure";
    return {
      subjectId: id,
      setCookie: `${cookieName}=${id}.${signature}; Path=/; Max-Age=${maxAge}; HttpOnly; SameSite=Lax${secure}`,
    };
  };
}

function cookieValues(header: string | null, name: string): string[] {
  return (header ?? "")
    .split(";")
    .map((part) => part.trim())
    .filter((part) => part.startsWith(`${name}=`))
    .map((part) => part.slice(name.length + 1));
}

function scopeOf({ subjectId, tenantId }: Identity) {
  return { subjectId, tenantId };
}

function isOrigin(value: string): boolean {
  return URL.canParse(value) && new URL(value).origin === value;
}

function isNoticeRef(value: unknown): value is NoticeRef {
  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    typeof value.version === "string" &&
    typeof value.language === "string"
  );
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

function json(status: number, body: unknown, identity?: Identity | null): Response {
  const response = Response.json(body, { status });
  if (identity?.setCookie !== undefined) response.headers.append("set-cookie", identity.setCookie);
  return response;
}

function failure(status: number, code: DpdpErrorCode, message: string): Response {
  return json(status, { error: { code, message } } satisfies ErrorResponse);
}
