/**
 * Stateful chaos mock HTTP server shared by the chaos suites.
 *
 * A single `Bun.serve` instance whose behaviour changes per request: each
 * scripted step can rate-limit (429 + Retry-After), fail transiently
 * (502/503/504), hang (for AbortController timeouts), return malformed JSON,
 * return an empty 204, or satisfy the request with a JSON payload.
 */
import type { FetchLike } from "../src/client";

/** One scripted response of the mock server. */
export interface Step {
  /** HTTP status to answer with (default 200). */
  readonly status?: number;
  /** JSON payload serialized into the body (omit for an empty body). */
  readonly body?: unknown;
  /** Raw body text, overrides `body`. */
  readonly raw?: string;
  /** Response headers. */
  readonly headers?: Record<string, string>;
  /** Milliseconds to wait before answering (used for timeout tests). */
  readonly delayMs?: number;
}

/** Recorded request seen by the mock server. */
export interface Hit {
  readonly method: string;
  readonly path: string;
  readonly search: string;
  readonly headers: Headers;
  readonly body: string;
}

/** Handle returned by {@link startChaosServer}. */
export interface ChaosServer {
  readonly url: string;
  readonly hits: Hit[];
  readonly fetch: FetchLike;
  /** Replace the remaining scripted steps. */
  script(steps: readonly Step[]): void;
  /** Steps that were scripted but never requested. */
  remaining(): number;
  close(): Promise<void>;
}

const OK_STEP: Step = { status: 200 };

/**
 * Start a chaos mock on an ephemeral port.
 *
 * The last scripted step repeats forever, so a client that retries more times
 * than expected still gets a deterministic answer.
 */
export function startChaosServer(steps: readonly Step[] = []): ChaosServer {
  let queue: Step[] = [...steps];
  const hits: Hit[] = [];
  let inflight = 0;
  const drained: (() => void)[] = [];
  const server = Bun.serve({
    port: 0,
    fetch: async (request: Request): Promise<Response> => {
      inflight += 1;
      try {
        const url = new URL(request.url);
        hits.push({
          method: request.method,
          path: url.pathname,
          search: url.search,
          headers: request.headers,
          body: await request.text(),
        });
        const step: Step = queue.length > 1 ? (queue.shift() as Step) : (queue[0] ?? OK_STEP);
        if (step.delayMs) {
          await new Promise((resolve) => setTimeout(resolve, step.delayMs));
        }
        const status = step.status ?? 200;
        const headers: Record<string, string> = { ...(step.headers ?? {}) };
        if (step.raw !== undefined) {
          return new Response(step.raw, { status, headers });
        }
        if (step.body === undefined) {
          return new Response(null, { status, headers });
        }
        headers["Content-Type"] = headers["Content-Type"] ?? "application/json";
        return new Response(JSON.stringify(step.body), { status, headers });
      } finally {
        inflight -= 1;
        if (inflight === 0) {
          for (const resolve of drained.splice(0)) {
            resolve();
          }
        }
      }
    },
  });
  const url = `http://127.0.0.1:${server.port}`;
  return {
    url,
    hits,
    fetch: (input, init) => fetch(input instanceof Request ? input : String(input), init),
    script(next) {
      queue = [...next];
    },
    remaining: () => queue.length,
    close: async () => {
      if (inflight > 0) {
        await new Promise<void>((resolve) => drained.push(resolve));
      }
      await server.stop(true);
    },
  };
}
