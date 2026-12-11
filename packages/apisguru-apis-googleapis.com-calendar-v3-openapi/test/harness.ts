/**
 * Shared harness for the chaos suites: a stateful mock `fetch`, a real
 * `Bun.serve` HTTP mock, response builders and deadline helpers.
 */
import type { FetchLike } from "../src/client";

/** Origin used by the in-process mock so no request leaves the machine. */
export const MOCK_ORIGIN = "https://mock.orchid.test";

/** One request observed by the mock. */
export interface MockCall {
  readonly url: URL;
  readonly method: string;
  readonly headers: Headers;
  readonly body: string | null;
  /** 1-based index of this request in the mock's lifetime. */
  readonly attempt: number;
}

/** Behaviour of the mock, evaluated once per request. */
export type MockHandler<State> = (state: State, call: MockCall) => Response | Promise<Response>;

/** A stateful mock fetch plus the log of what it received. */
export interface MockResult<State> {
  readonly fetch: FetchLike;
  readonly calls: MockCall[];
  readonly state: State;
}

/**
 * Build a `FetchLike` whose answer depends on the shared mutable `state` and on
 * how many requests have already been made, so outages can heal, breakers can
 * trip and token refreshes can race exactly like the real service.
 */
export function statefulFetch<State>(state: State, handler: MockHandler<State>): MockResult<State> {
  const calls: MockCall[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const call: MockCall = {
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : null,
      attempt: calls.length + 1,
    };
    calls.push(call);
    return handler(state, call);
  };
  return { fetch: fetchImpl, calls, state };
}

/** JSON response helper. */
export function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

/** Empty response helper (204 No Content by default). */
export function emptyResponse(status = 204, headers: Record<string, string> = {}): Response {
  return new Response(null, { status, headers });
}

/** A response that never settles until its request signal aborts. */
export function hangingResponse(signal: AbortSignal | null | undefined): Promise<Response> {
  return new Promise<Response>((_resolve, reject) => {
    const fail = (): void => reject(new Error("aborted"));
    if (signal?.aborted) {
      fail();
      return;
    }
    signal?.addEventListener("abort", fail, { once: true });
  });
}

/** A real HTTP mock server on a random loopback port. */
export interface ServedMock {
  readonly baseUrl: string;
  readonly requestCount: () => number;
  stop(): void;
}

/** Start a real `Bun.serve` mock whose handler sees each incoming request. */
export function serveMock(handler: (request: Request, count: number) => Response | Promise<Response>): ServedMock {
  let count = 0;
  const server = Bun.serve({
    port: 0,
    hostname: "127.0.0.1",
    fetch: async (request) => {
      count += 1;
      return handler(request, count);
    },
  });
  return {
    baseUrl: `http://127.0.0.1:${server.port}`,
    requestCount: () => count,
    stop: () => {
      server.stop(true);
    },
  };
}

/** Race a promise against a deadline so a hung request fails the test, not the run. */
export function withDeadline<T>(promise: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const deadline = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => reject(new Error("test deadline exceeded")), ms);
  });
  return Promise.race([promise, deadline]).finally(() => {
    if (timer !== undefined) clearTimeout(timer);
  });
}

/** Settle a promise into either its value or its error. */
export async function settled(promise: Promise<unknown>): Promise<unknown> {
  try {
    return await promise;
  } catch (error) {
    return error;
  }
}

/** Narrow a settled value to an Error, failing loudly when it is not one. */
export function asError(value: unknown): Error {
  if (value instanceof Error) {
    return value;
  }
  throw new Error("expected an Error instance");
}

/** Build a deeply nested object for depth-limit tests. */
export function nested(depth: number): Record<string, unknown> {
  const root: Record<string, unknown> = {};
  let cursor = root;
  for (let i = 0; i < depth; i += 1) {
    const next: Record<string, unknown> = {};
    cursor.child = next;
    cursor = next;
  }
  return root;
}

/** Resolve after `ms` milliseconds. */
export function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
