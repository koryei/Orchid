/**
 * Stateful chaos harness: a real local Bun.serve HTTP mock whose behaviour
 * changes per request (429 + Retry-After, 502/503/504, hangs, malformed JSON,
 * empty 204) plus small helpers shared by the chaos suites.
 */

/** One request as the mock server observed it. */
export interface RecordedRequest {
  readonly method: string;
  readonly path: string;
  readonly query: Record<string, string[]>;
  readonly headers: Record<string, string>;
  readonly body: string;
}

/** What the mock answers with: a real response, or a stall that never answers in time. */
export type ChaosOutcome = Response | "hang";

/** Per-request behaviour of the mock server. */
export type ChaosHandler = (
  request: RecordedRequest,
  index: number
) => ChaosOutcome | Promise<ChaosOutcome>;

/** Live mock server handle. */
export interface ChaosServer {
  readonly baseUrl: string;
  readonly requests: RecordedRequest[];
  stop(): void;
}

/** How long a "hang" response stalls before it is finally answered. */
export const HANG_MS = 150;

/** Starts a real HTTP server on a random port with the given chaos behaviour. */
export function startChaos(handler: ChaosHandler): ChaosServer {
  const requests: RecordedRequest[] = [];
  const server = Bun.serve({
    port: 0,
    fetch: async (request: Request): Promise<Response> => {
      const url = new URL(request.url);
      const query: Record<string, string[]> = {};
      url.searchParams.forEach((value, key) => {
        const bucket = query[key];
        if (bucket === undefined) {
          query[key] = [value];
        } else {
          bucket.push(value);
        }
      });
      const headers: Record<string, string> = {};
      request.headers.forEach((value, key) => {
        headers[key.toLowerCase()] = value;
      });
      const body = await request.text();
      const recorded: RecordedRequest = {
        method: request.method,
        path: url.pathname,
        query,
        headers,
        body,
      };
      requests.push(recorded);
      const outcome = await handler(recorded, requests.length - 1);
      if (outcome === "hang") {
        await new Promise<void>((resolve) => {
          setTimeout(resolve, HANG_MS);
        });
        return jsonResponse({ late: true });
      }
      // A Response body can be read once, so every request gets its own copy.
      return outcome.clone();
    },
  });
  return {
    baseUrl: `http://localhost:${server.port}`,
    requests,
    stop: () => {
      server.stop(true);
    },
  };
}

/** Runs `body` against a fresh chaos server and always shuts the server down. */
export async function withChaos<T>(
  handler: ChaosHandler,
  body: (server: ChaosServer) => Promise<T>
): Promise<T> {
  const server = startChaos(handler);
  try {
    return await body(server);
  } finally {
    server.stop();
  }
}

/** Replays `outcomes` in order, repeating the last one forever after. */
export function sequence(outcomes: readonly ChaosOutcome[]): ChaosHandler {
  const last = outcomes[outcomes.length - 1];
  if (last === undefined) {
    throw new Error("sequence needs at least one outcome");
  }
  return (_request, index) => outcomes[Math.min(index, outcomes.length - 1)] ?? last;
}

/** JSON response helper. */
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

/** Plain response helper; an empty body becomes a bodiless response. */
export function statusResponse(
  status: number,
  headers: Record<string, string> = {},
  body = ""
): Response {
  return new Response(body.length === 0 ? null : body, { status, headers });
}

/** A promise plus its settling functions. */
export interface Deferred<T> {
  readonly promise: Promise<T>;
  resolve(value: T): void;
  reject(error: unknown): void;
}

/** Creates a promise that the caller settles explicitly. */
export function deferred<T>(): Deferred<T> {
  let resolve!: (value: T) => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

/** Resolves with the rejection reason instead of throwing, so outcomes can be asserted. */
export function capture(promise: Promise<unknown>): Promise<unknown> {
  return promise.then(
    () => undefined,
    (error: unknown) => error
  );
}
