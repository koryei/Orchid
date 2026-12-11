import { OrchidClient, type ClientOptions } from "../src/client";

/** One request observed by the stateful mock server. */
export interface ObservedCall {
  readonly method: string;
  readonly path: string;
  readonly headers: Headers;
  readonly body: string;
}

/** Handle on the local stateful mock HTTP server. */
export interface MockServer {
  readonly url: string;
  readonly calls: ObservedCall[];
  stop(): void;
}

/**
 * Start a real `Bun.serve` mock whose behaviour can change per request.
 *
 * The handler receives the request and the 1-based call index so it can return
 * 429 with `Retry-After`, transient 502/503/504, a slow hang, malformed JSON or
 * an empty 204 on exactly the calls it wants to.
 */
export function startMockServer(
  handler: (request: Request, call: number) => Response | Promise<Response>
): MockServer {
  const calls: ObservedCall[] = [];
  const server = Bun.serve({
    port: 0,
    fetch: async (request) => {
      const body = await request.text();
      calls.push({
        method: request.method,
        path: new URL(request.url).pathname,
        headers: new Headers(request.headers),
        body,
      });
      return handler(request, calls.length);
    },
  });
  return {
    url: `http://127.0.0.1:${server.port}`,
    calls,
    stop: () => {
      server.stop(true);
    },
  };
}

/** Build a client pointed at the mock server. */
export function mockClient(url: string, options: Partial<ClientOptions> = {}): OrchidClient {
  return new OrchidClient({ baseUrl: url, maxRetries: 2, baseDelayMs: 1, maxDelayMs: 50, ...options });
}

/** JSON response helper. */
export function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

/** Resolve after `ms` milliseconds. */
export function wait(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}
