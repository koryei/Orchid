/**
 * Test doubles for the stateful chaos suite.
 *
 * `startMock` boots a real local HTTP server whose behaviour changes per
 * request (429 with Retry-After, 502/503/504, a stall for timeouts, malformed
 * JSON, an empty 204), so the SDK is exercised over a real socket instead of a
 * stubbed fetch. `createFetchStub` is the in-process variant used for
 * concurrency and benchmark loops.
 */

/** One request as observed by a mock. */
export interface RecordedRequest {
  url: string;
  method: string;
  target: string | null;
  authorization: string | null;
  body: string | undefined;
}

/** Decides what a mock answers for request number `index`. */
export type Behaviour = (request: RecordedRequest, index: number) => Response | Promise<Response>;

/** Handle on a running mock server. */
export interface MockHandle {
  readonly baseUrl: string;
  readonly requests: RecordedRequest[];
  stop(): void;
}

const active: MockHandle[] = [];

function record(request: Request, body: string | undefined): RecordedRequest {
  return {
    url: request.url,
    method: request.method,
    target: request.headers.get("X-Amz-Target"),
    authorization: request.headers.get("Authorization"),
    body,
  };
}

/** Starts a local server replaying `behaviours` in order (last one repeats). */
export function startMock(behaviours: Behaviour[]): MockHandle {
  const requests: RecordedRequest[] = [];
  const server = Bun.serve({
    port: 0,
    async fetch(request: Request): Promise<Response> {
      const body = await request.text();
      const entry = record(request, body);
      requests.push(entry);
      const index = requests.length - 1;
      const behaviour = behaviours[Math.min(index, behaviours.length - 1)];
      if (behaviour === undefined) {
        return new Response("no behaviour", { status: 500 });
      }
      return behaviour(entry, index);
    },
  });
  const handle: MockHandle = {
    baseUrl: server.url.origin,
    requests,
    stop: () => {
      server.stop(true);
    },
  };
  active.push(handle);
  return handle;
}

/** Stops every mock started by the current test file. */
export function stopAllMocks(): void {
  while (active.length > 0) {
    active.pop()?.stop();
  }
}

/** A JSON response with the AWS JSON 1.1 content type. */
export function jsonResponse(
  body: unknown,
  status = 200,
  headers: Record<string, string> = {}
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/x-amz-json-1.1", ...headers },
  });
}

/** A text response, used for malformed payloads and gateway errors. */
export function textResponse(
  text: string,
  status = 200,
  headers: Record<string, string> = {}
): Response {
  return new Response(text, { status, headers });
}

/**
 * A response that never arrives, forcing the client to time out or abort.
 * It never settles, so stopping the mock server cannot race a late reply.
 */
export function stall(): Promise<Response> {
  return new Promise(() => {
    // Intentionally never resolves.
  });
}

/** In-process fetch stub with per-call behaviour, for tight loops. */
export function createFetchStub(behaviour: Behaviour): {
  fetch: typeof globalThis.fetch;
  requests: RecordedRequest[];
} {
  const requests: RecordedRequest[] = [];
  const impl = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url =
      typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    const headers = new Headers(init?.headers);
    const entry: RecordedRequest = {
      url,
      method: init?.method ?? "GET",
      target: headers.get("X-Amz-Target"),
      authorization: headers.get("Authorization"),
      body: typeof init?.body === "string" ? init.body : undefined,
    };
    requests.push(entry);
    return behaviour(entry, requests.length - 1);
  };
  return { fetch: impl as typeof globalThis.fetch, requests };
}

/** Waits for queued timer callbacks to run. */
export function tick(ms = 0): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}
