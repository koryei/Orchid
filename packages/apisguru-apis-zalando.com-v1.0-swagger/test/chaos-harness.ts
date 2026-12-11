/**
 * Stateful chaos mock HTTP server shared by the chaos and OAuth race suites.
 *
 * Every request is recorded and answered from a scripted queue of steps, so a
 * single test can drive a client through `429 -> 503 -> 200` style sequences
 * and assert on exactly what the SDK sent on each attempt.
 */

export interface ChaosStep {
  /** HTTP status to answer with (default 200). */
  readonly status?: number;
  /** Raw response body (default `[]`). */
  readonly body?: string;
  /** Extra response headers, e.g. `Retry-After`. */
  readonly headers?: Record<string, string>;
  /** Delay before answering, in milliseconds. */
  readonly delayMs?: number;
  /** Never answer until the server is stopped (drives AbortController timeouts). */
  readonly hang?: boolean;
}

export interface RecordedRequest {
  readonly method: string;
  readonly path: string;
  readonly search: string;
  readonly authorization: string | null;
  readonly acceptLanguage: string | null;
  readonly accept: string | null;
}

export interface ChaosServer {
  readonly baseUrl: string;
  readonly requests: RecordedRequest[];
  /** Replace the pending step queue. */
  script(steps: readonly ChaosStep[]): void;
  /** Number of scripted steps not yet consumed. */
  pending(): number;
  stop(): void;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/** Start a stateful mock API on an ephemeral loopback port. */
export function startChaosServer(): ChaosServer {
  const requests: RecordedRequest[] = [];
  let queue: ChaosStep[] = [];
  let release: () => void = () => undefined;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });

  const server = Bun.serve({
    port: 0,
    hostname: "127.0.0.1",
    async fetch(request: Request): Promise<Response> {
      const url = new URL(request.url);
      requests.push({
        method: request.method,
        path: url.pathname,
        search: url.search,
        authorization: request.headers.get("Authorization"),
        acceptLanguage: request.headers.get("Accept-Language"),
        accept: request.headers.get("Accept"),
      });
      const step = queue.shift() ?? { status: 200, body: "[]" };
      if (step.delayMs !== undefined) {
        await sleep(step.delayMs);
      }
      if (step.hang === true) {
        await gate;
      }
      const status = step.status ?? 200;
      const headers: Record<string, string> = { "Content-Type": "application/json", ...(step.headers ?? {}) };
      if (status === 204) {
        return new Response(null, { status, headers });
      }
      return new Response(step.body ?? "[]", { status, headers });
    },
  });

  return {
    baseUrl: `http://127.0.0.1:${server.port}`,
    requests,
    script(steps: readonly ChaosStep[]): void {
      queue = [...steps];
    },
    pending(): number {
      return queue.length;
    },
    stop(): void {
      release();
      server.stop(true);
    },
  };
}

/** Wait for `ms` milliseconds. */
export function delay(ms: number): Promise<void> {
  return sleep(ms);
}
