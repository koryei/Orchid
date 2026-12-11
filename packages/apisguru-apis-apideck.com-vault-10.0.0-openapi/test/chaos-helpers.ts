/**
 * Shared building blocks for the stateful chaos suites: an injectable fetch
 * that records every call, deterministic response factories, and a hanging
 * response that only settles when the client aborts it.
 */
import type { FetchLike } from "../src/client";

export interface Recorded {
  readonly url: string;
  readonly method: string;
  readonly headers: Headers;
  readonly body: string | null;
}

export interface MockResult {
  readonly fetch: FetchLike;
  readonly calls: Recorded[];
}

export type MockHandler = (
  url: URL,
  init: RequestInit | undefined,
  call: number
) => Response | Promise<Response>;

export function mockFetch(handler: MockHandler): MockResult {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    const body = typeof init?.body === "string" ? init.body : null;
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers, body });
    return handler(url, init, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

export function json(
  body: unknown,
  status = 200,
  headers: Record<string, string> = {}
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

export function raw(body: string, status = 200, contentType = "text/plain"): Response {
  return new Response(body, { status, headers: { "Content-Type": contentType } });
}

export function empty(status = 204): Response {
  return new Response(null, { status });
}

/** Response that never settles on its own, but rejects when the signal aborts. */
export function hang(init: RequestInit | undefined, ms = 5_000): Promise<Response> {
  return new Promise<Response>((resolve, reject) => {
    const timer = setTimeout(() => resolve(json({ data: [] })), ms);
    const signal = init?.signal;
    if (signal) {
      signal.addEventListener(
        "abort",
        () => {
          clearTimeout(timer);
          reject(new Error("The operation was aborted."));
        },
        { once: true }
      );
    }
  });
}

/** Run `task` and return the elapsed milliseconds. */
export async function elapsed(task: () => Promise<unknown>): Promise<number> {
  const started = performance.now();
  await task().catch(() => undefined);
  return performance.now() - started;
}

/** Capture a rejection so assertions can inspect the error value. */
export async function failure(task: () => Promise<unknown>): Promise<unknown> {
  return task().then(
    () => null,
    (error: unknown) => error
  );
}
