/**
 * Shared chaos-test utilities.
 *
 * Everything here is deterministic: the fetch mocks are pure functions of the
 * request sequence, so a failing chaos test always reproduces.
 */

/** One request captured by {@link mockFetch}. */
export interface RecordedCall {
  readonly url: string;
  readonly method: string;
  readonly headers: Headers;
  readonly body: string | undefined;
}

/** Per-request behaviour of a mock server. */
export type Responder = (call: RecordedCall, index: number) => Response | Promise<Response>;

/** A recording fetch implementation plus every call it received. */
export interface MockFetch {
  readonly fetch: typeof globalThis.fetch;
  readonly calls: RecordedCall[];
}

/** Wraps `responder` in a fetch-compatible function that records every call. */
export function mockFetch(responder: Responder): MockFetch {
  const calls: RecordedCall[] = [];
  const impl = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url =
      typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    const call: RecordedCall = {
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    };
    calls.push(call);
    return responder(call, calls.length - 1);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

/** JSON response with an optional status and extra headers. */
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

/** Plain-text response, used for truncated or malformed payloads. */
export function textResponse(
  body: string,
  status = 200,
  headers: Record<string, string> = {}
): Response {
  return new Response(body, { status, headers });
}

/** Empty response, matching a 204 or a body-less 200. */
export function emptyResponse(status = 204, headers: Record<string, string> = {}): Response {
  return new Response(null, { status, headers });
}

/** Reads a recorded call, failing loudly when the index does not exist. */
export function callAt(calls: readonly RecordedCall[], index: number): RecordedCall {
  const call = calls[index];
  if (call === undefined) {
    throw new Error(`no recorded call at index ${index}`);
  }
  return call;
}

/**
 * Fetch implementation that never settles until the request signal aborts,
 * which is exactly what a stuck upstream socket looks like.
 */
export function hangingFetch(): typeof globalThis.fetch {
  const impl = (_input: string | URL | Request, init?: RequestInit): Promise<Response> =>
    new Promise<Response>((_resolve, reject) => {
      const signal = init?.signal;
      const fail = (): void => {
        reject(new DOMException("The operation was aborted.", "AbortError"));
      };
      if (signal?.aborted === true) {
        fail();
        return;
      }
      signal?.addEventListener("abort", fail, { once: true });
    });
  return impl as typeof globalThis.fetch;
}

/** Rejects with an abort error after `ms`, as a socket timeout would. */
export function slowReject(ms: number): Promise<Response> {
  return new Promise<Response>((_resolve, reject) => {
    setTimeout(() => {
      reject(new DOMException("The operation was aborted.", "AbortError"));
    }, ms);
  });
}

/** Resolves after `ms`, used to interleave concurrent operations. */
export function delay(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}
