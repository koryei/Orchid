/**
 * Shared stateful mock HTTP helpers for the chaos test suites.
 */
export interface Recorded {
  method: string;
  url: string;
  headers: Headers;
  body: string | undefined;
  signal: AbortSignal | null;
}

/** Produces the next mock response for a recorded request. */
export type Responder = (req: Recorded, call: number) => Response | Promise<Response>;

/** A step of a deterministic response sequence. */
export type Step = Response | Error | ((req: Recorded, call: number) => Response | Promise<Response>);

export interface FetchMock {
  fetch: typeof globalThis.fetch;
  calls: Recorded[];
}

/** Wrap a responder into a fetch-compatible function that records every call. */
export function createFetchMock(responder: Responder): FetchMock {
  const calls: Recorded[] = [];
  const fetchImpl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const req: Recorded = {
      method: init?.method ?? "GET",
      url: String(input),
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
      signal: init?.signal ?? null,
    };
    calls.push(req);
    return responder(req, calls.length);
  };
  return { fetch: fetchImpl as typeof globalThis.fetch, calls };
}

/**
 * Build a responder replaying a fixed sequence of steps; the final step keeps
 * repeating. Responses are cloned so a body is never consumed twice.
 */
export function sequence(...steps: Step[]): Responder {
  return (req, call) => {
    const step = steps[Math.min(call - 1, steps.length - 1)];
    if (step === undefined) throw new Error("sequence has no steps");
    if (step instanceof Error) throw step;
    if (typeof step === "function") return step(req, call);
    return step.clone();
  };
}

/** JSON response with a 200 status by default. */
export function jsonResponse(body: unknown, init: ResponseInit = {}): Response {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { "Content-Type": "application/json" },
    ...init,
  });
}

/** Twilio-style error response. */
export function errorResponse(status: number, body: unknown, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

/** Responder that never settles until the request is aborted. */
export const hangingResponder: Responder = (req) =>
  new Promise<Response>((_resolve, reject) => {
    const abort = (): void => reject(new DOMException("Aborted", "AbortError"));
    if (req.signal?.aborted) {
      abort();
      return;
    }
    req.signal?.addEventListener("abort", abort, { once: true });
  });

/** Fetch implementation that always hangs until aborted. */
export const hangingFetch: typeof globalThis.fetch = createFetchMock(hangingResponder).fetch;

/** Resolve after the given number of milliseconds. */
export function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Elapsed milliseconds since a `performance.now()` start mark. */
export function elapsedSince(start: number): number {
  return performance.now() - start;
}

/** Collect a rejection as a value so assertions can inspect it. */
export async function settle(promise: Promise<unknown>): Promise<unknown> {
  try {
    return await promise;
  } catch (error) {
    return error;
  }
}
