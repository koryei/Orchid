/**
 * Stateful chaos mock HTTP layer shared by the chaos suites.
 *
 * Every route keeps its own state, so the behaviour of a response depends on
 * how many times it was hit instead of a fixed status code: 429 with
 * `Retry-After`, transient 502/503/504 outages, a hanging response for timeout
 * tests, malformed JSON, an empty 204, and an OAuth endpoint that rotates the
 * bearer token (returning 401 for the stale one).
 */
import type { FetchLike } from "../../src/client";

/** One recorded request. */
export interface RecordedRequest {
  readonly url: URL;
  readonly method: string;
  readonly headers: Headers;
  readonly body: string | null;
  readonly signal: AbortSignal | undefined;
  readonly at: number;
}

/** Answers one request; `attempt` is 1-based per URL pathname. */
export type RouteHandler = (
  request: RecordedRequest,
  attempt: number
) => Response | Promise<Response>;

/** Stateful mock server. */
export interface ChaosServer {
  readonly fetch: FetchLike;
  readonly requests: RecordedRequest[];
  /** Requests recorded for one pathname. */
  hits(pathname: string): number;
  /** Register the behaviour of one pathname. */
  route(pathname: string, handler: RouteHandler): void;
  /** Drop every recorded request and route (state reset between tests). */
  reset(): void;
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

/** Raw text response helper. */
export function textResponse(
  body: string,
  status = 200,
  headers: Record<string, string> = {}
): Response {
  return new Response(body, { status, headers });
}

/** Empty response helper (204 style, no payload). */
export function emptyResponse(status = 204): Response {
  return new Response(null, { status });
}

/** Build a fresh stateful mock server. */
export function createChaosServer(): ChaosServer {
  const requests: RecordedRequest[] = [];
  const routes = new Map<string, RouteHandler>();
  const counts = new Map<string, number>();

  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const request: RecordedRequest = {
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : null,
      signal: init?.signal ?? undefined,
      at: Date.now(),
    };
    requests.push(request);
    const attempt = (counts.get(url.pathname) ?? 0) + 1;
    counts.set(url.pathname, attempt);
    const handler = routes.get(url.pathname) ?? (() => jsonResponse({ value: [] }));
    return handler(request, attempt);
  };

  return {
    fetch: fetchImpl,
    requests,
    hits: (pathname) => counts.get(pathname) ?? 0,
    route: (pathname, handler) => {
      routes.set(pathname, handler);
    },
    reset: () => {
      requests.length = 0;
      routes.clear();
      counts.clear();
    },
  };
}

/**
 * A hanging route: it never answers on its own and only rejects once the
 * request signal aborts, exactly like a real fetch would.
 */
export function hangUntilAborted(): RouteHandler {
  return (request) =>
    new Promise<Response>((_resolve, reject) => {
      const signal = request.signal;
      if (signal === undefined) {
        return;
      }
      if (signal.aborted) {
        reject(new Error("aborted"));
        return;
      }
      signal.addEventListener("abort", () => reject(new Error("aborted")), { once: true });
    });
}

/** A route that succeeds only after `failures` transient errors. */
export function flakyRoute(
  failures: number,
  status: number,
  headers: Record<string, string> = {}
): RouteHandler {
  return (_request, attempt) =>
    attempt <= failures
      ? jsonResponse({ error: { code: `Transient-${status}` } }, status, headers)
      : jsonResponse({ value: [{ name: "recovered" }] });
}
