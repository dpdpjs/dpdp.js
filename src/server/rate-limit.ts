import type { IncomingMessage } from "node:http";
import { isIP } from "node:net";

const WINDOW_MS = 60_000;

/** Counts writes per client and minute, in the memory of this process. */
export function rateLimiter(max: number) {
  const counts = new Map<string, number>();
  let end = 0;
  /** Seconds to wait, or 0 when the request may continue. */
  return (client: string): number => {
    const now = Date.now();
    if (now >= end) {
      counts.clear();
      end = now + WINDOW_MS;
    }
    const count = (counts.get(client) ?? 0) + 1;
    counts.set(client, count);
    return count > max ? Math.ceil((end - now) / 1000) : 0;
  };
}

/**
 * The address of the visitor. `X-Forwarded-For` counts only when the connection comes from a
 * private address, which means a proxy on the same machine or network. Anyone else could invent
 * the header. Returns `null` when a proxy does not tell who the visitor is.
 */
export function clientIp(request?: IncomingMessage): string | null {
  const peer = cleanIp(request?.socket.remoteAddress);
  if (peer === null || !isPrivate(peer)) return peer;
  const header = request?.headers["x-forwarded-for"];
  const forwarded = (Array.isArray(header) ? header.join(",") : (header ?? "")).split(",");
  // Each proxy adds the address it saw at the end, so the end is the part to trust.
  return forwarded.map(cleanIp).findLast((ip) => ip !== null && !isPrivate(ip)) ?? null;
}

/** One IPv6 customer usually has a whole /64 network, so all of it counts as one client. */
export function clientKey(ip: string): string {
  if (isIP(ip) !== 6) return ip;
  const [head = "", tail] = ip.split("::");
  const groups = head === "" ? [] : head.split(":");
  if (tail !== undefined) {
    const rest = tail === "" ? 0 : tail.split(":").length;
    groups.push(...Array.from({ length: Math.max(0, 8 - groups.length - rest) }, () => "0"));
    if (tail !== "") groups.push(...tail.split(":"));
  }
  return groups
    .slice(0, 4)
    .map((group) => parseInt(group, 16).toString(16))
    .join(":");
}

function cleanIp(value: string | undefined): string | null {
  const ip = value?.trim().replace(/^::ffff:(?=\d+\.)/i, "") ?? "";
  return isIP(ip) === 0 ? null : ip;
}

function isPrivate(ip: string): boolean {
  return (
    /^(127\.|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.)/.test(ip) ||
    /^(::1$|f[cd][0-9a-f]{2}:|fe[89ab][0-9a-f]:)/i.test(ip)
  );
}
