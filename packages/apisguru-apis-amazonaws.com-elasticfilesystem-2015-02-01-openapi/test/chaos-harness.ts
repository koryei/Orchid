/**
 * Stateful chaos mock HTTP server shared by the chaos test suites.
 *
 * Each request pops the next planned step, so behaviour changes per request:
 * a 429 with Retry-After, transient 502/503/504 outages, a hang that only an
 * AbortController timeout can end, malformed JSON and empty 204 bodies.
 */
export type Step =
  | { kind: "ok"; status?: number; body?: unknown }
  | { kind: "status"; status: number; retryAfter?: string; body?: string }
  | { kind: "hang" }
  | { kind: "malformed" }
  | { kind: "empty"; status?: number };

/** One request observed by the chaos server. */
export interface SeenCall {
  readonly method: string;
  readonly path: string;
  readonly search: string;
  readonly authorization: string | null;
  readonly body: string;
}

/** Handle to the running chaos server and its per-test plan. */
export interface ChaosServer {
  readonly baseUrl: string;
  readonly seen: SeenCall[];
  reset(steps?: Step[]): void;
  stop(): void;
}

/**
 * Starts a local HTTP server whose responses follow a mutable plan. Requests
 * beyond the plan succeed with an empty file system listing.
 */
export function createChaosServer(): ChaosServer {
  let plan: Step[] = [];
  const seen: SeenCall[] = [];
  const server = Bun.serve({
    port: 0,
    hostname: "127.0.0.1",
    async fetch(request: Request): Promise<Response> {
      const step: Step = plan.shift() ?? { kind: "ok" };
      const url = new URL(request.url);
      const body = await request.text();
      seen.push({
        method: request.method,
        path: url.pathname,
        search: url.search,
        authorization: request.headers.get("authorization"),
        body,
      });
      switch (step.kind) {
        case "hang":
          return new Promise<Response>((_resolve, reject) => {
            const abort = (): void => {
              reject(new DOMException("aborted", "AbortError"));
            };
            if (request.signal.aborted) {
              abort();
              return;
            }
            request.signal.addEventListener("abort", abort);
          });
        case "malformed":
          return new Response('{"FileSystems": [', {
            status: 200,
            headers: { "Content-Type": "application/json" },
          });
        case "empty":
          return new Response(null, { status: step.status ?? 204 });
        case "status": {
          const headers: Record<string, string> = {};
          if (step.retryAfter !== undefined) {
            headers["Retry-After"] = step.retryAfter;
          }
          return new Response(step.body ?? "chaos failure", { status: step.status, headers });
        }
        default:
          return new Response(JSON.stringify(step.body ?? { FileSystems: [] }), {
            status: step.status ?? 200,
            headers: { "Content-Type": "application/json" },
          });
      }
    },
  });
  return {
    baseUrl: `http://127.0.0.1:${server.port}`,
    seen,
    reset(steps: Step[] = []): void {
      plan = [...steps];
      seen.length = 0;
    },
    stop(): void {
      server.stop(true);
    },
  };
}

/** Resolves after `ms` milliseconds. */
export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}
