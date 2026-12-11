/**
 * Stateful local mock HTTP server used by the chaos suites.
 *
 * The server answers from a scripted list of steps: each incoming request
 * consumes the next step, so a test can describe an entire outage
 * (`429` with `Retry-After`, then `503`, then `200`) without any global state.
 * The last step repeats forever, which keeps "always failing" scenarios short.
 */
export interface Step {
  /** HTTP status, defaults to `200`. */
  status?: number;
  /** Extra response headers, for example `Retry-After`. */
  headers?: Record<string, string>;
  /** Response body, defaults to an empty body. */
  body?: string;
  /** Delay before answering, used to provoke client timeouts. */
  delayMs?: number;
}

/** One request as observed by the mock server. */
export interface Recorded {
  method: string;
  path: string;
  search: string;
  authorization: string | null;
  accept: string | null;
}

/** Handle on a running mock server. */
export interface ChaosServer {
  readonly url: string;
  readonly requests: readonly Recorded[];
  /** Number of requests served so far. */
  hits(): number;
  stop(): void;
}

/** Promise-based delay. */
export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/** Start a scripted mock server on a random local port. */
export function startChaosServer(steps: readonly Step[]): ChaosServer {
  const requests: Recorded[] = [];
  let index = 0;
  const server = Bun.serve({
    port: 0,
    async fetch(request: Request): Promise<Response> {
      const url = new URL(request.url);
      requests.push({
        method: request.method,
        path: url.pathname,
        search: url.search,
        authorization: request.headers.get("authorization"),
        accept: request.headers.get("accept"),
      });
      const step = steps[Math.min(index, steps.length - 1)] ?? {};
      index += 1;
      if (step.delayMs !== undefined) {
        await sleep(step.delayMs);
      }
      const status = step.status ?? 200;
      const body = step.body ?? "";
      const headers = step.headers ?? {};
      if (status === 204 || body.length === 0) {
        return new Response(null, { status, headers });
      }
      return new Response(body, { status, headers });
    },
  });
  return {
    url: server.url.origin,
    requests,
    hits: () => index,
    stop: () => {
      server.stop(true);
    },
  };
}

/** Run a scenario against a fresh server and always shut it down. */
export async function withServer(
  steps: readonly Step[],
  run: (server: ChaosServer) => Promise<void>
): Promise<void> {
  const server = startChaosServer(steps);
  try {
    await run(server);
  } finally {
    server.stop();
  }
}

/** Serialize a JSON payload with the Batch content type. */
export function jsonStep(body: unknown, status = 200, headers: Record<string, string> = {}): Step {
  return {
    status,
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify(body),
  };
}
