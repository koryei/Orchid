/**
 * Shared support code for the stateful chaos mock suites: a real local
 * `Bun.serve` HTTP server whose behaviour changes per request, plus small
 * response and assertion helpers.
 */

/** One request observed by the mock server. */
export interface RecordedRequest {
  readonly method: string;
  readonly url: string;
  readonly authorization: string | null;
}

/** Per-request behaviour of the mock server; `count` starts at 1. */
export type MockHandler = (request: Request, count: number) => Response | Promise<Response>;

/** Handle on a running mock server. */
export interface MockServer {
  readonly baseUrl: string;
  readonly requests: RecordedRequest[];
  stop(): void;
}

/** Start a stateful mock HTTP server on an ephemeral localhost port. */
export function startMockServer(handler: MockHandler): MockServer {
  const requests: RecordedRequest[] = [];
  const server = Bun.serve({
    port: 0,
    hostname: "127.0.0.1",
    fetch: (request) => {
      requests.push({
        method: request.method,
        url: request.url,
        authorization: request.headers.get("Authorization"),
      });
      return handler(request, requests.length);
    },
  });
  return {
    baseUrl: `http://127.0.0.1:${server.port}`,
    requests,
    stop: () => {
      void server.stop(true);
    },
  };
}

/** Run `body` against a fresh mock server and always shut the server down. */
export async function withMockServer<T>(
  handler: MockHandler,
  body: (server: MockServer) => Promise<T>
): Promise<T> {
  const server = startMockServer(handler);
  try {
    return await body(server);
  } finally {
    server.stop();
  }
}

/** JSON response with the Azure management-plane content type. */
export function jsonResponse(
  body: unknown,
  status = 200,
  headers: Record<string, string> = {}
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

/** Bodyless response, as returned by DELETE operations (204). */
export function emptyResponse(status = 204): Response {
  return new Response(null, { status });
}

/** Await a rejecting promise and return the rejection as an `Error`. */
export async function captureError(pending: Promise<unknown>): Promise<Error> {
  try {
    await pending;
  } catch (error) {
    if (error instanceof Error) {
      return error;
    }
    return new Error(String(error));
  }
  throw new Error("Expected the promise to reject");
}

/** Sleep helper for hang/timeout simulations. */
export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

export const SUBSCRIPTION = "11111111-2222-3333-4444-555555555555";
export const RESOURCE_GROUP = "chaos-rg";
export const NAMESPACE = "chaos-Namespace-1";
export const IP_RULE = "chaos-IPFilterRules-1";
