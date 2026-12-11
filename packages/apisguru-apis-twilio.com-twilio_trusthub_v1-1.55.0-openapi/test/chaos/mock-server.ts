/**
 * Stateful chaos mock HTTP server used by the chaos and OAuth refresh race
 * suites. Behaviour is scripted per request through a queue of {@link Step}s,
 * so one server can answer 200, 429 with Retry-After, 502/503/504, a slow
 * response (for AbortController timeouts), malformed JSON, or an empty 204.
 */

/** One scripted answer from the mock server. */
export interface Step {
  readonly status?: number;
  readonly body?: string;
  readonly headers?: Record<string, string>;
  /** Delay before answering, in milliseconds. */
  readonly delayMs?: number;
  /** Answer far too late for the client timeout: a bounded "hang". */
  readonly hang?: boolean;
}

/** How long a hanging step waits before giving up, in milliseconds. */
export const HANG_MS = 150;

/** A request observed by the mock server. */
export interface RecordedRequest {
  readonly method: string;
  readonly path: string;
  readonly url: string;
  readonly headers: Headers;
  readonly body: string;
}

/** A running stateful mock. */
export interface ChaosServer {
  readonly baseUrl: string;
  /** Requests received so far. */
  readonly requests: RecordedRequest[];
  /** Replace the remaining scripted steps. */
  script(steps: readonly Step[]): void;
  /** Queue more steps after the current script. */
  push(...steps: Step[]): void;
  /** Number of scripted steps still waiting to be served. */
  pending(): number;
  /** Close the server and release the port. */
  stop(): Promise<void>;
}

/** Build a JSON answer step. */
export function jsonStep(value: unknown, status = 200): Step {
  return { status, body: JSON.stringify(value), headers: { "content-type": "application/json" } };
}

/** Retry-After header helper (seconds, as the API returns it). */
export function retryAfter(seconds: number): Record<string, string> {
  return { "retry-after": String(seconds), "content-type": "application/json" };
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Start a mock server on an ephemeral port. Once the script runs out the
 * server keeps answering with the last scripted step, so trailing retries
 * observe the same state instead of falling back to a silent 200.
 */
export function startChaosServer(initial: readonly Step[]): ChaosServer {
  const requests: RecordedRequest[] = [];
  const queue: Step[] = [...initial];
  let served = 0;

  const server = Bun.serve({
    port: 0,
    async fetch(request: Request): Promise<Response> {
      const body = request.method === "GET" || request.method === "HEAD" ? "" : await request.text();
      requests.push({
        method: request.method,
        path: new URL(request.url).pathname,
        url: request.url,
        headers: new Headers(request.headers),
        body,
      });
      const index = Math.min(served, Math.max(queue.length - 1, 0));
      served += 1;
      const step = queue[index] ?? { status: 200, body: "{}" };
      const delay = step.hang ? HANG_MS : (step.delayMs ?? 0);
      if (delay > 0) await sleep(delay);
      const status = step.hang ? 504 : (step.status ?? 200);
      if (status === 204) return new Response(null, { status, headers: step.headers ?? {} });
      return new Response(step.body ?? "", {
        status,
        headers: step.headers ?? { "content-type": "application/json" },
      });
    },
  });

  return {
    baseUrl: `http://127.0.0.1:${server.port}`,
    requests,
    script(steps: readonly Step[]): void {
      queue.length = 0;
      queue.push(...steps);
      served = 0;
    },
    push(...steps: Step[]): void {
      queue.push(...steps);
    },
    pending(): number {
      return Math.max(queue.length - served, 0);
    },
    async stop(): Promise<void> {
      server.stop(true);
    },
  };
}
