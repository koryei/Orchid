/**
 * Stateful local HTTP mock used by the chaos suite.
 *
 * Every request is recorded and handed to a per-test handler, so a single
 * server can change its behaviour from request to request (429 with
 * `Retry-After`, 502/503/504 outages, hangs, malformed JSON, empty 204).
 */

/** One request observed by the mock. */
export interface Recorded {
  readonly url: string;
  readonly method: string;
  readonly headers: Headers;
  readonly body: string | undefined;
}

/** Per-request behaviour: a response, a promise or a hang. */
export type MockHandler = (url: URL, request: Request, call: number) => Response | Promise<Response> | "hang";

/** Handle to a running mock server. */
export interface MockServer {
  readonly baseUrl: string;
  readonly recorded: Recorded[];
  readonly hitCount: () => number;
  readonly stop: () => void;
}

/** Start a stateful mock on an ephemeral port. */
export function startMock(handler: MockHandler): MockServer {
  const recorded: Recorded[] = [];
  const server = Bun.serve({
    port: 0,
    fetch: async (request) => {
      const url = new URL(request.url);
      const body = request.method === "GET" || request.method === "HEAD" ? undefined : await request.text();
      recorded.push({ url: url.toString(), method: request.method, headers: new Headers(request.headers), body });
      const result = handler(url, request, recorded.length);
      if (result === "hang") {
        return await new Promise<Response>(() => {
          // Intentionally never settles: the client must abort.
        });
      }
      return result;
    },
  });
  return {
    baseUrl: `http://127.0.0.1:${server.port}`,
    recorded,
    hitCount: () => recorded.length,
    stop: () => {
      server.stop(true);
    },
  };
}

/** A JSON response. */
export function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

/** A response with no body at all. */
export function empty(status = 204): Response {
  return new Response(null, { status });
}

/** The workspace every test is scoped to. */
export const SCOPE = {
  subscriptionId: "11111111-2222-3333-4444-555555555555",
  resourceGroupName: "rg-ml",
  workspaceName: "ws-ml",
} as const;

export const EXPERIMENT = "exp-1";
export const RUN = "run-1";

/** Resolve after `ms` milliseconds. */
export function delay(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}
