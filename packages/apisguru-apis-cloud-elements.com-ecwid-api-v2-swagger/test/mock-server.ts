/**
 * Stateful mock HTTP server used by the chaos suites.
 *
 * Each incoming request is recorded and answered by a per-test script, so a
 * single server can flip between 429, 5xx, hangs, malformed bodies and healthy
 * responses as the test drives it.
 */

/** One scripted answer. */
export interface Reply {
  readonly status?: number;
  readonly body?: string;
  readonly headers?: Record<string, string>;
  readonly delayMs?: number;
}

/** A request observed by the mock server. */
export interface RecordedRequest {
  readonly url: string;
  readonly method: string;
  readonly headers: Headers;
  readonly body: string;
}

/** Handle on a running mock server. */
export interface MockServer {
  /** API root passed as `baseUrl` to the SDK client. */
  readonly base: string;
  /** OAuth token endpoint served by the same server. */
  readonly oauthUrl: string;
  /** Every request the server has seen, in order. */
  readonly requests: RecordedRequest[];
  stop(): void;
}

const running: MockServer[] = [];

/** Start a mock server whose behaviour is decided by `reply`. */
export function startServer(
  reply: (request: RecordedRequest, call: number) => Reply | Promise<Reply>
): MockServer {
  const requests: RecordedRequest[] = [];
  const server = Bun.serve({
    port: 0,
    async fetch(request) {
      const body = await request.text();
      const recorded: RecordedRequest = {
        url: request.url,
        method: request.method,
        headers: request.headers,
        body,
      };
      requests.push(recorded);
      const answer = await reply(recorded, requests.length);
      const delay = answer.delayMs;
      if (delay !== undefined && delay > 0) {
        await new Promise<void>((resolve) => {
          setTimeout(resolve, delay);
        });
      }
      return new Response(answer.body ?? "", {
        status: answer.status ?? 200,
        headers: answer.headers,
      });
    },
  });
  const mock: MockServer = {
    base: `http://127.0.0.1:${server.port}/elements/api-v2`,
    oauthUrl: `http://127.0.0.1:${server.port}/oauth/token`,
    requests,
    stop: () => {
      server.stop(true);
    },
  };
  running.push(mock);
  return mock;
}

/** Stop every server started by {@link startServer}. */
export function stopServers(): void {
  while (running.length > 0) {
    const mock = running.pop();
    mock?.stop();
  }
}

/** JSON answer helper. */
export function jsonReply(body: unknown, status = 200, headers: Record<string, string> = {}): Reply {
  return { status, body: JSON.stringify(body), headers: { "Content-Type": "application/json", ...headers } };
}

/** Number of recorded requests whose URL contains `fragment`. */
export function countPath(requests: readonly RecordedRequest[], fragment: string): number {
  return requests.filter((entry) => entry.url.includes(fragment)).length;
}
