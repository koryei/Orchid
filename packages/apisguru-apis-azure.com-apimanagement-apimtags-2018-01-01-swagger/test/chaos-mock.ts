import type { FetchLike } from "../src/client";

/** Mutable per-server state the chaos handlers can branch on. */
export interface MockState {
  requests: number;
}

/** Handle over a live local chaos HTTP server. */
export interface MockHandle {
  readonly url: URL;
  readonly requests: number;
  readonly fetch: FetchLike;
  stop(): Promise<void>;
}

/** Build a JSON response with an explicit status and optional extra headers. */
export function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

/** Build a plain-text response (used for hostile non-JSON error bodies). */
export function textResponse(body: string, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(body, {
    status,
    headers: { "Content-Type": "text/plain", ...headers },
  });
}

/** Build an empty response such as a 204 No Content. */
export function emptyResponse(status = 204, headers: Record<string, string> = {}): Response {
  return new Response(null, { status, headers });
}

/** Build a 200 response whose body arrives as truncated streamed chunks. */
export function truncatedStream(chunks: readonly string[]): Response {
  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      for (const chunk of chunks) {
        controller.enqueue(encoder.encode(chunk));
      }
      controller.close();
    },
  });
  return new Response(stream, { status: 200, headers: { "Content-Type": "application/json" } });
}

/**
 * Start a local stateful HTTP server and bridge the SDK to it.
 *
 * The SDK keeps its production base URL (the SSRF guard refuses loopback
 * hosts), so the injected fetch only rewrites the origin while preserving the
 * path, query, method, headers, body and abort signal of the real request.
 */
export function startMock(
  handler: (request: Request, state: MockState) => Response | Promise<Response>
): MockHandle {
  const state: MockState = { requests: 0 };
  const server = Bun.serve({
    port: 0,
    fetch: (request) => {
      state.requests += 1;
      return handler(request, state);
    },
  });
  const fetchImpl: FetchLike = (input, init) => {
    const original = new URL(input instanceof Request ? input.url : String(input));
    const target = new URL(`${original.pathname}${original.search}`, server.url);
    return fetch(target, init);
  };
  return {
    url: server.url,
    get requests(): number {
      return state.requests;
    },
    fetch: fetchImpl,
    stop: async (): Promise<void> => {
      await server.stop(true);
    },
  };
}
