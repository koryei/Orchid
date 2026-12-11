import type { FetchLike } from "../src/client";

/** One request observed by the stateful mock transport. */
export interface Recorded {
  readonly url: string;
  readonly method: string;
  readonly headers: Headers;
  readonly body: string | undefined;
}

/** Mock transport plus the requests it recorded. */
export interface Mock {
  readonly fetch: FetchLike;
  readonly calls: Recorded[];
}

/** Handler invoked once per request with the 1-based call number. */
export type MockHandler = (call: number, url: URL, init: RequestInit | undefined) => Response | Promise<Response>;

/** Build a stateful mock transport whose behaviour changes per request. */
export function mockFetch(handler: MockHandler): Mock {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return handler(calls.length, url, init);
  };
  return { fetch: fetchImpl, calls };
}

/** JSON response helper. */
export function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

/** Empty response helper (204 style). */
export function empty(status: number): Response {
  return new Response(null, { status });
}

/** Raw text response helper. */
export function text(body: string, status = 200): Response {
  return new Response(body, { status, headers: { "Content-Type": "application/json" } });
}

/** A body stream that emits one chunk and then fails mid-flight. */
export function truncated(chunk: string): Response {
  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(encoder.encode(chunk));
      controller.error(new Error("stream truncated"));
    },
  });
  return new Response(stream, { status: 200, headers: { "Content-Type": "application/json" } });
}

/** Await a promise and return the rejection reason. */
export async function rejection(promise: Promise<unknown>): Promise<unknown> {
  try {
    await promise;
  } catch (error) {
    return error;
  }
  throw new Error("expected the promise to reject");
}

/** Small async delay used by refresh-race tests. */
export function delay(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/** Elapsed milliseconds since a `performance.now()` mark. */
export function since(mark: number): number {
  return performance.now() - mark;
}
