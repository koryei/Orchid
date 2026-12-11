/**
 * Stateful mock HTTP server helpers for the chaos suites.
 *
 * Every test spins up a real `Bun.serve` listener on an ephemeral port, so the
 * SDK exercises genuine sockets, headers and aborts instead of a stub object.
 */
import type { FetchLike } from "../src/client";

/** One request observed by a mock server. */
export interface SeenRequest {
  readonly method: string;
  readonly path: string;
  readonly search: string;
  readonly authorization: string | null;
}

/** Handler invoked for each request, with the 1-based call index. */
export type Handler = (req: Request, index: number, seen: SeenRequest[]) => Response | Promise<Response>;

/** A running mock server bound to an SDK client. */
export interface MockServer {
  readonly origin: string;
  readonly fetch: FetchLike;
  readonly seen: SeenRequest[];
  stop(): void;
}

const registry: ReturnType<typeof Bun.serve>[] = [];

/** Start a mock server whose behaviour may change on every request. */
export function serveMock(handler: Handler): MockServer {
  const seen: SeenRequest[] = [];
  const server = Bun.serve({
    port: 0,
    fetch: async (req: Request) => {
      const url = new URL(req.url);
      seen.push({
        method: req.method,
        path: url.pathname,
        search: url.search,
        authorization: req.headers.get("authorization"),
      });
      return handler(req, seen.length, seen);
    },
  });
  registry.push(server);
  const fetchImpl: FetchLike = (input, init) => fetch(input, init);
  return {
    origin: server.url.origin,
    fetch: fetchImpl,
    seen,
    stop: () => server.stop(true),
  };
}

/** Stop every mock server started by a test file. */
export function stopAllMocks(): void {
  while (registry.length > 0) {
    registry.pop()?.stop(true);
  }
}

/** JSON response helper. */
export function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

/** Promise resolved after `ms` milliseconds. */
export function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Empty body response helper. */
export function empty(status: number): Response {
  return new Response(null, { status });
}
