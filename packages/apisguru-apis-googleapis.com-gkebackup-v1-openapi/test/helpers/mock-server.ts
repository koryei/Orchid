/** Stateful local HTTP mock used by the chaos and OAuth race suites. */

/** One request as observed by the mock server. */
export interface MockRequest {
  readonly method: string;
  readonly url: URL;
  readonly path: string;
  readonly search: URLSearchParams;
  readonly headers: Headers;
  readonly body: string | null;
}

/** Decides the response for a request; `index` is 1-based request order. */
export type MockHandler = (request: MockRequest, index: number) => Response | Promise<Response>;

/** Handle to a running mock server. */
export interface MockServer {
  readonly url: string;
  readonly requests: MockRequest[];
  stop(): Promise<void>;
}

/** Start a `Bun.serve` mock on an ephemeral port. */
export async function startMockServer(handler: MockHandler): Promise<MockServer> {
  const requests: MockRequest[] = [];
  const server = Bun.serve({
    port: 0,
    async fetch(request) {
      const url = new URL(request.url);
      const body = request.method === "GET" || request.method === "HEAD" ? null : await request.text();
      const recorded: MockRequest = {
        method: request.method,
        url,
        path: url.pathname,
        search: url.searchParams,
        headers: request.headers,
        body,
      };
      requests.push(recorded);
      return handler(recorded, requests.length);
    },
  });
  return {
    url: `http://localhost:${server.port}`,
    requests,
    stop: async () => {
      await server.stop(true);
    },
  };
}

/** Run `fn` against a fresh mock server and always shut the server down. */
export async function withMockServer<T>(handler: MockHandler, fn: (server: MockServer) => Promise<T>): Promise<T> {
  const server = await startMockServer(handler);
  try {
    return await fn(server);
  } finally {
    await server.stop();
  }
}

/** JSON response helper. */
export function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

/** Raw (possibly malformed) text response helper. */
export function raw(text: string, status = 200): Response {
  return new Response(text, { status, headers: { "Content-Type": "application/json" } });
}

/** Empty response helper (204 by default). */
export function empty(status = 204): Response {
  return new Response(null, { status });
}

/** Resolve after `ms`, used by the mock to keep responses in flight. */
export function wait(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}
