/**
 * Stateful Bun HTTP mock shared by the chaos suites.
 *
 * Each incoming request pops the next scripted response, so a single test can
 * walk a server through 429 rate limiting, 502/503/504 outages, hangs and
 * malformed payloads while recording exactly what the SDK sent.
 */

/** One scripted HTTP answer. */
export interface ScriptedResponse {
  readonly status: number;
  readonly body?: string | null;
  readonly headers?: Record<string, string>;
  readonly delayMs?: number;
}

/** A request observed by the mock. */
export interface RecordedRequest {
  readonly method: string;
  readonly path: string;
  readonly search: string;
  readonly headers: Headers;
  readonly body: string;
}

/** Handle on the running mock server. */
export interface MockServer {
  readonly origin: string;
  readonly requests: RecordedRequest[];
  enqueue(...responses: ScriptedResponse[]): void;
  setFallback(response: ScriptedResponse): void;
  reset(): void;
  stop(): void;
}

function isNullBodyStatus(status: number): boolean {
  return status === 204 || status === 205 || status === 304;
}

/** Start a mock server on an ephemeral port. */
export function startMockServer(): MockServer {
  const queue: ScriptedResponse[] = [];
  const requests: RecordedRequest[] = [];
  let fallback: ScriptedResponse = { status: 200, body: "{}" };

  const server = Bun.serve({
    port: 0,
    async fetch(request: Request): Promise<Response> {
      const url = new URL(request.url);
      const body = await request.text();
      requests.push({
        method: request.method,
        path: url.pathname,
        search: url.search,
        headers: new Headers(request.headers),
        body,
      });

      const scripted = queue.shift() ?? fallback;
      if (scripted.delayMs !== undefined && scripted.delayMs > 0) {
        try {
          await Bun.sleep(scripted.delayMs);
        } catch {
          // The client aborted; the answer no longer matters.
        }
      }

      const headers = new Headers(scripted.headers ?? {});
      const payload = isNullBodyStatus(scripted.status) ? null : (scripted.body ?? null);
      if (payload !== null && !headers.has("Content-Type")) {
        headers.set("Content-Type", "application/json");
      }
      if (payload === null) {
        return new Response(null, { status: scripted.status, headers });
      }
      return new Response(payload, { status: scripted.status, headers });
    },
  });

  return {
    origin: `http://127.0.0.1:${server.port}`,
    requests,
    enqueue: (...responses: ScriptedResponse[]): void => {
      queue.push(...responses);
    },
    setFallback: (response: ScriptedResponse): void => {
      fallback = response;
    },
    reset: (): void => {
      queue.length = 0;
      requests.length = 0;
    },
    stop: (): void => {
      server.stop(true);
    },
  };
}
