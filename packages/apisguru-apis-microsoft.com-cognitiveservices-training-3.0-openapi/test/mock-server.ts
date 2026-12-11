/**
 * Stateful in-process HTTP mock used by the chaos test suites.
 *
 * Every request is recorded and answered by the next queued handler, so a test
 * can script a whole conversation (429, 503, timeout, malformed JSON, 204 ...)
 * and then assert on the exact sequence of calls the SDK made.
 */
export interface MockHit {
  readonly method: string;
  readonly path: string;
  readonly query: URLSearchParams;
  readonly headers: Headers;
  readonly body: string | null;
}

export type MockHandler = (hit: MockHit, call: number) => Response | Promise<Response>;

export interface MockServer {
  /** Origin of the mock, e.g. `http://127.0.0.1:43210`. */
  readonly origin: string;
  /** Base url matching the Training API root. */
  readonly baseUrl: string;
  /** Every request received so far, in order. */
  readonly hits: readonly MockHit[];
  /** Queue handlers for the next requests (consumed in order). */
  enqueue(...handlers: MockHandler[]): void;
  /** Handler used once the queue is empty. */
  setFallback(handler: MockHandler): void;
  /** Clear recorded requests and queued handlers. */
  reset(): void;
  /** Stop the server. */
  stop(): void;
}

export function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

export function textResponse(text: string, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(text, { status, headers });
}

export function emptyResponse(status = 204): Response {
  return new Response(null, { status });
}

/** Answer with a broken body stream so `response.text()` rejects mid-read. */
export function truncatedStreamResponse(): Response {
  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(encoder.encode('{"id":"half'));
      controller.error(new Error("socket hang up"));
    },
  });
  return new Response(stream, { status: 200, headers: { "Content-Type": "application/json" } });
}

/** Answer late, so a client timeout can win the race. */
export async function delayedResponse(delayMs: number, body: unknown): Promise<Response> {
  await new Promise<void>((resolve) => {
    setTimeout(resolve, delayMs);
  });
  return jsonResponse(body);
}

export function startMock(): MockServer {
  const hits: MockHit[] = [];
  const queue: MockHandler[] = [];
  let fallback: MockHandler = () => jsonResponse({ ok: true });

  const server = Bun.serve({
    port: 0,
    hostname: "127.0.0.1",
    async fetch(request: Request): Promise<Response> {
      const url = new URL(request.url);
      const body = request.method === "GET" || request.method === "DELETE" ? null : await request.text();
      const hit: MockHit = {
        method: request.method,
        path: url.pathname,
        query: url.searchParams,
        headers: request.headers,
        body,
      };
      hits.push(hit);
      const handler = queue.shift() ?? fallback;
      return handler(hit, hits.length);
    },
  });

  const origin = `http://127.0.0.1:${server.port}`;

  return {
    origin,
    baseUrl: `${origin}/customvision/v3.0/training`,
    hits,
    enqueue: (...handlers) => {
      queue.push(...handlers);
    },
    setFallback: (handler) => {
      fallback = handler;
    },
    reset: () => {
      hits.length = 0;
      queue.length = 0;
      fallback = () => jsonResponse({ ok: true });
    },
    stop: () => {
      server.stop(true);
    },
  };
}
