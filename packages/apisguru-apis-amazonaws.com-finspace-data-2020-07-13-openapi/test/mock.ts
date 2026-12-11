/**
 * Stateful local HTTP mock used by the chaos suites.
 *
 * A real `Bun.serve` server answers on an ephemeral port so the SDK talks to
 * it through the ordinary `fetch` transport. Its behaviour changes per
 * request: a script of steps is consumed in order (429 with `Retry-After`,
 * 502/503/504 outages, hangs, malformed JSON, empty 204s), and the default
 * answer is a plain 200 JSON object once the script is exhausted. The OAuth
 * token endpoint is stateful too, counting refreshes so single-flight races
 * can be asserted exactly.
 */

/** One request seen by the mock server. */
export interface RecordedRequest {
  readonly method: string;
  readonly path: string;
  readonly search: string;
  readonly auth: string | null;
  readonly body: string | undefined;
}

/** One scripted response, consumed by a single request. */
export type Step = () => Response | Promise<Response>;

/** Mutable state shared between a test and the running server. */
export interface MockState {
  script: Step[];
  requests: RecordedRequest[];
  tokenRequests: number;
  tokenDelayMs: number;
  tokenFailures: number;
}

/** Handle to a running mock server. */
export interface MockServer {
  readonly baseUrl: string;
  readonly state: MockState;
  readonly stop: () => void;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/** JSON response with the matching content type. */
export function jsonResponse(body: unknown, init: ResponseInit = {}): Response {
  const headers = new Headers(init.headers);
  headers.set("Content-Type", "application/json");
  return new Response(JSON.stringify(body), { ...init, headers });
}

/** Starts the mock server on an ephemeral port. */
export function startMock(): MockServer {
  const state: MockState = {
    script: [],
    requests: [],
    tokenRequests: 0,
    tokenDelayMs: 0,
    tokenFailures: 0,
  };

  const server = Bun.serve({
    port: 0,
    async fetch(request: Request): Promise<Response> {
      const url = new URL(request.url);
      const body = request.method === "GET" || request.method === "DELETE" ? undefined : await request.text();
      state.requests.push({
        method: request.method,
        path: url.pathname,
        search: url.search,
        auth: request.headers.get("Authorization"),
        body,
      });

      if (url.pathname === "/oauth/token") {
        state.tokenRequests += 1;
        const issued = state.tokenRequests;
        if (state.tokenDelayMs > 0) await sleep(state.tokenDelayMs);
        if (state.tokenFailures > 0) {
          state.tokenFailures -= 1;
          return jsonResponse({ message: "refresh failed" }, { status: 503 });
        }
        return jsonResponse({ accessToken: `token-${issued}` });
      }

      const step = state.script.shift();
      if (step !== undefined) return step();
      return jsonResponse({ ok: true, path: url.pathname });
    },
  });

  return {
    baseUrl: `http://127.0.0.1:${server.port}`,
    state,
    stop: () => {
      server.stop(true);
    },
  };
}

/** Clears the script, the recorded requests and the token counters. */
export function resetMock(state: MockState): void {
  state.script = [];
  state.requests = [];
  state.tokenRequests = 0;
  state.tokenDelayMs = 0;
  state.tokenFailures = 0;
}

/** A plain status response with a JSON body. */
export function statusStep(
  code: number,
  body: unknown = { message: `status ${code}` },
  headers: Record<string, string> = {}
): Step {
  return () => jsonResponse(body, { status: code, headers });
}

/** A retryable status carrying a `Retry-After` header. */
export function retryAfterStep(code: number, seconds: string): Step {
  return () => new Response("slow down", { status: code, headers: { "Retry-After": seconds } });
}

/** A raw text response, for malformed payloads. */
export function rawStep(body: string, init: ResponseInit = {}): Step {
  return () => new Response(body, init);
}

/** An empty 204 response. */
export function emptyStep(): Step {
  return () => new Response(null, { status: 204 });
}

/** A response that arrives only after `ms` milliseconds. */
export function hangStep(ms: number): Step {
  return () =>
    new Promise<Response>((resolve) => {
      setTimeout(() => {
        resolve(jsonResponse({ late: true }));
      }, ms);
    });
}
