/**
 * Stateful Bun.serve mock HTTP harness shared by the chaos and OAuth race
 * suites. Every handler invocation sees the recorded request and the running
 * call counter, so a single server can change behaviour per request.
 */

/** One request as observed by the mock server. */
export interface RecordedRequest {
  readonly method: string;
  readonly path: string;
  readonly search: string;
  readonly headers: Headers;
  readonly body: string;
}

/** Per-request behaviour of the mock server. */
export type ChaosHandler = (
  request: RecordedRequest,
  call: number
) => Response | Promise<Response>;

/** Everything a test needs from a running mock server. */
export interface Harness {
  readonly baseUrl: string;
  readonly calls: readonly RecordedRequest[];
}

type BunServer = ReturnType<typeof Bun.serve>;

/** Run `body` against a fresh mock server that is always stopped afterwards. */
export async function withServer(
  handler: ChaosHandler,
  body: (harness: Harness) => Promise<void>
): Promise<void> {
  const calls: RecordedRequest[] = [];
  const server: BunServer = Bun.serve({
    port: 0,
    fetch: async (request: Request): Promise<Response> => {
      const url = new URL(request.url);
      const text = await request.text();
      const recorded: RecordedRequest = {
        method: request.method,
        path: url.pathname,
        search: url.search,
        headers: request.headers,
        body: text,
      };
      calls.push(recorded);
      return handler(recorded, calls.length);
    },
  });
  try {
    await body({ baseUrl: `http://127.0.0.1:${server.port}/api/v2`, calls });
  } finally {
    await server.stop(true);
  }
}

/** JSON response with optional status and extra headers. */
export function jsonResponse(
  payload: unknown,
  status = 200,
  headers: Record<string, string> = {}
): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

/** Empty body response, as returned by 204 endpoints. */
export function emptyResponse(status = 204): Response {
  return new Response(null, { status });
}

/** A response that never settles, forcing the client to abort. */
export function hang(): Promise<Response> {
  return new Promise<Response>(() => {
    // deliberately never settles: only an abort can end this request
  });
}

/** Recorded request at `index`, or a loud failure. */
export function callAt(calls: readonly RecordedRequest[], index: number): RecordedRequest {
  const entry = calls[index];
  if (entry === undefined) {
    throw new Error(`No request recorded at index ${index} (have ${calls.length})`);
  }
  return entry;
}
