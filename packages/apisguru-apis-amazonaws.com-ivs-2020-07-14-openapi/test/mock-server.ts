/**
 * Stateful Bun.serve mock used by the chaos and OAuth race suites.
 *
 * Every request is recorded, and the handler sees both the request and its
 * zero-based index so a test can script a different answer per attempt
 * (429 with Retry-After, 502/503/504, hangs, malformed JSON, empty 204).
 */

export interface RecordedRequest {
  readonly method: string;
  readonly path: string;
  readonly headers: Headers;
  readonly body: string;
}

/** Answer for one request; `index` is the number of requests seen so far. */
export type MockHandler = (
  request: RecordedRequest,
  index: number
) => Response | Promise<Response>;

export interface MockServer {
  readonly origin: string;
  readonly requests: RecordedRequest[];
  stop(): void;
}

/** Starts a stateful mock server on a random free port. */
export function startMockServer(handler: MockHandler): MockServer {
  const requests: RecordedRequest[] = [];
  const server = Bun.serve({
    port: 0,
    async fetch(request: Request): Promise<Response> {
      const url = new URL(request.url);
      const recorded: RecordedRequest = {
        method: request.method,
        path: `${url.pathname}${url.search}`,
        headers: request.headers,
        body: await request.text(),
      };
      const index = requests.length;
      requests.push(recorded);
      return handler(recorded, index);
    },
  });
  return {
    origin: server.url.origin,
    requests,
    stop(): void {
      server.stop(true);
    },
  };
}

/** A recorded request, or a hard failure when the index does not exist. */
export function requestAt(requests: readonly RecordedRequest[], index: number): RecordedRequest {
  const request = requests[index];
  if (request === undefined) {
    throw new Error(`no recorded request at index ${index}`);
  }
  return request;
}

/** JSON response helper. */
export function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

/** Response that never resolves, used to exercise AbortController timeouts. */
export function hang(): Promise<Response> {
  return new Promise<Response>(() => {
    // Intentionally never settles; the client aborts the request.
  });
}

/** Waits until `predicate` holds, polling every few milliseconds. */
export async function waitFor(predicate: () => boolean, timeoutMs = 2_000): Promise<void> {
  const started = Date.now();
  while (!predicate()) {
    if (Date.now() - started > timeoutMs) {
      throw new Error("condition not met before the deadline");
    }
    await new Promise((resolve) => setTimeout(resolve, 2));
  }
}
