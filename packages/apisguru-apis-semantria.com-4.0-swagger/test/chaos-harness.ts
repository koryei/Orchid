/**
 * Stateful chaos mock HTTP server used by the chaos and OAuth race suites.
 *
 * Every request is recorded and answered by the next scripted step, so a test
 * can model a service whose behaviour changes per request (429 with
 * `Retry-After`, 502/503/504 outages, hangs, malformed JSON, empty 204).
 */

/** One recorded inbound request. */
export interface ChaosRequest {
  readonly url: URL;
  readonly method: string;
  readonly headers: Headers;
  readonly body: string | undefined;
}

/** One scripted response, or a hang, for a given request index. */
export type ChaosStep = (request: ChaosRequest, index: number) => Response | Promise<Response>;

/** Handle on the running mock server. */
export interface ChaosServer {
  readonly baseUrl: string;
  readonly requests: readonly ChaosRequest[];
  script(steps: readonly ChaosStep[]): void;
  reset(): void;
  stop(): void;
}

/** JSON response helper. */
export function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

/** Plain-text response helper. */
export function textResponse(text: string, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(text, { status, headers });
}

/** Empty response helper, for 204 and other bodyless statuses. */
export function emptyResponse(status: number): Response {
  return new Response(null, { status });
}

/** A response that only arrives after `ms`, used to trigger SDK timeouts. */
export function hangResponse(ms: number): Promise<Response> {
  return new Promise((resolve) => {
    setTimeout(() => {
      resolve(jsonResponse({ late: true }));
    }, ms);
  });
}

/** Start the mock server on an ephemeral port. */
export function startChaosServer(fallback: ChaosStep = () => jsonResponse({ ok: true })): ChaosServer {
  const requests: ChaosRequest[] = [];
  let steps: ChaosStep[] = [];
  const server = Bun.serve({
    port: 0,
    async fetch(request) {
      const url = new URL(request.url);
      const body = request.method === "GET" || request.method === "HEAD" ? undefined : await request.text();
      const entry: ChaosRequest = { url, method: request.method, headers: request.headers, body };
      requests.push(entry);
      const index = requests.length - 1;
      const step = steps.shift() ?? fallback;
      return step(entry, index);
    },
  });
  return {
    baseUrl: `http://127.0.0.1:${server.port}`,
    get requests(): readonly ChaosRequest[] {
      return requests;
    },
    script(next: readonly ChaosStep[]): void {
      steps = [...next];
    },
    reset(): void {
      steps = [];
      requests.length = 0;
    },
    stop(): void {
      void server.stop(true);
    },
  };
}
