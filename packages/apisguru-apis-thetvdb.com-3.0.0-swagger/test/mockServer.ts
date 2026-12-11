import type { FetchLike } from "../src/client";

/** One recorded request as seen by the stateful mock server. */
export interface MockRequest {
  readonly url: URL;
  readonly method: string;
  readonly headers: Headers;
  readonly body: string | undefined;
  readonly call: number;
  readonly signal: AbortSignal | undefined;
}

/** Handler that decides the response for a single request. */
export type MockHandler = (request: MockRequest) => Response | Promise<Response>;

/** Stateful mock HTTP server: every request is recorded and answered by the handler. */
export interface MockServer {
  readonly fetch: FetchLike;
  readonly requests: MockRequest[];
  reset(): void;
}

/** Build a stateful mock server whose behaviour can change on every request. */
export function mockServer(handler: MockHandler): MockServer {
  const requests: MockRequest[] = [];
  const fetch: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const request: MockRequest = {
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
      call: requests.length + 1,
      signal: init?.signal ?? undefined,
    };
    requests.push(request);
    return handler(request);
  };
  return {
    fetch,
    requests,
    reset: () => {
      requests.length = 0;
    },
  };
}

/** JSON response helper with optional extra headers. */
export function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

/** Raw text response helper for malformed payloads. */
export function text(body: string, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(body, { status, headers });
}

/** Empty body response, e.g. the 204 No Content case. */
export function empty(status = 204, headers: Record<string, string> = {}): Response {
  return new Response(null, { status, headers });
}

/**
 * Never settles until the caller aborts: models a hung upstream socket so the
 * AbortController timeout path is exercised for real.
 */
export function hang(signal: AbortSignal | undefined): Promise<Response> {
  return new Promise<Response>((_resolve, reject) => {
    if (signal?.aborted) {
      reject(new Error("aborted"));
      return;
    }
    signal?.addEventListener("abort", () => reject(new Error("aborted")), { once: true });
  });
}

/** Replay a fixed sequence of responses, repeating the last step forever. */
export function scripted(steps: readonly (Response | MockHandler)[]): MockHandler {
  let index = 0;
  return (request) => {
    const step = steps[Math.min(index, steps.length - 1)];
    index += 1;
    if (step === undefined) {
      return json({ data: [] });
    }
    return typeof step === "function" ? step(request) : step.clone();
  };
}

/** Resolve after the given number of milliseconds. */
export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}
