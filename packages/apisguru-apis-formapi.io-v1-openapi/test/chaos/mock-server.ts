/**
 * Stateful chaos mock HTTP server for the DocSpring SDK.
 *
 * Behaviour is a pure function of the request count per route, so tests stay
 * deterministic while still exercising real 429/502/503/504, hang, malformed
 * JSON, empty 204 and OAuth-refresh race paths over a real HTTP socket.
 */
import type { FetchLike, TokenProvider } from "../../src/client";

/** One scripted response the mock can produce. */
export type ChaosResponse =
  | {
      readonly kind: "json";
      readonly status: number;
      readonly body: unknown;
      readonly headers?: Record<string, string>;
    }
  | {
      readonly kind: "raw";
      readonly status: number;
      readonly body: string;
      readonly headers?: Record<string, string>;
    }
  | { readonly kind: "empty"; readonly status: number; readonly headers?: Record<string, string> }
  | { readonly kind: "hang"; readonly headers?: Record<string, string> };

/** Recorded request, useful for asserting retry counts and headers. */
export interface RecordedRequest {
  readonly method: string;
  readonly url: string;
  readonly pathname: string;
  readonly search: string;
  readonly headers: Headers;
  readonly body: string | undefined;
}

/** A running chaos mock. */
export interface ChaosServer {
  readonly baseUrl: string;
  readonly requests: RecordedRequest[];
  readonly tokenRequests: () => number;
  readonly stop: () => void;
  readonly reset: () => void;
}

/** Scripted token endpoint behaviour used by the OAuth race tests. */
export interface TokenScript {
  /** Delay in milliseconds before the token response is handed back. */
  readonly delayMs: number;
}

/** True when a request path targets the mock token endpoint. */
export function isTokenPath(pathname: string): boolean {
  return pathname.endsWith("/oauth/token");
}

/**
 * Build a chaos mock whose per-route behaviour cycles through the script.
 *
 * `script` is invoked with the recorded request and the 1-based call number for
 * that route; returning `undefined` emits `{ status: "success" }`.
 */
export function startChaosServer(
  script: (request: RecordedRequest, call: number) => ChaosResponse | undefined
): ChaosServer {
  const requests: RecordedRequest[] = [];
  const counts = new Map<string, number>();
  let tokenRequests = 0;
  const pendingTimers = new Set<ReturnType<typeof setTimeout>>();

  const server = Bun.serve({
    port: 0,
    async fetch(request) {
      const url = new URL(request.url);
      const body =
        request.method === "GET" || request.method === "HEAD" ? undefined : await request.text();
      const recorded: RecordedRequest = {
        method: request.method,
        url: url.toString(),
        pathname: url.pathname,
        search: url.search,
        headers: new Headers(request.headers),
        body,
      };
      requests.push(recorded);
      if (isTokenPath(url.pathname)) {
        tokenRequests += 1;
      }
      const routeKey = `${request.method} ${url.pathname}`;
      const call = (counts.get(routeKey) ?? 0) + 1;
      counts.set(routeKey, call);
      const planned: ChaosResponse = script(recorded, call) ?? {
        kind: "json",
        status: 200,
        body: { status: "success" },
      };
      const headers = new Headers(planned.headers ?? {});
      switch (planned.kind) {
        case "hang":
          await new Promise<void>((resolve) => {
            const timer = setTimeout(() => {
              pendingTimers.delete(timer);
              resolve();
            }, 60_000);
            pendingTimers.add(timer);
            request.signal.addEventListener("abort", () => {
              clearTimeout(timer);
              pendingTimers.delete(timer);
              resolve();
            });
          });
          return new Response("{}", { status: 200, headers });
        case "empty":
          return new Response(null, { status: planned.status, headers });
        case "raw":
          return new Response(planned.body, { status: planned.status, headers });
        case "json":
        default:
          headers.set("Content-Type", "application/json");
          return new Response(JSON.stringify(planned.body), { status: planned.status, headers });
      }
    },
  });

  return {
    baseUrl: `http://127.0.0.1:${server.port}/api/v1`,
    requests,
    tokenRequests: () => tokenRequests,
    stop: () => {
      for (const timer of pendingTimers) {
        clearTimeout(timer);
      }
      server.stop(true);
    },
    reset: () => {
      requests.length = 0;
      counts.clear();
      tokenRequests = 0;
    },
  };
}

/**
 * Single-flight OAuth token provider backed by a real mock token endpoint.
 *
 * It collapses an in-flight refresh, which is exactly the contract the SDK
 * client relies on: the SDK must additionally guarantee that no burst of
 * concurrent callers ever observes two tokens at once.
 */
export function createChaosTokenProvider(
  baseUrl: string,
  fetchImpl: FetchLike,
  script: TokenScript = { delayMs: 15 }
): TokenProvider & { readonly refreshes: () => number } {
  let refreshes = 0;
  let inFlight: Promise<string> | null = null;
  return {
    refreshes: () => refreshes,
    getToken: () => {
      if (inFlight !== null) {
        return inFlight;
      }
      refreshes += 1;
      const issued = refreshes;
      const next = (async (): Promise<string> => {
        try {
          const response = await fetchImpl(`${baseUrl}/oauth/token`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ grant_type: "client_credentials" }),
          });
          await response.text();
          await new Promise<void>((resolve) => {
            setTimeout(resolve, script.delayMs);
          });
          return `tok_chaos_${issued}_${Math.random().toString(36).slice(2, 8)}`;
        } finally {
          inFlight = null;
        }
      })();
      inFlight = next;
      return next;
    },
  };
}
