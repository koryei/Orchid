/**
 * Stateful Bun.serve mock used by the chaos suites.
 * Each incoming request consumes the next scripted reply, so a test can make the
 * server behave differently on every call (429, 502/503/504, hangs, malformed JSON).
 */

export interface MockHit {
  readonly method: string;
  readonly path: string;
  readonly search: string;
  readonly headers: Headers;
  readonly body: string | null;
}

export type MockReply = Response | (() => Response | Promise<Response>);

export interface MockServer {
  readonly origin: string;
  readonly hits: ReadonlyArray<MockHit>;
  readonly push: (reply: MockReply) => void;
  readonly stop: () => void;
}

export const jsonReply = (payload: unknown, status = 200, headers: Record<string, string> = {}): Response =>
  new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });

export const textReply = (body: string, status = 200): Response =>
  new Response(body, { status, headers: { "Content-Type": "text/plain" } });

export const emptyReply = (status = 204): Response => new Response(null, { status });

export const rateLimitReply = (retryAfter?: string): Response =>
  jsonReply(
    { error: "rate_limited", error_description: "Too many requests" },
    429,
    retryAfter === undefined ? {} : { "Retry-After": retryAfter }
  );

export const outageReply = (status: 502 | 503 | 504): Response =>
  new Response("<html>upstream unavailable</html>", {
    status,
    headers: { "Content-Type": "text/html" },
  });

/** Never settles: the client must abort it through an AbortController timeout. */
export const hangReply = (): Promise<Response> => new Promise<Response>(() => undefined);

/** Sends a JSON prefix and then closes the stream, producing a truncated body. */
export const truncatedReply = (): Response =>
  new Response(
    new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(new TextEncoder().encode('{"id":"1","content":'));
        controller.close();
      },
    }),
    { headers: { "Content-Type": "application/json" } }
  );

export const malformedJsonReply = (status = 200): Response =>
  new Response('{"id": "1", oops', {
    status,
    headers: { "Content-Type": "application/json" },
  });

export const startMock = (script: ReadonlyArray<MockReply> = []): MockServer => {
  const queue: MockReply[] = [...script];
  const hits: MockHit[] = [];
  const server = Bun.serve({
    port: 0,
    async fetch(request: Request): Promise<Response> {
      const url = new URL(request.url);
      const body = request.body === null ? null : await request.text();
      hits.push({
        method: request.method,
        path: url.pathname,
        search: url.search,
        headers: new Headers(request.headers),
        body,
      });
      const next = queue.shift();
      if (next === undefined) return jsonReply({ ok: true });
      return typeof next === "function" ? await next() : next;
    },
  });
  return {
    origin: `http://127.0.0.1:${server.port}`,
    hits,
    push: (reply: MockReply) => {
      queue.push(reply);
    },
    stop: () => {
      server.stop(true);
    },
  };
};

/** Records the delays a retry policy would have slept, without real waiting. */
export const recordingSleep = (): { readonly delays: number[]; readonly sleep: (ms: number) => Promise<void> } => {
  const delays: number[] = [];
  return {
    delays,
    sleep: async (ms: number) => {
      delays.push(ms);
    },
  };
};
