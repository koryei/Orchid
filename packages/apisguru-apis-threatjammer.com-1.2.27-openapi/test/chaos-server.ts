/**
 * Stateful chaos mock HTTP server shared by the chaos and OAuth race suites.
 *
 * Backed by a real `Bun.serve` socket so retries, timeouts, aborts and
 * concurrent requests exercise the actual fetch stack instead of a stub.
 * The handler sees the request index and can reply per request: status,
 * body, headers, delay or an indefinite hang.
 */

export interface MockRequest {
  readonly index: number;
  readonly method: string;
  readonly path: string;
  readonly url: string;
  readonly auth: string | null;
  readonly contentType: string | null;
  readonly body: string;
}

export interface MockReply {
  readonly status?: number;
  readonly body?: string;
  readonly headers?: Record<string, string>;
  readonly delayMs?: number;
  readonly hang?: boolean;
}

export type MockHandler = (request: MockRequest) => MockReply | Promise<MockReply>;

export interface ChaosServer {
  readonly url: string;
  readonly requests: MockRequest[];
  stop(): Promise<void>;
}

const running: ChaosServer[] = [];

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/** Start a mock server on a random port and register it for `stopAllMocks`. */
export async function startMock(handler: MockHandler): Promise<ChaosServer> {
  const requests: MockRequest[] = [];
  const server = Bun.serve({
    port: 0,
    async fetch(request: Request): Promise<Response> {
      const url = new URL(request.url);
      const entry: MockRequest = {
        index: requests.length,
        method: request.method,
        path: url.pathname,
        url: url.toString(),
        auth: request.headers.get("authorization"),
        contentType: request.headers.get("content-type"),
        body: await request.text(),
      };
      requests.push(entry);
      const reply = await handler(entry);
      if (reply.delayMs !== undefined) {
        await sleep(reply.delayMs);
      }
      if (reply.hang === true) {
        return await new Promise<Response>(() => {});
      }
      return new Response(reply.body ?? "", {
        status: reply.status ?? 200,
        headers: { "content-type": "application/json", ...(reply.headers ?? {}) },
      });
    },
  });
  const chaos: ChaosServer = {
    url: `http://127.0.0.1:${server.port}`,
    requests,
    stop: async (): Promise<void> => {
      await server.stop(true);
      const index = running.indexOf(chaos);
      if (index >= 0) {
        running.splice(index, 1);
      }
    },
  };
  running.push(chaos);
  return chaos;
}

/** Stop every mock server started since the last call (use in `afterEach`). */
export async function stopAllMocks(): Promise<void> {
  for (const server of [...running]) {
    await server.stop();
  }
}

/** JSON reply helper. */
export function jsonReply(body: unknown, status = 200, headers: Record<string, string> = {}): MockReply {
  return { status, body: JSON.stringify(body), headers };
}

/** Await a promise and return the rejection reason as `unknown`. */
export async function failureOf(promise: Promise<unknown>): Promise<unknown> {
  try {
    await promise;
  } catch (error: unknown) {
    return error;
  }
  throw new Error("expected the promise to reject");
}
