/**
 * Stateful Bun.serve mock HTTP server used by the chaos and OAuth test suites.
 *
 * Every request is recorded and answered by the next scripted responder, so a
 * single test can model a server whose behaviour changes per request (429 with
 * `Retry-After`, 502/503/504, hangs, malformed JSON, empty 204).
 */

/** One request observed by the mock server. */
export interface RecordedRequest {
  readonly method: string;
  readonly url: URL;
  readonly headers: Headers;
  readonly body: string | null;
}

/** Answers one request; `hit` is the 1-based request counter. */
export type Responder = (request: RecordedRequest, hit: number) => Response | Promise<Response>;

/** Handle on a running mock server. */
export interface MockServer {
  readonly baseUrl: string;
  readonly requests: RecordedRequest[];
  /** Replace the responder queue for the next requests. */
  script(...responders: Responder[]): void;
  /** A responder that never answers (for timeout tests). */
  hang(): Responder;
  /** Stop the server and close every open connection. */
  stop(): void;
}

/** JSON response helper. */
export function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

/** Plain-text response helper. */
export function text(body: string, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(body, { status, headers: { "Content-Type": "text/plain", ...headers } });
}

/** Empty response helper (204, 200 without a body, ...). */
export function empty(status: number): Response {
  return new Response(null, { status });
}

/** Start a mock server on a random local port. */
export function createMockServer(fallback: Responder = () => json({ value: [] })): MockServer {
  const requests: RecordedRequest[] = [];
  let queue: Responder[] = [];
  const defaultResponder: Responder = fallback;

  const server = Bun.serve({
    port: 0,
    async fetch(request: Request): Promise<Response> {
      const url = new URL(request.url);
      const body = request.method === "GET" || request.method === "HEAD" ? null : await request.text();
      const recorded: RecordedRequest = { method: request.method, url, headers: request.headers, body };
      requests.push(recorded);
      const responder = queue.shift() ?? defaultResponder;
      return responder(recorded, requests.length);
    },
  });

  return {
    baseUrl: server.url.origin,
    requests,
    script: (...responders: Responder[]) => {
      queue = [...responders];
    },
    hang: () => () => new Promise<Response>(() => {}),
    stop: () => {
      server.stop(true);
    },
  };
}
