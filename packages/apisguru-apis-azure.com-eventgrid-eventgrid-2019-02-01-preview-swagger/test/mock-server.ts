/** Shared stateful mock HTTP server used by the chaos and OAuth race suites. */

/** Recorded request as seen by the mock server. */
export interface Hit {
  readonly method: string;
  readonly path: string;
  readonly query: string;
  readonly authorization: string | null;
  readonly body: string | null;
}

/** Behaviour of the stateful mock for one request. */
export type Behaviour = (hit: Hit, index: number) => Response | Promise<Response>;

/** Stateful Bun.serve mock whose behaviour changes per request. */
export interface MockServer {
  readonly baseUrl: string;
  readonly hits: Hit[];
  setBehaviour(next: Behaviour): void;
  stop(): void;
}

/** A Response carrying JSON. */
export function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

/** Start a local Bun.serve mock with a swappable per-request behaviour. */
export function startMock(initial: Behaviour): MockServer {
  const hits: Hit[] = [];
  let behaviour: Behaviour = initial;
  const server = Bun.serve({
    port: 0,
    fetch: async (request: Request): Promise<Response> => {
      const url = new URL(request.url);
      const hit: Hit = {
        method: request.method,
        path: url.pathname,
        query: url.search,
        authorization: request.headers.get("authorization"),
        body: request.method === "GET" || request.method === "DELETE" ? null : await request.text(),
      };
      hits.push(hit);
      return behaviour(hit, hits.length);
    },
  });
  return {
    baseUrl: `http://127.0.0.1:${server.port}`,
    hits,
    setBehaviour: (next: Behaviour): void => {
      behaviour = next;
    },
    stop: (): void => {
      server.stop(true);
    },
  };
}
