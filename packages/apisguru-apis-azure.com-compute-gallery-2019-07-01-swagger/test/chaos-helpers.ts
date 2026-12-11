/**
 * Stateful local mock HTTP server used by the chaos suites.
 *
 * Each request mutates `state` before the behaviour runs, so a test can express
 * "429 on the first hit, 200 afterwards" without any global bookkeeping.
 */

/** Observable server state shared with the test body. */
export interface MockState {
  /** Number of requests received so far (1-based during a behaviour call). */
  hits: number;
  /** Raw request bodies, one entry per request. */
  bodies: string[];
  /** Authorization header values, one entry per request. */
  auth: string[];
  /** Request methods, one entry per request. */
  methods: string[];
  /** Pathnames, one entry per request. */
  paths: string[];
}

/** Handle to a running mock server. */
export interface MockServer {
  readonly baseUrl: string;
  readonly state: MockState;
  stop(): void;
}

/** Per-request behaviour of the mock server. */
export type MockBehaviour = (request: Request, state: MockState) => Response | Promise<Response>;

/** JSON response helper. */
export function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

/** Start a stateful mock server on an ephemeral port. */
export function serveMock(behaviour: MockBehaviour): MockServer {
  const state: MockState = { hits: 0, bodies: [], auth: [], methods: [], paths: [] };
  const server = Bun.serve({
    port: 0,
    async fetch(request: Request): Promise<Response> {
      state.hits += 1;
      state.bodies.push(await request.clone().text());
      state.auth.push(request.headers.get("authorization") ?? "");
      state.methods.push(request.method);
      state.paths.push(new URL(request.url).pathname);
      return behaviour(request, state);
    },
  });
  return {
    baseUrl: server.url.toString().replace(/\/$/, ""),
    state,
    stop: () => {
      server.stop(true);
    },
  };
}
