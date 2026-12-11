/**
 * Stateful chaos mock HTTP server shared by the chaos and OAuth race suites.
 *
 * Every request is recorded (method, path, bearer token, api-version, body) and
 * answered by a per-test script, so the server can behave differently on each
 * and every call: 429 with `Retry-After`, 502/503/504 outages, hangs for the
 * timeout, malformed JSON, empty 204 responses, and so on.
 */

/** One request observed by the mock server. */
export interface SeenRequest {
  readonly method: string;
  readonly path: string;
  readonly authorization: string | null;
  readonly apiVersion: string | null;
  readonly body: string;
}

/** Per-request behaviour of the mock: `index` is the zero-based call number. */
export type ChaosScript = (request: SeenRequest, index: number) => Response | Promise<Response>;

/** A running mock server plus everything it observed. */
export interface MockServer {
  readonly baseUrl: string;
  readonly seen: SeenRequest[];
  readonly fetch: (input: string | URL | Request, init?: RequestInit) => Promise<Response>;
  stop(): Promise<void>;
}

const openServers: MockServer[] = [];

/** Build a JSON response. */
export function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

/** Build a plain-text response (used for malformed JSON payloads). */
export function textResponse(body: string, status = 200): Response {
  return new Response(body, { status, headers: { "Content-Type": "text/plain" } });
}

/** Build an empty response, e.g. the 204 returned by DELETE operations. */
export function emptyResponse(status = 204): Response {
  return new Response(null, { status });
}

/** Start a mock server on an ephemeral port and register it for cleanup. */
export async function startServer(script: ChaosScript): Promise<MockServer> {
  const seen: SeenRequest[] = [];
  const server = Bun.serve({
    port: 0,
    async fetch(request: Request): Promise<Response> {
      const url = new URL(request.url);
      const record: SeenRequest = {
        method: request.method,
        path: url.pathname,
        authorization: request.headers.get("authorization"),
        apiVersion: url.searchParams.get("api-version"),
        body: await request.text(),
      };
      seen.push(record);
      return script(record, seen.length - 1);
    },
  });
  const mock: MockServer = {
    baseUrl: server.url.origin,
    seen,
    fetch: (input, init) => fetch(input, init),
    stop: async () => {
      await server.stop(true);
    },
  };
  openServers.push(mock);
  return mock;
}

/** Stop every server started by this test file. */
export async function stopAllServers(): Promise<void> {
  while (openServers.length > 0) {
    const mock = openServers.pop();
    if (mock) {
      await mock.stop();
    }
  }
}

/** Resolve after `ms` milliseconds. */
export function delay(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}
