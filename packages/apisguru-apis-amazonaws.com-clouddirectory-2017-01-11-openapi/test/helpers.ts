/**
 * Shared stateful mock HTTP harness for the chaos suites.
 *
 * Records every request (method, URL, headers, body, attempt number) and
 * delegates the response to a scripted responder so tests can simulate
 * throttling, transient outages, malformed payloads and hangs.
 */

/** One captured outbound request. */
export interface Captured {
  method: string;
  url: string;
  headers: Headers;
  body: string;
  attempt: number;
}

/** Scripted response producer. */
export type Responder = (request: Captured) => Response | Promise<Response>;

/** Mock fetch plus the request log it fills. */
export interface MockTransport {
  fetch: typeof globalThis.fetch;
  requests: Captured[];
}

/** JSON response helper. */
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

/** Builds a mock fetch that records requests and calls `responder`. */
export function mockFetch(responder: Responder): MockTransport {
  const requests: Captured[] = [];
  const fetchImpl = (async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const captured: Captured = {
      method: init?.method ?? "GET",
      url: input instanceof URL ? input.toString() : String(input),
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : "",
      attempt: requests.length + 1,
    };
    requests.push(captured);
    return responder(captured);
  }) as typeof globalThis.fetch;
  return { fetch: fetchImpl, requests };
}

/**
 * Mock fetch that never resolves until its signal aborts, mimicking a hung
 * upstream connection that only the client's timeout can break.
 */
export function hangingFetch(): typeof globalThis.fetch {
  return (async (_input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const signal = init?.signal;
    return new Promise<Response>((_resolve, reject) => {
      const fail = (): void => reject(new DOMException("The operation was aborted.", "AbortError"));
      if (signal?.aborted === true) {
        fail();
        return;
      }
      signal?.addEventListener("abort", fail);
    });
  }) as typeof globalThis.fetch;
}

/** Awaits `promise` and returns the rejection reason (fails if it resolves). */
export async function rejection(promise: Promise<unknown>): Promise<Error> {
  try {
    await promise;
  } catch (error) {
    if (error instanceof Error) {
      return error;
    }
    return new Error(String(error));
  }
  throw new Error("expected the promise to reject");
}

/** Resolves after `ms` milliseconds. */
export function delay(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

export const DIRECTORY_ARN = "arn:aws:clouddirectory:us-east-1:123456789012:directory/Ab1Cd";
export const SCHEMA_ARN = "arn:aws:clouddirectory:us-east-1:123456789012:schema/1.0";
