/**
 * Stateful local HTTP mock used by the chaos and OAuth race suites.
 *
 * Every request is recorded and handed to a responder that can inspect the
 * call number, so a single server can replay a whole sequence of behaviours
 * (429 with Retry-After, 502/503/504 outages, hangs, malformed JSON, empty
 * 204 responses ...) exactly like a flaky upstream API.
 */

/** One request observed by the mock server. */
export interface RecordedRequest {
  readonly method: string;
  readonly path: string;
  readonly search: string;
  readonly headers: Headers;
  readonly body: string | null;
}

/** Per-call responder; `call` is 1-based. */
export type Responder = (request: Request, call: number) => Response | Promise<Response>;

/** A running mock server bound to an ephemeral port. */
export interface MockServer {
  readonly url: string;
  readonly calls: RecordedRequest[];
  stop(): void;
}

/** Build a JSON response with optional extra headers. */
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

/** Start a mock server whose behaviour is driven by `responder`. */
export function startMockServer(responder: Responder): MockServer {
  const calls: RecordedRequest[] = [];
  const server = Bun.serve({
    port: 0,
    fetch: async (request: Request): Promise<Response> => {
      const url = new URL(request.url);
      const body = request.body === null ? null : await new Response(request.body).text();
      calls.push({
        method: request.method,
        path: url.pathname,
        search: url.search,
        headers: request.headers,
        body,
      });
      return responder(request, calls.length);
    },
  });
  return {
    url: server.url.toString().replace(/\/$/, ""),
    calls,
    stop: () => {
      server.stop(true);
    },
  };
}

/** Run `fn` against a fresh mock server and always shut the server down. */
export async function withServer<T>(
  responder: Responder,
  fn: (server: MockServer) => Promise<T>
): Promise<T> {
  const server = startMockServer(responder);
  try {
    return await fn(server);
  } finally {
    server.stop();
  }
}

/** A responder that never answers, used to exercise client timeouts. */
export function hang(): Promise<Response> {
  return new Promise<Response>(() => {
    // Intentionally never settles; the client must abort the request itself.
  });
}
