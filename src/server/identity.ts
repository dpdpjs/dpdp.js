import { createHmac, timingSafeEqual } from "node:crypto";
import { newId } from "../shared/runtime.js";

const COOKIE = "dpdp_visitor";
const MAX_AGE_SECONDS = 365 * 86_400;

export interface VisitorCookie {
  read(request: Request): string | null;
  /** A new visitor ID and its `Set-Cookie` value. */
  create(): { id: string; setCookie: string };
}

/** Recognises visitors who are not signed in by a random ID in a signed, HttpOnly cookie. */
export function visitorCookie(secret: string, secure: boolean): VisitorCookie {
  const sign = (id: string) => createHmac("sha256", secret).update(`cookie:${id}`).digest("hex");
  return {
    read(request) {
      for (const part of (request.headers.get("cookie") ?? "").split(";")) {
        const [, id, signature] =
          /^\s*dpdp_visitor=([0-9a-f-]{36})\.([0-9a-f]{64})\s*$/.exec(part) ?? [];
        if (id === undefined || signature === undefined) continue;
        if (timingSafeEqual(Buffer.from(signature), Buffer.from(sign(id)))) return id;
      }
      return null;
    },
    create() {
      const id = newId();
      const flags = `Path=/; Max-Age=${MAX_AGE_SECONDS}; HttpOnly; SameSite=Lax`;
      return {
        id,
        setCookie: `${COOKIE}=${id}.${sign(id)}; ${flags}${secure ? "; Secure" : ""}`,
      };
    },
  };
}
