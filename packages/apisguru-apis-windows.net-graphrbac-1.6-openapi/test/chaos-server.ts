import { GraphClient, type ClientOptions } from "../src/client";

/** Tenant used by every chaos test. */
export const TENANT = "contoso.onmicrosoft.com";

/** One scripted response of the stateful chaos mock server. */
export type ChaosResponse =
  | { kind: "json"; status: number; body: unknown; headers?: Record<string, string> }
  | { kind: "raw"; status: number; body: string; headers?: Record<string, string> }
  | { kind: "empty"; status: number }
  | { kind: "hang" };

/** One request observed by the chaos server. */
export interface Hit {
  readonly method: string;
  readonly path: string;
  readonly search: string;
  readonly body: string | null;
  readonly auth: string | null;
}

/** Mutable per-server state: a queue of scripted responses plus a fallback. */
export interface ChaosState {
  queue: ChaosResponse[];
  fallback: ChaosResponse;
  hits: Hit[];
}

/** Handle returned by {@link startChaosServer}. */
export interface ChaosHandle {
  readonly baseUrl: string;
  readonly state: ChaosState;
  reset: () => void;
  stop: () => void;
}

/** Scripted JSON response. */
export function json(body: unknown, status = 200, headers?: Record<string, string>): ChaosResponse {
  return { kind: "json", status, body, headers };
}

/** Scripted raw-text response (used for malformed payloads). */
export function raw(body: string, status = 200, headers?: Record<string, string>): ChaosResponse {
  return { kind: "raw", status, body, headers };
}

/** Scripted empty response (204 or 200 with no body). */
export function empty(status = 204): ChaosResponse {
  return { kind: "empty", status };
}

/** Scripted response that never answers until the client aborts. */
export const hang: ChaosResponse = { kind: "hang" };

/**
 * Start a stateful mock HTTP server on a random port.
 *
 * Each request pops the next scripted response from the queue, falling back to
 * `state.fallback` once the queue is empty, so behaviour changes per request.
 */
export function startChaosServer(): ChaosHandle {
  const state: ChaosState = {
    queue: [],
    fallback: json({ value: [] }),
    hits: [],
  };

  const server = Bun.serve({
    port: 0,
    async fetch(req: Request): Promise<Response> {
      const url = new URL(req.url);
      const body = req.method === "GET" || req.method === "DELETE" ? null : await req.text();
      state.hits.push({
        method: req.method,
        path: url.pathname,
        search: url.search,
        body,
        auth: req.headers.get("authorization"),
      });
      const next = state.queue.shift() ?? state.fallback;
      switch (next.kind) {
        case "json":
          return new Response(JSON.stringify(next.body), {
            status: next.status,
            headers: { "Content-Type": "application/json", ...next.headers },
          });
        case "raw":
          return new Response(next.body, { status: next.status, headers: next.headers });
        case "empty":
          return new Response(null, { status: next.status });
        case "hang":
          return new Promise<Response>((resolve) => {
            const timer = setTimeout(() => resolve(new Response("late", { status: 200 })), 5_000);
            req.signal.addEventListener(
              "abort",
              () => {
                clearTimeout(timer);
                resolve(new Response("aborted", { status: 200 }));
              },
              { once: true }
            );
          });
      }
    },
  });

  return {
    baseUrl: `http://127.0.0.1:${server.port}`,
    state,
    reset: () => {
      state.queue = [];
      state.fallback = json({ value: [] });
      state.hits = [];
    },
    stop: () => {
      server.stop(true);
    },
  };
}

/** Build a client pointed at the chaos server with fast, deterministic defaults. */
export function makeClient(chaos: ChaosHandle, overrides: Partial<ClientOptions> = {}): GraphClient {
  return new GraphClient({
    baseUrl: chaos.baseUrl,
    tenantId: TENANT,
    maxRetries: 0,
    baseDelayMs: 5,
    timeoutMs: 1_000,
    ...overrides,
  });
}

/** Poll until `predicate` is true, failing after `timeoutMs`. */
export async function waitFor(predicate: () => boolean, timeoutMs = 2_000): Promise<void> {
  const started = performance.now();
  while (!predicate()) {
    if (performance.now() - started > timeoutMs) {
      throw new Error("waitFor timed out");
    }
    await new Promise((resolve) => setTimeout(resolve, 5));
  }
}
