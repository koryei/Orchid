import type { FetchLike } from "../src/client";

/** One request observed by the stateful mock server. */
export interface MockCall {
  readonly url: string;
  readonly method: string;
  readonly headers: Headers;
  readonly body: string | undefined;
  readonly signal: AbortSignal | null | undefined;
}

/** Per-request behaviour of the mock server (stateful: receives the call index). */
export type MockHandler = (call: MockCall, index: number) => Response | Promise<Response>;

/** A stateful in-process mock HTTP server: one handler invocation per request. */
export class MockHttp {
  readonly calls: MockCall[] = [];
  private readonly handler: MockHandler;

  constructor(handler: MockHandler) {
    this.handler = handler;
  }

  readonly fetch: FetchLike = async (input, init) => {
    const call: MockCall = {
      url: String(input),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
      signal: init?.signal,
    };
    this.calls.push(call);
    return this.handler(call, this.calls.length);
  };
}

/** JSON response helper. */
export function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

/** Plain text response helper. */
export function textResponse(body: string, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(body, { status, headers });
}

/** Never settles until the request is aborted (simulates a hung upstream). */
export function hang(signal: AbortSignal | null | undefined): Promise<Response> {
  return new Promise<Response>((_resolve, reject) => {
    if (!signal) {
      return;
    }
    if (signal.aborted) {
      reject(new Error("aborted"));
      return;
    }
    signal.addEventListener("abort", () => reject(new Error("aborted")), { once: true });
  });
}

/** Resolve after `ms` milliseconds. */
export function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Milliseconds elapsed since a `performance.now()` mark. */
export function elapsedSince(start: number): number {
  return performance.now() - start;
}
