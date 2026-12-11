/**
 * Shared helpers for the stateful chaos mock suites.
 *
 * Every chaos test runs against a real local `Bun.serve` instance so the
 * client exercises real HTTP semantics (status codes, headers, aborted
 * sockets, empty bodies) instead of a stubbed fetch.
 */

/** One request handler of the chaos server, `index` starts at 1. */
export type ChaosHandler = (request: Request, index: number) => Response | Promise<Response>;

/** Snapshot of a received request, taken before the handler runs. */
export interface RecordedRequest {
  readonly url: string;
  readonly method: string;
  readonly headers: Headers;
}

/** Handle of a running chaos server. */
export interface ChaosServer {
  /** Origin of the server, e.g. `http://127.0.0.1:53211`. */
  readonly baseUrl: string;
  /** Every request received so far, in order. */
  readonly requests: readonly RecordedRequest[];
  /** Number of requests received so far. */
  count(): number;
  /** Stops the server and closes open connections. */
  stop(): void;
}

/** Starts a chaos server bound to an ephemeral localhost port. */
export function serve(handler: ChaosHandler): ChaosServer {
  const requests: RecordedRequest[] = [];
  const server = Bun.serve({
    port: 0,
    hostname: "127.0.0.1",
    fetch: async (request: Request) => {
      requests.push({ url: request.url, method: request.method, headers: new Headers(request.headers) });
      return handler(request, requests.length);
    },
  });
  return {
    baseUrl: `http://127.0.0.1:${server.port}`,
    requests,
    count: () => requests.length,
    stop: () => {
      server.stop(true);
    },
  };
}

/** Runs `body` against a fresh chaos server and always stops it afterwards. */
export async function usingServer<T>(
  handler: ChaosHandler,
  body: (server: ChaosServer) => Promise<T>
): Promise<T> {
  const server = serve(handler);
  try {
    return await body(server);
  } finally {
    server.stop();
  }
}

/** JSON response with the content type the SDK expects. */
export function jsonResponse(
  body: unknown,
  status = 200,
  headers: Record<string, string> = {}
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

/** Empty response, like the 204 answers of the write endpoints. */
export function emptyResponse(status = 204): Response {
  return new Response(null, { status });
}

/** Awaitable delay used by stateful handlers and token providers. */
export function delay(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/** Reads the JSON body of a request received by a chaos server. */
export async function readJsonBody(request: Request): Promise<Record<string, unknown>> {
  const parsed = (await request.json()) as Record<string, unknown>;
  return parsed;
}
