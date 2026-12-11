/**
 * Stateful chaos mock HTTP server shared by the chaos test suites.
 *
 * Each path keeps its own call counter, so one server can replay a different
 * behaviour per request: rate limits with `Retry-After`, transient gateway
 * outages, hangs for timeout tests, malformed payloads and empty `204`
 * responses. Every request is recorded for assertions about retries.
 */

/** One scripted response for a request. */
export interface Step {
  readonly status: number;
  readonly body?: string;
  readonly headers?: Record<string, string>;
  readonly delayMs?: number;
}

/** A request the mock server received. */
export interface RequestLog {
  readonly method: string;
  readonly path: string;
  readonly headers: Record<string, string>;
  readonly body: string | undefined;
}

/** Running mock server with per-path call counters and a request log. */
export interface ChaosServer {
  readonly url: string;
  readonly counts: Map<string, number>;
  readonly log: RequestLog[];
  total(): number;
  pathCount(path: string): number;
  stop(): void;
}

const EMPTY_STATUS: ReadonlySet<number> = new Set([204, 205, 304]);

/** Start a mock server whose reply is decided by `plan(path, call)`. */
export function chaosServer(plan: (path: string, call: number) => Step): ChaosServer {
  const counts = new Map<string, number>();
  const log: RequestLog[] = [];
  const server = Bun.serve({
    port: 0,
    async fetch(request) {
      const path = new URL(request.url).pathname;
      const call = (counts.get(path) ?? 0) + 1;
      counts.set(path, call);
      const headers: Record<string, string> = {};
      request.headers.forEach((value, key) => {
        headers[key] = value;
      });
      const body = request.method === "GET" || request.method === "HEAD" ? undefined : await request.text();
      log.push({ method: request.method, path, headers, body });
      const step = plan(path, call);
      const respond = (): Response => {
        const extra = step.headers ?? {};
        if (EMPTY_STATUS.has(step.status)) {
          return new Response(null, { status: step.status, headers: extra });
        }
        return new Response(step.body ?? "", { status: step.status, headers: extra });
      };
      if (step.delayMs !== undefined && step.delayMs > 0) {
        const wait = step.delayMs;
        return new Promise<Response>((resolve) => {
          setTimeout(() => resolve(respond()), wait);
        });
      }
      return respond();
    },
  });
  return {
    url: `http://127.0.0.1:${server.port}`,
    counts,
    log,
    total: () => log.length,
    pathCount: (path: string) => counts.get(path) ?? 0,
    stop: () => {
      server.stop(true);
    },
  };
}

/** JSON body step with a JSON content type. */
export function jsonStep(body: unknown, status = 200, headers: Record<string, string> = {}): Step {
  return { status, body: JSON.stringify(body), headers: { "Content-Type": "application/json", ...headers } };
}

/** Await a call that must fail and return the rejection reason. */
export async function attempt<T>(promise: Promise<T>): Promise<Error> {
  try {
    await promise;
  } catch (error) {
    return error instanceof Error ? error : new Error("unknown failure");
  }
  throw new Error("expected the call to fail");
}

/** Resolve after `ms` milliseconds. */
export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}
