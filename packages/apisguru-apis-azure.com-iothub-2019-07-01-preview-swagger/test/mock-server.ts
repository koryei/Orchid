/**
 * Stateful local HTTP mock used by the chaos suites.
 *
 * Each request is recorded and handed to a per-test script that decides the
 * reply from the request index, so one server can replay 429/502/503/504
 * storms, hangs, malformed payloads and empty 204 responses.
 */

/** One request observed by the mock server. */
export interface RecordedRequest {
  readonly method: string;
  readonly path: string;
  readonly search: string;
  readonly headers: Headers;
  readonly body: string;
}

/** A scripted reply: a response, or a deliberate hang. */
export type Reply = Response | "hang";

/** Per-request behaviour of the mock server (1-based index). */
export type Script = (request: RecordedRequest, index: number) => Reply;

/** Running mock server handle. */
export interface MockServer {
  readonly baseUrl: string;
  readonly requests: RecordedRequest[];
  stop(): void;
}

/** How long a scripted hang keeps the socket open before replying. */
const HANG_MS = 150;

/** JSON response helper. */
export function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

/** Response without a body (204 by default). */
export function empty(status = 204): Response {
  return new Response(null, { status });
}

/** Response whose body is not valid JSON. */
export function raw(body: string, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(body, { status, headers: { "Content-Type": "text/plain", ...headers } });
}

/** Start a mock server driven by the given script. */
export function startServer(script: Script): MockServer {
  const requests: RecordedRequest[] = [];
  const server = Bun.serve({
    port: 0,
    async fetch(request: Request): Promise<Response> {
      const url = new URL(request.url);
      const recorded: RecordedRequest = {
        method: request.method,
        path: url.pathname,
        search: url.search,
        headers: request.headers,
        body: await request.text(),
      };
      requests.push(recorded);
      const reply = script(recorded, requests.length);
      if (reply === "hang") {
        await Bun.sleep(HANG_MS);
        return json({ hung: true });
      }
      return reply;
    },
  });
  return {
    baseUrl: `http://127.0.0.1:${server.port}`,
    requests,
    stop: () => {
      server.stop(true);
    },
  };
}

/** Run a test body against a fresh mock server, always shutting it down. */
export async function withServer<T>(script: Script, run: (server: MockServer) => Promise<T>): Promise<T> {
  const server = startServer(script);
  try {
    return await run(server);
  } finally {
    server.stop();
  }
}
