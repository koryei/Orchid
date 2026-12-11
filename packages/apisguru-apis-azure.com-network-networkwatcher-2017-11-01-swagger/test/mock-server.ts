/**
 * Stateful local mock HTTP server used by the chaos suites. Every request is
 * recorded and handed to the handler together with its index, so a handler can
 * change behaviour per request (429 then 502 then 200, a hang, malformed JSON,
 * an empty 204) exactly like a flaky upstream.
 */

export interface MockRequest {
  readonly index: number;
  readonly method: string;
  readonly url: URL;
  readonly headers: Headers;
  readonly body: string | null;
}

export type MockReply = Response | Promise<Response>;

export interface MockHandle {
  readonly baseUrl: string;
  readonly requests: MockRequest[];
  reset(): void;
  stop(): void;
}

/** Start an in-process HTTP server whose replies are driven by `handler`. */
export function startMock(handler: (request: MockRequest) => MockReply): MockHandle {
  const requests: MockRequest[] = [];
  const server = Bun.serve({
    port: 0,
    fetch: async (req: Request): Promise<Response> => {
      const url = new URL(req.url);
      const body = req.method === "GET" || req.method === "HEAD" ? null : await req.text();
      const entry: MockRequest = {
        index: requests.length,
        method: req.method,
        url,
        headers: req.headers,
        body,
      };
      requests.push(entry);
      return handler(entry);
    },
  });
  return {
    baseUrl: `http://127.0.0.1:${server.port}`,
    requests,
    reset: (): void => {
      requests.length = 0;
    },
    stop: (): void => {
      void server.stop(true);
    },
  };
}

/** JSON response with optional status and extra headers. */
export function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

/** Promise that settles after `ms` milliseconds. */
export function delay(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/** Milliseconds elapsed since `started`. */
export function elapsedSince(started: number): number {
  return Math.round(performance.now() - started);
}
