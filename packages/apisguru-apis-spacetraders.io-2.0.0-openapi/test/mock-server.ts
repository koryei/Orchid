/** Stateful local HTTP mock used by the chaos and OAuth race suites. */

/** One request observed by the mock server. */
export interface RecordedCall {
  readonly method: string;
  readonly path: string;
  readonly search: string;
  readonly auth: string | null;
  readonly body: string | null;
  readonly at: number;
}

/** Produces the response for the Nth request (N is 1-based). */
export type Responder = (call: RecordedCall, index: number) => Response | Promise<Response>;

/** A running mock server bound to an ephemeral port. */
export interface MockServer {
  readonly baseUrl: string;
  readonly calls: RecordedCall[];
  readonly stop: () => void;
}

/** Start a mock HTTP server whose responder may change behaviour per request. */
export function startMockServer(responder: Responder): MockServer {
  const calls: RecordedCall[] = [];
  const server = Bun.serve({
    port: 0,
    fetch: async (request) => {
      const url = new URL(request.url);
      const call: RecordedCall = {
        method: request.method,
        path: url.pathname,
        search: url.search,
        auth: request.headers.get("authorization"),
        body: await request.text(),
        at: Date.now(),
      };
      calls.push(call);
      return responder(call, calls.length);
    },
  });
  return {
    baseUrl: `http://127.0.0.1:${server.port}`,
    calls,
    stop: () => {
      server.stop(true);
    },
  };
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

/** Empty response helper (204 by default). */
export function emptyResponse(status = 204): Response {
  return new Response(null, { status });
}

/** Respond only after `ms` milliseconds, to exercise timeout aborts. */
export async function hang(ms: number): Promise<Response> {
  await new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
  return jsonResponse({ data: { late: true } });
}

/** Small tick used to let pending requests reach the mock server. */
export async function tick(ms = 1): Promise<void> {
  await new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}
