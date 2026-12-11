/**
 * Stateful chaos mock HTTP server shared by the chaos test suites.
 *
 * Every request consumes the next scripted step, so a test can describe an
 * exact per-request sequence (429 with Retry-After, 502/503/504 outage, a hang
 * for the timeout case, malformed JSON, an empty 204) and afterwards assert how
 * many attempts the SDK made and what each attempt carried on the wire.
 */

/** One request observed by the chaos server. */
export interface ChaosCall {
  readonly method: string;
  readonly path: string;
  readonly authorization: string | null;
  readonly contentType: string | null;
  readonly body: string | undefined;
}

/** One scripted response. */
export interface ChaosStep {
  status?: number;
  body?: string | null;
  headers?: Record<string, string>;
  delayMs?: number;
}

/** Handle of a running chaos server. */
export interface ChaosHandle {
  readonly baseUrl: string;
  readonly calls: ChaosCall[];
  stop(): void;
}

/**
 * Starts a chaos server on a random loopback port.
 *
 * The `n`-th request receives `steps[n]`; once the script is exhausted every
 * further request receives `fallback`.
 */
export function startChaosServer(steps: ChaosStep[] = [], fallback: ChaosStep = {}): ChaosHandle {
  const calls: ChaosCall[] = [];
  let index = 0;
  const server = Bun.serve({
    port: 0,
    async fetch(request: Request): Promise<Response> {
      const url = new URL(request.url);
      const body = await request.text();
      calls.push({
        method: request.method,
        path: `${url.pathname}${url.search}`,
        authorization: request.headers.get("Authorization"),
        contentType: request.headers.get("Content-Type"),
        body,
      });
      const scripted = index < steps.length ? steps[index] : fallback;
      index += 1;
      const planned: ChaosStep = scripted ?? {};
      if (planned.delayMs !== undefined && planned.delayMs > 0) {
        await new Promise<void>((resolve) => {
          setTimeout(resolve, planned.delayMs);
        });
      }
      const status = planned.status ?? 200;
      const headers = new Headers(planned.headers ?? {});
      if (!headers.has("Content-Type")) {
        headers.set("Content-Type", "application/json");
      }
      if (status === 204) {
        return new Response(null, { status, headers });
      }
      return new Response(planned.body === undefined ? "{}" : planned.body, { status, headers });
    },
  });
  return {
    baseUrl: `http://127.0.0.1:${server.port}`,
    calls,
    stop: (): void => {
      server.stop(true);
    },
  };
}

/** Waits for a pending scripted response so a server can be stopped cleanly. */
export function settle(ms = 150): Promise<void> {
  return new Promise<void>((resolve) => {
    setTimeout(resolve, ms);
  });
}
