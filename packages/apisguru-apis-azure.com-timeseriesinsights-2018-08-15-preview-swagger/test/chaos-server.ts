/**
 * Stateful chaos mock HTTP server used by the chaos test suites.
 *
 * Every incoming request pops the next queued behaviour, so a single server can
 * replay 429 rate limits, transient outages, hangs, malformed payloads and
 * empty 204 responses in a deterministic order.
 */

/** Recorded request, captured before the behaviour runs. */
export interface ChaosCall {
  readonly method: string;
  readonly url: URL;
  readonly headers: Headers;
  readonly body: string | undefined;
}

/** One queued server behaviour. */
export type ChaosHandler = (request: Request, call: ChaosCall) => Response | Promise<Response>;

/** Anything that can be queued: a behaviour or a ready-made response. */
export type ChaosEntry = ChaosHandler | Response;

/** Handle returned by {@link startChaosServer}. */
export interface ChaosServer {
  readonly baseUrl: string;
  readonly calls: ChaosCall[];
  enqueue(...entries: ChaosEntry[]): void;
  reset(): void;
  stop(): void;
}

function toHandler(entry: ChaosEntry): ChaosHandler {
  return typeof entry === "function" ? entry : () => entry;
}

/** Default behaviour: an empty JSON list. */
export const emptyList: ChaosHandler = () =>
  new Response(JSON.stringify({ value: [] }), {
    headers: { "Content-Type": "application/json" },
    status: 200,
  });

/** Build a JSON response with extra headers. */
export function jsonResponse(
  body: unknown,
  status = 200,
  headers: Record<string, string> = {}
): Response {
  return new Response(JSON.stringify(body), {
    headers: { "Content-Type": "application/json", ...headers },
    status,
  });
}

/** Build a raw (possibly malformed) body response. */
export function rawResponse(text: string, status = 200): Response {
  return new Response(text, { headers: { "Content-Type": "application/json" }, status });
}

/** An empty 204 No Content response. */
export function noContent(): Response {
  return new Response(null, { status: 204 });
}

/** A behaviour that never answers, forcing the client timeout to fire. */
export const hang: ChaosHandler = () => new Promise<Response>(() => undefined);

/** Start a stateful chaos server on an ephemeral port. */
export function startChaosServer(): ChaosServer {
  const calls: ChaosCall[] = [];
  let queue: ChaosHandler[] = [];
  const server = Bun.serve({
    port: 0,
    fetch: async (request: Request): Promise<Response> => {
      const call: ChaosCall = {
        body: request.body === null ? undefined : await request.text(),
        headers: request.headers,
        method: request.method,
        url: new URL(request.url),
      };
      calls.push(call);
      const handler = queue.shift() ?? emptyList;
      return handler(request, call);
    },
  });
  const baseUrl = `http://127.0.0.1:${server.port}`;
  return {
    baseUrl,
    calls,
    enqueue: (...entries) => {
      queue.push(...entries.map(toHandler));
    },
    reset: () => {
      queue = [];
      calls.length = 0;
    },
    stop: () => {
      server.stop(true);
    },
  };
}
