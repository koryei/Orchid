/**
 * Stateful local HTTP mock used by the chaos suites.
 *
 * A real `Bun.serve` instance records every request and answers with whatever
 * the per-call reply function decides: a `Response`, or `"hang"` to simulate a
 * server that never answers (exercised through AbortController timeouts).
 */
export interface MockCall {
  readonly method: string;
  readonly url: URL;
  readonly headers: Headers;
  readonly body: string | undefined;
}

export type MockReply = Response | "hang";

/** A reply, or a factory producing a fresh reply (responses are single-use). */
export type MockReplyInput = MockReply | (() => MockReply);

export type ReplyFn = (call: MockCall, index: number) => MockReplyInput | Promise<MockReplyInput>;

export interface MockHandle {
  readonly baseUrl: string;
  readonly calls: MockCall[];
  stop(): void;
}

/** JSON response helper with optional extra headers. */
export function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

/** Start a mock server whose behaviour can change on every request. */
export function startMock(reply: ReplyFn): MockHandle {
  const calls: MockCall[] = [];
  const server = Bun.serve({
    port: 0,
    async fetch(request: Request): Promise<Response> {
      const hasBody = request.method !== "GET" && request.method !== "HEAD";
      const call: MockCall = {
        method: request.method,
        url: new URL(request.url),
        headers: request.headers,
        body: hasBody ? await request.text() : undefined,
      };
      calls.push(call);
      const decided = await reply(call, calls.length - 1);
      const next = typeof decided === "function" ? decided() : decided;
      if (next === "hang") {
        return new Promise<Response>(() => {});
      }
      return next;
    },
  });
  return {
    baseUrl: `http://127.0.0.1:${server.port}`,
    calls,
    stop: (): void => {
      server.stop(true);
    },
  };
}

/** Reply with each entry of `replies` in order, repeating the last one. */
export function sequence(...replies: MockReplyInput[]): ReplyFn {
  return (_call, index) => {
    const entry = replies[Math.min(index, replies.length - 1)];
    if (entry === undefined) {
      return json({});
    }
    return typeof entry === "function" ? entry() : entry;
  };
}

/** Measure milliseconds elapsed while running `fn`. */
export async function timed(fn: () => Promise<unknown>): Promise<number> {
  const start = performance.now();
  await fn().catch(() => undefined);
  return performance.now() - start;
}

/** Reserve then release an ephemeral port so tests can target a closed one. */
export function closedPortUrl(): string {
  const probe = Bun.serve({ port: 0, fetch: () => new Response("") });
  const port = probe.port;
  probe.stop(true);
  return `http://127.0.0.1:${port}`;
}
