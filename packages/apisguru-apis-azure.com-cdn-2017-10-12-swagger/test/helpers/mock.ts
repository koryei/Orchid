import { OrchidClient, type ClientOptions } from "../../src/client";

/** Per-request behaviour of the stateful mock server. */
export type MockHandler = (request: Request, call: number) => Response | Promise<Response>;

/** A running local mock server whose handler sees every request in order. */
export interface MockServer {
  readonly url: string;
  readonly calls: () => number;
  readonly stop: () => void;
}

/**
 * Start a real HTTP server on an ephemeral port. The handler is invoked with
 * the 1-based request counter, so a test can script a different response for
 * every request (429, 502, a hang, malformed JSON, an empty 204, ...).
 */
export function startMock(handler: MockHandler): MockServer {
  let count = 0;
  const server = Bun.serve({
    port: 0,
    hostname: "127.0.0.1",
    fetch: async (request) => {
      count += 1;
      return handler(request, count);
    },
  });
  return {
    url: `http://127.0.0.1:${server.port}`,
    calls: () => count,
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

/** Bodyless response (204, 202, 304, ...). */
export function empty(status: number): Response {
  return new Response(null, { status });
}

/** Plain-text response used for non-JSON upstream failures. */
export function text(body: string, status = 200): Response {
  return new Response(body, { status, headers: { "Content-Type": "text/plain" } });
}

/** Client pointed at the mock server with fast retry settings by default. */
export function clientFor(mock: MockServer, options: ClientOptions = {}): OrchidClient {
  return new OrchidClient({ baseUrl: mock.url, maxRetries: 0, baseDelayMs: 1, ...options });
}

/** Await a real timer. */
export function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Parameters addressing one CDN profile. */
export const PROFILE_PARAMS = {
  subscriptionId: "sub",
  resourceGroupName: "RG",
  profileName: "profile1",
};
