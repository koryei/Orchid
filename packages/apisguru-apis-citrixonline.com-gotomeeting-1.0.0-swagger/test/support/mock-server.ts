/**
 * Stateful mock HTTP server used by the chaos suite.
 *
 * Every incoming request is recorded and answered from a scripted queue (or a
 * per-request handler), so a single test can make the server rate-limit,
 * fail, hang, truncate or recover exactly when it needs to.
 */

export interface MockReply {
  readonly status: number;
  readonly body?: string;
  readonly headers?: Record<string, string>;
  readonly delayMs?: number;
  readonly hang?: boolean;
}

export interface MockRequest {
  readonly method: string;
  readonly path: string;
  readonly url: string;
  readonly headers: Headers;
  readonly body: string | undefined;
}

export type MockHandler = (request: MockRequest, index: number) => MockReply | undefined;

export interface MockServer {
  readonly origin: string;
  readonly requests: MockRequest[];
  enqueue(...replies: MockReply[]): void;
  setHandler(handler: MockHandler | null): void;
  queued(): number;
  reset(): void;
  stop(): void;
}

const DEFAULT_REPLY: MockReply = { status: 200, body: "[]" };

export function startMockServer(): MockServer {
  const queue: MockReply[] = [];
  const requests: MockRequest[] = [];
  let handler: MockHandler | null = null;

  const server = Bun.serve({
    port: 0,
    hostname: "127.0.0.1",
    async fetch(raw: Request): Promise<Response> {
      const url = new URL(raw.url);
      const text = await raw.text();
      const request: MockRequest = {
        method: raw.method,
        path: url.pathname,
        url: url.toString(),
        headers: new Headers(raw.headers),
        body: text.length > 0 ? text : undefined,
      };
      const index = requests.length;
      requests.push(request);

      const scripted = handler === null ? undefined : handler(request, index);
      const reply = scripted ?? queue.shift() ?? DEFAULT_REPLY;

      if (reply.delayMs !== undefined && reply.delayMs > 0) {
        await new Promise<void>((resolve) => {
          setTimeout(resolve, reply.delayMs);
        });
      }
      if (reply.hang === true) {
        return new Promise<Response>(() => undefined);
      }

      const headers = new Headers(reply.headers ?? {});
      if (reply.body !== undefined && !headers.has("Content-Type")) {
        headers.set("Content-Type", "application/json");
      }
      return new Response(reply.body ?? null, { status: reply.status, headers });
    },
  });

  return {
    origin: `http://127.0.0.1:${server.port}`,
    requests,
    enqueue: (...replies: MockReply[]): void => {
      queue.push(...replies);
    },
    setHandler: (next: MockHandler | null): void => {
      handler = next;
    },
    queued: (): number => queue.length,
    reset: (): void => {
      queue.length = 0;
      requests.length = 0;
      handler = null;
    },
    stop: (): void => {
      server.stop(true);
    },
  };
}
