import type { FetchLike } from "../src/client";

/** Request log entry recorded by the stateful mock server. */
export interface RequestLogEntry {
  readonly method: string;
  readonly path: string;
  readonly query: string;
  readonly headers: Headers;
  readonly body: string | undefined;
}

/** Per-request behaviour of the mock server: `hit` is 1-based. */
export type MockHandler = (req: Request, hit: number) => Response | Promise<Response>;

/** A running Bun HTTP server with stateful behaviour. */
export interface MockServer {
  readonly baseUrl: string;
  hits(): number;
  requests(): readonly RequestLogEntry[];
  stop(): void;
}

/** JSON response helper. */
export function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

/** Bodyless response helper (204 by default). */
export function empty(status = 204): Response {
  return new Response(null, { status });
}

/** Raw text response helper. */
export function raw(body: string, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(body, { status, headers });
}

/** Promise-based sleep. */
export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/** Start a stateful mock server on an ephemeral port. */
export function startMock(handler: MockHandler): MockServer {
  let hitCount = 0;
  const log: RequestLogEntry[] = [];
  const server = Bun.serve({
    port: 0,
    fetch: async (req: Request) => {
      hitCount += 1;
      const url = new URL(req.url);
      const body = req.method === "GET" || req.method === "HEAD" ? undefined : await req.text();
      log.push({ method: req.method, path: url.pathname, query: url.search, headers: req.headers, body });
      return handler(req, hitCount);
    },
  });
  return {
    baseUrl: `http://127.0.0.1:${server.port}`,
    hits: () => hitCount,
    requests: () => log,
    stop: () => {
      server.stop(true);
    },
  };
}

/** Registry that starts mock servers and stops all of them after each test. */
export interface MockRegistry {
  mock(handler: MockHandler): MockServer;
  stopAll(): void;
}

/** Create a registry whose servers are torn down by the caller (e.g. `afterEach`). */
export function createMockRegistry(): MockRegistry {
  const servers: MockServer[] = [];
  return {
    mock: (handler) => {
      const started = startMock(handler);
      servers.push(started);
      return started;
    },
    stopAll: () => {
      while (servers.length > 0) {
        servers.pop()?.stop();
      }
    },
  };
}

/** Fetch implementation that always fails, used to prove no request is sent. */
export const forbiddenFetch: FetchLike = async () => {
  throw new Error("network must not be used");
};
