/**
 * Shared helpers for the stateful chaos HTTP mock suites.
 *
 * `startServer` boots a real local `Bun.serve` listener on an ephemeral port so
 * every chaos test exercises the SDK over an actual socket instead of a stubbed
 * fetch function. The handler receives the request and a 1-based hit counter,
 * which lets each test describe a stateful sequence (429 -> 502 -> 200).
 */

/** A running local mock server. */
export interface MockServer {
  /** Base URL, e.g. `http://127.0.0.1:54321`. */
  readonly url: string;
  /** Number of requests received so far. */
  readonly hits: () => number;
  /** Force-close the listener and any open connections. */
  readonly stop: () => void;
}

/** Handler invoked for every request; `hit` starts at 1. */
export type MockHandler = (request: Request, hit: number) => Response | Promise<Response>;

/** Start a stateful mock HTTP server on an ephemeral loopback port. */
export function startServer(handler: MockHandler): MockServer {
  let hits = 0;
  const server = Bun.serve({
    port: 0,
    hostname: "127.0.0.1",
    fetch: (request: Request): Response | Promise<Response> => {
      hits += 1;
      return handler(request, hits);
    },
  });
  return {
    url: `http://127.0.0.1:${server.port}`,
    hits: () => hits,
    stop: () => {
      server.stop(true);
    },
  };
}

/** JSON response with an optional status and extra headers. */
export function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

/** A response that never arrives, used to exercise abort/timeout handling. */
export function hang(): Promise<Response> {
  return new Promise<Response>(() => {});
}

/** Resolve after `ms` milliseconds. */
export function wait(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}
