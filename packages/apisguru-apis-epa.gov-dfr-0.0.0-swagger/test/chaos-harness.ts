/**
 * Stateful local chaos server used by the chaos and OAuth race suites.
 *
 * Every request is recorded, so a test can assert how many attempts the SDK
 * made, what it sent, and in which order. Behaviour is supplied per test as a
 * handler that may switch on the request index, the path or the query string.
 */

/** One request observed by the chaos server. */
export interface ChaosRequest {
  readonly method: string;
  readonly path: string;
  readonly query: URLSearchParams;
  readonly headers: Headers;
  readonly body: string;
}

/** Handler deciding the response of request number `index` (0-based). */
export type ChaosHandler = (request: ChaosRequest, index: number) => Response | Promise<Response>;

/** Running chaos server. */
export interface ChaosServer {
  readonly baseUrl: string;
  readonly requests: ChaosRequest[];
  /** Requests that targeted `path`. */
  matching(path: string): ChaosRequest[];
  stop(): void;
}

/** Start a chaos server on a random loopback port. */
export function startChaosServer(handler: ChaosHandler): ChaosServer {
  const requests: ChaosRequest[] = [];
  const server = Bun.serve({
    port: 0,
    fetch: async (incoming) => {
      const url = new URL(incoming.url);
      const record: ChaosRequest = {
        method: incoming.method,
        path: url.pathname,
        query: url.searchParams,
        headers: incoming.headers,
        body: await incoming.text(),
      };
      requests.push(record);
      return handler(record, requests.length - 1);
    },
  });
  return {
    baseUrl: `http://127.0.0.1:${server.port}`,
    requests,
    matching: (path) => requests.filter((request) => request.path === path),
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

/** Plain text response helper. */
export function text(body: string, status = 200, contentType = "text/csv"): Response {
  return new Response(body, { status, headers: { "Content-Type": contentType } });
}

/** Empty body response helper (204 has no payload by definition). */
export function empty(status = 204): Response {
  return new Response(null, { status });
}

/** Resolve after `ms` milliseconds. */
export function delay(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/** Status sequence helper: replies with `statuses[index]` until exhausted, then `fallback`. */
export function sequence(
  statuses: readonly number[],
  fallback: () => Response,
  headers: Record<string, string> = {}
): ChaosHandler {
  return (_request, index) => {
    const status = statuses[index];
    return status === undefined ? fallback() : json({ error: `chaos ${status}`, attempt: index + 1 }, status, headers);
  };
}

/** Per-path status sequence: each path gets `statuses` in order, then `fallback`. */
export function perPathSequence(
  statuses: readonly number[],
  fallback: () => Response,
  headers: Record<string, string> = {}
): ChaosHandler {
  const seen = new Map<string, number>();
  return (request) => {
    const index = seen.get(request.path) ?? 0;
    seen.set(request.path, index + 1);
    const status = statuses[index];
    return status === undefined ? fallback() : json({ error: `chaos ${status}`, attempt: index + 1 }, status, headers);
  };
}
