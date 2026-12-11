/**
 * Stateful chaos mock HTTP server used by the chaos / OAuth race test suites.
 *
 * Every incoming request consumes the next scripted step, so the server's
 * behaviour changes per request exactly like a flaky upstream: 429 with
 * `Retry-After`, 502/503/504 outages, hanging sockets, malformed JSON bodies
 * and empty 204 responses.
 */

/** One request observed by the chaos server. */
export interface RecordedRequest {
  readonly method: string;
  readonly path: string;
  readonly query: URLSearchParams;
  readonly headers: Headers;
  readonly body: string;
}

/** One scripted server reaction. */
export type ScriptedResponse =
  | {
      readonly kind: "json";
      readonly status?: number;
      readonly body: unknown;
      readonly headers?: Record<string, string>;
    }
  | {
      readonly kind: "text";
      readonly status: number;
      readonly text: string;
      readonly headers?: Record<string, string>;
    }
  | { readonly kind: "empty"; readonly status: number; readonly headers?: Record<string, string> }
  | { readonly kind: "hang"; readonly ms?: number };

/** Handle to a running chaos server. */
export interface ChaosHarness {
  readonly baseUrl: string;
  readonly requests: RecordedRequest[];
  stop(): void;
}

/** Default reaction once the script is exhausted. */
export const OK_STEP: ScriptedResponse = { kind: "json", body: { kind: "sql#operation", status: "DONE" } };

/** Start a local Bun server that replays `script` one step per request. */
export function startChaos(
  script: readonly ScriptedResponse[],
  fallback: ScriptedResponse = OK_STEP
): ChaosHarness {
  const requests: RecordedRequest[] = [];
  const queue: ScriptedResponse[] = [...script];
  const server = Bun.serve({
    port: 0,
    async fetch(request: Request): Promise<Response> {
      const url = new URL(request.url);
      const body = await request.text();
      requests.push({
        method: request.method,
        path: url.pathname,
        query: url.searchParams,
        headers: request.headers,
        body,
      });
      const step = queue.shift() ?? fallback;
      switch (step.kind) {
        case "hang": {
          const ms = step.ms ?? 1_000;
          return await new Promise<Response>((resolve) => {
            setTimeout(() => resolve(Response.json({ late: true })), ms);
          });
        }
        case "empty":
          return new Response(null, { status: step.status, headers: step.headers });
        case "text":
          return new Response(step.text, {
            status: step.status,
            headers: { "Content-Type": "application/json", ...step.headers },
          });
        case "json":
          return Response.json(step.body, { status: step.status ?? 200, headers: step.headers });
      }
    },
  });
  return {
    baseUrl: `http://127.0.0.1:${server.port}`,
    requests,
    stop: () => {
      server.stop(true);
    },
  };
}

/** Stop every harness after a test, even when it failed. */
export function stopAll(harnesses: ChaosHarness[]): void {
  while (harnesses.length > 0) {
    harnesses.pop()?.stop();
  }
}
