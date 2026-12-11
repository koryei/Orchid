/**
 * Stateful mock HTTP server shared by the chaos and OAuth race suites.
 *
 * Every incoming request is recorded and answered by `handlers[index]`
 * (the last handler repeats forever), so a single server can script a
 * transient outage, a rate limit, a hang, or a token gate that changes
 * behaviour per request.
 */

/** One recorded inbound request. */
export interface MockRequest {
  readonly index: number;
  readonly method: string;
  readonly url: URL;
  readonly headers: Headers;
  readonly body: string | undefined;
}

/** Response producer for one request index. */
export type MockHandler = (request: MockRequest) => Response | Promise<Response>;

/** Handle over a running mock server. */
export interface MockServer {
  readonly baseUrl: string;
  readonly requests: readonly MockRequest[];
  count(): number;
  stop(): void;
}

const DEFAULT_HANDLER: MockHandler = () => new Response(null, { status: 204 });

/** Start a local server on an ephemeral port with a scripted response list. */
export function startMockServer(handlers: readonly MockHandler[]): MockServer {
  const requests: MockRequest[] = [];
  const server = Bun.serve({
    port: 0,
    fetch: async (request: Request): Promise<Response> => {
      const raw = await request.text();
      const record: MockRequest = {
        index: requests.length,
        method: request.method,
        url: new URL(request.url),
        headers: new Headers(request.headers),
        body: raw.length > 0 ? raw : undefined,
      };
      requests.push(record);
      const handler = handlers[Math.min(record.index, handlers.length - 1)] ?? DEFAULT_HANDLER;
      return handler(record);
    },
  });
  return {
    baseUrl: `http://127.0.0.1:${server.port}`,
    requests,
    count: () => requests.length,
    stop: () => {
      server.stop(true);
    },
  };
}

/** JSON response with an optional status and extra headers. */
export function jsonResponse(
  body: unknown,
  status = 200,
  headers: Record<string, string> = {}
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

/** Plain text response (used for malformed payloads). */
export function textResponse(
  body: string,
  status = 200,
  headers: Record<string, string> = {}
): Response {
  return new Response(body, { status, headers });
}

/** Body-less response such as 204 No Content or 202 Accepted. */
export function emptyResponse(status: number): Response {
  return new Response(null, { status });
}

/** Response that only arrives after `delayMs`, used to trigger client timeouts. */
export async function hangingResponse(delayMs: number): Promise<Response> {
  await Bun.sleep(delayMs);
  return jsonResponse({ ok: true });
}
