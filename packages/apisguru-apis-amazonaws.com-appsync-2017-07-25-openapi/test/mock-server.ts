/**
 * Stateful local HTTP mock used by the chaos suite.
 *
 * `startMock` listens on an ephemeral 127.0.0.1 port and delegates every request
 * to a responder, which sees the parsed request plus its ordinal index so it can
 * change behaviour per call (429 then 200, hang, truncated body, and so on).
 */

export interface MockRequest {
  readonly method: string;
  readonly url: URL;
  readonly headers: Headers;
  readonly body: string | undefined;
}

export type MockResponder = (request: MockRequest, index: number) => Response | Promise<Response>;

export interface MockServer {
  readonly origin: string;
  readonly requests: MockRequest[];
  stop(): void;
}

/** Starts a mock server whose behaviour is fully driven by `responder`. */
export function startMock(responder: MockResponder): MockServer {
  const requests: MockRequest[] = [];
  const server = Bun.serve({
    port: 0,
    hostname: "127.0.0.1",
    async fetch(request: Request): Promise<Response> {
      const body =
        request.method === "GET" || request.method === "HEAD" ? undefined : await request.text();
      const entry: MockRequest = {
        method: request.method,
        url: new URL(request.url),
        headers: request.headers,
        body,
      };
      requests.push(entry);
      return responder(entry, requests.length - 1);
    },
  });
  return {
    origin: server.url.origin,
    requests,
    stop(): void {
      void server.stop(true);
    },
  };
}

/** JSON response helper with optional extra headers (for Retry-After). */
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

/** Raw text response helper used for malformed payloads and empty bodies. */
export function textResponse(
  body: string,
  status: number,
  headers: Record<string, string> = {}
): Response {
  return new Response(body, { status, headers });
}
