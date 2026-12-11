/**
 * Stateful local HTTP mock used by the chaos suites.
 *
 * The server answers from a mutable queue of steps, so one test can script a
 * 429 with `Retry-After`, then a 503, then a slow response, then a malformed
 * body, and inspect exactly what the SDK sent for each attempt. Every request
 * is recorded with its `X-Amz-Target` header so retries and dispatches can be
 * counted. When the queue is empty the server echoes the target as a normal
 * JSON response.
 */

/** One scripted response. Omitted fields fall back to a healthy JSON reply. */
export interface Step {
  status?: number;
  body?: string | null;
  headers?: Record<string, string>;
  delayMs?: number;
}

/** One request observed by the server. */
export interface SeenRequest {
  method: string;
  target: string;
  body: string;
}

/** Handle on the running mock server. */
export interface ChaosServer {
  /** Base URL to hand to the SDK client. */
  url(): string;
  /** Replaces the scripted steps and clears the request log. */
  reset(steps?: Step[]): void;
  /** Requests observed since the last reset. */
  seen(): SeenRequest[];
  /** Requests still queued. */
  remaining(): number;
  /** Stops the server. */
  stop(): void;
}

/** Starts the mock on an ephemeral port. */
export function startChaosServer(): ChaosServer {
  let steps: Step[] = [];
  let requests: SeenRequest[] = [];

  const server = Bun.serve({
    port: 0,
    fetch: async (request) => {
      const body = await request.text();
      requests.push({
        method: request.method,
        target: request.headers.get("X-Amz-Target") ?? "",
        body,
      });
      const step: Step = steps.shift() ?? {};
      if (step.delayMs !== undefined) {
        await new Promise((resolve) => setTimeout(resolve, step.delayMs));
      }
      const payload: string | null =
        step.body === undefined ? JSON.stringify({ ok: true, target: request.headers.get("X-Amz-Target") }) : step.body;
      return new Response(payload, {
        status: step.status ?? 200,
        headers: step.headers ?? { "Content-Type": "application/x-amz-json-1.1" },
      });
    },
  });

  return {
    url: (): string => `http://127.0.0.1:${server.port}`,
    reset: (next: Step[] = []): void => {
      steps = [...next];
      requests = [];
    },
    seen: (): SeenRequest[] => requests,
    remaining: (): number => steps.length,
    stop: (): void => {
      server.stop(true);
    },
  };
}
