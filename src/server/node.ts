import type { IncomingMessage, ServerResponse } from "node:http";
import { Readable } from "node:stream";
import type { FetchHandler } from "./http.js";

/** Express adds these two fields. */
type NodeRequest = IncomingMessage & { body?: unknown; originalUrl?: string };

export type NodeHandler = (
  request: IncomingMessage,
  response: ServerResponse,
  /** Called for every path outside `basePath`. Express passes it. */
  next?: () => void,
) => Promise<void>;

export function toNodeHandler(handler: FetchHandler, basePath: string): NodeHandler {
  return async (request, response, next) => {
    const path = pathOf(request).split("?")[0] ?? "";
    if (next && !path.startsWith(`${basePath}/`)) {
      next();
      return;
    }
    try {
      const result = await handler(toRequest(request), request);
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

const pathOf = (request: NodeRequest) => request.originalUrl ?? request.url ?? "/";

function toRequest(request: NodeRequest): Request {
  const headers = new Headers();
  for (const [name, value] of Object.entries(request.headers)) {
    if (value === undefined || name.startsWith(":")) continue;
    for (const entry of Array.isArray(value) ? value : [value]) headers.append(name, entry);
  }
  // Concatenation keeps a path such as `//evil.example/x` from replacing the host.
  const url = `http://${request.headers.host ?? "localhost"}${pathOf(request)}`;
  const method = request.method ?? "GET";
  if (method === "GET" || method === "HEAD") return new Request(url, { method, headers });
  // A body parser such as express.json() has already consumed the stream.
  const parsed = request.body !== undefined && request.readableEnded;
  const body = parsed ? JSON.stringify(request.body) : (Readable.toWeb(request) as ReadableStream);
  return new Request(url, { method, headers, body, duplex: "half" } as RequestInit);
}
