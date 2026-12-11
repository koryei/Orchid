/**
 * Stateful local HTTP mock used by the chaos suites.
 *
 * Each request mutates shared state, so a test can script a sequence such as
 * `503 -> 429 -> 200` and then assert exactly how many attempts the SDK made.
 */

/** Mutable state observed and updated by a scripted responder. */
export interface ChaosState {
  hits: number;
  methods: string[];
  paths: string[];
  queries: string[];
  auth: (string | null)[];
  bodies: (string | undefined)[];
}

/** Scripted responder: receives the request and the state it already bumped. */
export type ChaosResponder = (request: Request, state: ChaosState) => Response | Promise<Response>;

/** A running mock server bound to an ephemeral loopback port. */
export interface ChaosServer {
  readonly url: string;
  readonly state: ChaosState;
  stop(): void;
}

const emptyState = (): ChaosState => ({
  hits: 0,
  methods: [],
  paths: [],
  queries: [],
  auth: [],
  bodies: [],
});

/** Start a mock server whose response depends on the request count and method. */
export function serveChaos(respond: ChaosResponder): ChaosServer {
  const state = emptyState();
  const server = Bun.serve({
    port: 0,
    fetch: async (request: Request): Promise<Response> => {
      state.hits += 1;
      const url = new URL(request.url);
      state.methods.push(request.method);
      state.paths.push(url.pathname);
      state.queries.push(url.search);
      state.auth.push(request.headers.get("Authorization"));
      state.bodies.push(request.body ? await request.text() : undefined);
      return respond(request, state);
    },
  });
  return {
    url: `http://127.0.0.1:${server.port}`,
    state,
    stop: () => {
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

/** A handler that never resolves, used to exercise the timeout path. */
export function hang(): Promise<Response> {
  return new Promise<Response>(() => {
    // Intentionally never settles: the SDK timeout must abort the request.
  });
}

/** Response body delivered as a truncated stream (JSON cut off mid-object). */
export function truncatedStream(chunks: readonly string[]): Response {
  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      for (const chunk of chunks) {
        controller.enqueue(encoder.encode(chunk));
      }
      controller.close();
    },
  });
  return new Response(stream, { status: 200, headers: { "Content-Type": "application/json" } });
}
