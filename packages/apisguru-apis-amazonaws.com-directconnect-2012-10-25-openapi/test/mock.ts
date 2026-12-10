/**
 * Stateful mock HTTP transport used by the chaos and OAuth race suites.
 *
 * Each route is a queue of scripted responses; the mock records every request
 * so tests can assert on retry counts, headers and bodies.
 */

export interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
  signal: AbortSignal | undefined;
}

export type Responder = (call: RecordedCall, attempt: number) => Response | Promise<Response>;

export interface MockTransport {
  fetch: typeof globalThis.fetch;
  calls: RecordedCall[];
}

/** Builds a fetch implementation backed by one responder. */
export function mockFetch(responder: Responder): MockTransport {
  const calls: RecordedCall[] = [];
  const impl = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url =
      typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    const call: RecordedCall = {
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
      signal: init?.signal ?? undefined,
    };
    calls.push(call);
    return responder(call, calls.length);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

/** A JSON response with the AWS JSON 1.1 content type. */
export function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/x-amz-json-1.1" },
  });
}

/** A plain-text error response, optionally carrying `Retry-After`. */
export function text(body: string, status: number, headers: Record<string, string> = {}): Response {
  return new Response(body, { status, headers });
}

/** An empty 204 response, as returned by operations with no payload. */
export function noContent(): Response {
  return new Response(null, { status: 204 });
}

/** Returns the recorded call at `index`, failing loudly when absent. */
export function callAt(calls: RecordedCall[], index: number): RecordedCall {
  const call = calls[index];
  if (call === undefined) {
    throw new Error(`no recorded call at index ${index}`);
  }
  return call;
}
