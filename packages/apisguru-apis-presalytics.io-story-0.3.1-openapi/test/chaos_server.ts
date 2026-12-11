/**
 * Stateful Bun.serve mock used by the chaos suites.
 *
 * The handler sees every request (in order) and can return a different
 * response per call: rate limits, transient outages, hangs, malformed
 * payloads or empty bodies.
 */

/** One request observed by the mock, in arrival order. */
export interface RecordedRequest {
  readonly method: string;
  readonly path: string;
  readonly query: string;
  readonly body: string | null;
  readonly authorization: string | null;
}

/** Behaviour of the mock; `count` is the 1-based request index. */
export type MockHandler = (request: Request, url: URL, count: number) => Response | Promise<Response>;

/** A running mock server bound to an ephemeral port. */
export interface MockServer {
  readonly baseUrl: string;
  readonly requests: RecordedRequest[];
  stop(): void;
}

/** JSON response with the content type the SDK expects. */
export function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

/** Start a mock server whose behaviour changes per request. */
export function startMockServer(handler: MockHandler): MockServer {
  const requests: RecordedRequest[] = [];
  const server = Bun.serve({
    port: 0,
    fetch: async (request: Request): Promise<Response> => {
      const url = new URL(request.url);
      const body = request.method === "GET" || request.method === "HEAD" ? null : await request.text();
      requests.push({
        method: request.method,
        path: url.pathname,
        query: url.search,
        body,
        authorization: request.headers.get("authorization"),
      });
      return handler(request, url, requests.length);
    },
  });
  return {
    baseUrl: `http://127.0.0.1:${server.port}/story`,
    requests,
    stop: () => {
      server.stop(true);
    },
  };
}
