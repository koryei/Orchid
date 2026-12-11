/**
 * Stateful mock HTTP server used by the chaos suites.
 *
 * Every request is recorded and handed to a mutable handler, so a test can
 * change the server behaviour between calls (429 with Retry-After, 502/503/504,
 * hangs, malformed JSON, empty 204, ...).
 */

/** One request observed by the mock server. */
export interface ChaosRequest {
  readonly method: string;
  readonly path: string;
  readonly query: URLSearchParams;
  readonly headers: Headers;
  readonly body: string | undefined;
}

/** Handler signature; `call` is 1-based and increments per request. */
export type ChaosHandler = (
  request: Request,
  call: number,
  recorded: ChaosRequest
) => Response | Promise<Response>;

/** Running mock server with a swappable handler. */
export interface ChaosServer {
  readonly baseUrl: string;
  readonly requests: ChaosRequest[];
  handler: ChaosHandler;
  stop(): void;
}

/** Start a mock HTTP server on a random local port. */
export function startChaosServer(handler: ChaosHandler): ChaosServer {
  const requests: ChaosRequest[] = [];
  const state: ChaosServer = {
    baseUrl: "",
    requests,
    handler,
    stop: () => undefined,
  };
  const server = Bun.serve({
    port: 0,
    async fetch(request: Request): Promise<Response> {
      const url = new URL(request.url);
      const body =
        request.method === "GET" || request.method === "HEAD" ? undefined : await request.text();
      const recorded: ChaosRequest = {
        method: request.method,
        path: url.pathname,
        query: url.searchParams,
        headers: request.headers,
        body,
      };
      requests.push(recorded);
      return state.handler(request, requests.length, recorded);
    },
  });
  return {
    baseUrl: server.url.origin,
    requests,
    get handler(): ChaosHandler {
      return state.handler;
    },
    set handler(next: ChaosHandler) {
      state.handler = next;
    },
    stop(): void {
      server.stop(true);
    },
  };
}

/** JSON response helper. */
export function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

/** Handler that never answers until the client aborts or the fallback fires. */
export function hangUntilAborted(request: Request, fallbackMs = 250): Promise<Response> {
  return new Promise<Response>((resolve) => {
    const timer = setTimeout(() => resolve(json({ late: true })), fallbackMs);
    request.signal.addEventListener(
      "abort",
      () => {
        clearTimeout(timer);
        resolve(new Response(null, { status: 499 }));
      },
      { once: true }
    );
  });
}
