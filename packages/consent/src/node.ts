import type { IncomingMessage, ServerResponse } from "node:http";
import { Readable } from "node:stream";
import type { FetchHandler } from "./http.js";

/** Express adds these two fields. */
type NodeRequest = IncomingMessage & { body?: unknown; originalUrl?: string };

/** Turns the fetch-style handler into a listener for `node:http`, Express and Connect. */
export function toNodeListener(
  handler: FetchHandler,
): (request: NodeRequest, response: ServerResponse) => Promise<void> {
  return async (request, response) => {
    try {
      const result = await handler(toRequest(request));
      response.statusCode = result.status;
      for (const [name, value] of result.headers) {
        if (name !== "set-cookie") response.setHeader(name, value);
      }
      const cookies = result.headers.getSetCookie();
      if (cookies.length > 0) response.appendHeader("set-cookie", cookies);
      response.end(Buffer.from(await result.arrayBuffer()));
    } catch {
      // Only a malformed URL or Host header gets here. The handler catches its own errors.
      response.statusCode = 400;
      response.end();
    }
  };
}

function toRequest(request: NodeRequest): Request {
  const headers = new Headers();
  for (const [name, value] of Object.entries(request.headers)) {
    if (value === undefined || name.startsWith(":")) continue;
    for (const entry of Array.isArray(value) ? value : [value]) headers.append(name, entry);
  }
  // Concatenation keeps a path such as `//evil.example/x` from replacing the host.
  const url = `http://${request.headers.host ?? "localhost"}${request.originalUrl ?? request.url ?? "/"}`;
  const method = request.method ?? "GET";
  if (method === "GET" || method === "HEAD") return new Request(url, { method, headers });
  // A body parser such as express.json() has already consumed the stream.
  const parsed = request.body !== undefined && request.readableEnded;
  const body = parsed ? JSON.stringify(request.body) : (Readable.toWeb(request) as ReadableStream);
  return new Request(url, { method, headers, body, duplex: "half" } as RequestInit);
}
