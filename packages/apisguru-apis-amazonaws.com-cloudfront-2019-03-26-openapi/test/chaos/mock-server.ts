/**
 * Stateful in-process mock HTTP server for the chaos suites.
 *
 * The responder sees every request in arrival order and may return a
 * different response per call, so a retry always hits the next scripted
 * behaviour: 429 with Retry-After, 502/503/504 outages, a hang for timeout
 * tests, malformed JSON, or an empty 204.
 */

/** One request as observed by the mock server. */
export interface CapturedRequest {
  readonly method: string;
  readonly path: string;
  readonly url: string;
  readonly headers: Headers;
  readonly body: string;
}

/** Returns the response for the request at `index` (0-based, arrival order). */
export type MockResponder = (
  request: CapturedRequest,
  index: number
) => Response | Promise<Response>;

/** Handle for a running mock server. */
export interface MockServer {
  readonly url: string;
  readonly requests: CapturedRequest[];
  stop(): void;
}

/** Starts a local server whose replies are driven by `responder`. */
export function startMockServer(responder: MockResponder): MockServer {
  const requests: CapturedRequest[] = [];
  const server = Bun.serve({
    port: 0,
    fetch: async (request: Request): Promise<Response> => {
      const body = await request.text();
      const parsed = new URL(request.url);
      const captured: CapturedRequest = {
        method: request.method,
        path: parsed.pathname,
        url: request.url,
        headers: new Headers(request.headers),
        body,
      };
      requests.push(captured);
      return responder(captured, requests.length - 1);
    },
  });
  return {
    url: `http://127.0.0.1:${String(server.port)}`,
    requests,
    stop: (): void => {
      server.stop(true);
    },
  };
}

/** JSON response helper. */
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

/** Plain-text response helper. */
export function textResponse(
  body: string,
  status: number,
  headers: Record<string, string> = {}
): Response {
  return new Response(body, { status, headers });
}

/**
 * A response that never settles.
 *
 * Used to prove the client aborts on its own timeout or on an external
 * AbortController instead of waiting for the server forever.
 */
export function hang(): Promise<Response> {
  return new Promise<Response>(() => {
    // Never resolves: only the client side can end this request.
  });
}

/** Sleeps for `ms` milliseconds inside a responder. */
export function pause(ms: number): Promise<void> {
  return new Promise<void>((resolve) => {
    setTimeout(resolve, ms);
  });
}
