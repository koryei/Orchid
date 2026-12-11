/**
 * Stateful in-process mock HTTP server used by the chaos and OAuth race
 * suites. Its behaviour changes per request: queued replies, a responder
 * function, hangs, delays, malformed or truncated bodies.
 */

/** One scripted HTTP reply. */
export interface Reply {
  readonly status?: number;
  readonly body?: string;
  readonly headers?: Record<string, string>;
  readonly delayMs?: number;
  readonly hang?: boolean;
  readonly truncated?: boolean;
}

/** One recorded inbound request. */
export interface Hit {
  readonly method: string;
  readonly path: string;
  readonly search: string;
}

/** Handle over the running mock server. */
export interface MockServer {
  readonly url: string;
  readonly hits: readonly Hit[];
  enqueue(...replies: readonly Reply[]): void;
  setDefault(reply: Reply): void;
  setResponder(fn: ((hit: Hit, index: number) => Reply | undefined) | null): void;
  reset(): void;
  stop(): void;
}

const encoder = new TextEncoder();
const FALLBACK_MS = 5_000;

/** Start a mock server on an ephemeral port. */
export function startMock(): MockServer {
  const hits: Hit[] = [];
  let queue: Reply[] = [];
  let defaultReply: Reply = { status: 200, body: "{}" };
  let responder: ((hit: Hit, index: number) => Reply | undefined) | null = null;

  const server = Bun.serve({
    port: 0,
    fetch: async (req) => {
      const url = new URL(req.url);
      const hit: Hit = { method: req.method, path: url.pathname, search: url.search };
      hits.push(hit);
      const index = hits.length - 1;
      const reply = queue.shift() ?? responder?.(hit, index) ?? defaultReply;

      if (reply.hang === true) {
        await new Promise<void>((resolve) => {
          req.signal.addEventListener("abort", () => resolve(), { once: true });
          setTimeout(resolve, FALLBACK_MS);
        });
        return new Response("", { status: 200 });
      }
      if (reply.delayMs !== undefined) {
        await Bun.sleep(reply.delayMs);
      }
      const status = reply.status ?? 200;
      const body = reply.body ?? "";
      const headers = { "Content-Type": "application/json", ...(reply.headers ?? {}) };
      if (reply.truncated === true) {
        const cut = body.slice(0, Math.max(1, body.length - 4));
        const stream = new ReadableStream<Uint8Array>({
          start(controller) {
            controller.enqueue(encoder.encode(cut));
            controller.close();
          },
        });
        return new Response(stream, { status, headers });
      }
      return new Response(body, { status, headers });
    },
  });

  return {
    url: server.url.origin,
    hits,
    enqueue: (...replies: readonly Reply[]) => {
      queue.push(...replies);
    },
    setDefault: (reply: Reply) => {
      defaultReply = reply;
    },
    setResponder: (fn) => {
      responder = fn;
    },
    reset: () => {
      queue = [];
      responder = null;
      defaultReply = { status: 200, body: "{}" };
      hits.length = 0;
    },
    stop: () => {
      server.stop(true);
    },
  };
}

/** Extract the `name` of an unknown thrown value without widening to any. */
export function errorName(error: unknown): string {
  if (typeof error === "object" && error !== null && "name" in error) {
    return String((error as { name: unknown }).name);
  }
  return "";
}

/** Extract the `message` of an unknown thrown value. */
export function errorMessage(error: unknown): string {
  if (error instanceof Error) {
    return error.message;
  }
  if (typeof error === "object" && error !== null && "message" in error) {
    return String((error as { message: unknown }).message);
  }
  return String(error);
}
