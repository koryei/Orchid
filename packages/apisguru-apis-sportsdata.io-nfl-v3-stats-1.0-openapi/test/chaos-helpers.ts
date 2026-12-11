/**
 * Stateful mock HTTP server shared by the chaos suites.
 *
 * Every step is consumed in request order and the last step repeats, so a
 * mock can describe a real outage sequence (429, then 503, then a hang)
 * instead of a single static response.
 */

/** One request observed by the mock. */
export interface RecordedCall {
  readonly url: string;
  readonly method: string;
  readonly headers: Headers;
  readonly signal: AbortSignal | undefined;
  readonly index: number;
}

/** Behaviour of one request: a fixed response or a function of the call. */
export type Step = (call: RecordedCall) => Response | Promise<Response>;

/** Mock server handle: the fetch implementation plus every recorded call. */
export interface MockServer {
  readonly fetch: typeof globalThis.fetch;
  readonly calls: RecordedCall[];
}

/** Builds a stateful mock fetch from an ordered list of steps. */
export function statefulServer(steps: Step[]): MockServer {
  const calls: RecordedCall[] = [];
  const impl = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    const index = calls.length;
    const call: RecordedCall = {
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      signal: init?.signal ?? undefined,
      index,
    };
    calls.push(call);
    const step = steps[Math.min(index, steps.length - 1)];
    if (step === undefined) {
      throw new Error("stateful mock has no step");
    }
    return step(call);
  };
  return { fetch: impl as unknown as typeof globalThis.fetch, calls };
}

/** JSON response helper. */
export function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

/** Plain text response helper. */
export function text(body: string, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(body, { status, headers });
}

/** Empty response helper, for 204 / body-less statuses. */
export function empty(status = 204): Response {
  return new Response(null, { status });
}

/** Never resolves until the request is aborted, mimicking a stalled upstream. */
export function hang(call: RecordedCall): Promise<Response> {
  return new Promise<Response>((_resolve, reject) => {
    const signal = call.signal;
    const fail = (): void => reject(new DOMException("The operation was aborted.", "AbortError"));
    if (signal?.aborted === true) {
      fail();
      return;
    }
    signal?.addEventListener("abort", fail, { once: true });
  });
}

/** Rejected request helper, for simulated network failures. */
export function networkError(message = "socket hang up"): Step {
  return () => Promise.reject(new Error(message));
}

/**
 * Normalizes fixed responses into steps.
 *
 * A `Response` body can only be read once, and the last step repeats, so each
 * fixed response is cloned on every request instead of being handed out twice.
 */
export function sequence(...entries: Array<Response | Step>): Step[] {
  return entries.map((entry) => {
    if (typeof entry === "function") {
      return entry;
    }
    const template = entry;
    return () => template.clone();
  });
}

/** Collects the outcome of a promise without letting it escape. */
export async function settle(promise: Promise<unknown>): Promise<unknown> {
  try {
    return await promise;
  } catch (error) {
    return error;
  }
}
