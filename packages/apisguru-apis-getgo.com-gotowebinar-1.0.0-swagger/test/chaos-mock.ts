/**
 * Stateful mock HTTP server shared by the chaos suites.
 *
 * Every accepted request is recorded, and the handler receives a per
 * `METHOD path` hit counter so a single route can answer differently on each
 * call (429 with `Retry-After`, 502/503/504 outages, hangs, malformed JSON,
 * empty 204 responses, expiring OAuth tokens, ...).
 */

/** One recorded request. */
export interface Hit {
  readonly path: string;
  readonly method: string;
  readonly authorization: string | null;
}

/** Response strategy of the mock, evaluated for every request. */
export type MockHandler = (req: Request, hit: number) => Response | Promise<Response>;

/** Handle on a running mock server. */
export interface MockServer {
  readonly baseUrl: string;
  readonly hits: Hit[];
  stop(): void;
}

/** Start a mock server on an ephemeral port, rooted at the GoToWebinar base path. */
export function startMock(handler: MockHandler): MockServer {
  const counters = new Map<string, number>();
  const hits: Hit[] = [];
  const server = Bun.serve({
    port: 0,
    fetch: async (req: Request): Promise<Response> => {
      const url = new URL(req.url);
      const key = `${req.method} ${url.pathname}`;
      const hit = (counters.get(key) ?? 0) + 1;
      counters.set(key, hit);
      hits.push({ path: url.pathname, method: req.method, authorization: req.headers.get("authorization") });
      return handler(req, hit);
    },
  });
  return {
    baseUrl: `http://127.0.0.1:${server.port}/G2W/rest`,
    hits,
    stop: (): void => {
      server.stop(true);
    },
  };
}

/** JSON response with optional status and extra headers. */
export function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

/** Plain text response, used for malformed or non-JSON error bodies. */
export function text(body: string, status = 200): Response {
  return new Response(body, { status, headers: { "Content-Type": "text/plain" } });
}

/** A request that never answers, used to exercise timeouts and aborts. */
export function hang(): Promise<Response> {
  return new Promise<Response>(() => undefined);
}

/** Count the hits served with one Authorization header value. */
export function countAuth(mock: MockServer, authorization: string | null): number {
  return mock.hits.filter((hit) => hit.authorization === authorization).length;
}
