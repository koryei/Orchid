/**
 * Stateful chaos mock HTTP server for the Azure VirtualWAN SDK tests.
 *
 * Every request is served by a per-test `plan` callback, so a single mock can
 * change behaviour between calls: rate limits with `Retry-After`, transient
 * 502/503/504 outages, hangs for timeout tests, malformed JSON, empty 204
 * responses and OAuth token rotation races.
 */
import { ApiError, OrchidClient, type FetchLike, type ClientOptions } from "../src/client";
import { TokenSource } from "../src/auth";
import type { OAuthTokenOptions } from "../src/types";

/** One recorded request. */
export interface Recorded {
  readonly url: URL;
  readonly method: string;
  readonly headers: Headers;
  readonly body: string | undefined;
  readonly at: number;
}

/** Everything a plan callback may inspect. */
export interface PlanContext {
  /** 1-based request counter. */
  readonly call: number;
  readonly url: URL;
  readonly init: RequestInit | undefined;
  readonly history: readonly Recorded[];
}

/** Per-request behaviour of the chaos mock. */
export type Plan = (context: PlanContext) => Response | Promise<Response>;

/** Chaos mock handle. */
export interface ChaosMock {
  readonly fetch: FetchLike;
  readonly calls: Recorded[];
  /** Count of requests that were cancelled through their AbortSignal. */
  aborted(): number;
}

/** Build a stateful chaos mock from a per-request plan. */
export function chaosMock(plan: Plan): ChaosMock {
  const calls: Recorded[] = [];
  let abortedCount = 0;
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const signal = init?.signal;
    if (signal?.aborted) {
      abortedCount += 1;
      throw signal.reason instanceof Error ? signal.reason : new Error("aborted");
    }
    const record: Recorded = {
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
      at: Date.now(),
    };
    calls.push(record);
    const pending = Promise.resolve(plan({ call: calls.length, url, init, history: calls }));
    if (!signal) return pending;
    return new Promise<Response>((resolve, reject) => {
      const onAbort = (): void => {
        abortedCount += 1;
        reject(signal.reason instanceof Error ? signal.reason : new Error("aborted"));
      };
      if (signal.aborted) return onAbort();
      signal.addEventListener("abort", onAbort, { once: true });
      void pending.then(
        (value) => {
          signal.removeEventListener("abort", onAbort);
          resolve(value);
        },
        (error: unknown) => {
          signal.removeEventListener("abort", onAbort);
          reject(error instanceof Error ? error : new Error(String(error)));
        }
      );
    });
  };
  return { fetch: fetchImpl, calls, aborted: () => abortedCount };
}

const enc = new TextEncoder();

/** JSON response helper. */
export function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

/** Empty response helper (204 No Content by default). */
export function empty(status = 204, headers: Record<string, string> = {}): Response {
  return new Response(null, { status, headers });
}

/** Response whose body is not valid JSON. */
export function malformed(status = 200): Response {
  return new Response('{"value": [', { status, headers: { "Content-Type": "application/json" } });
}

/** Streaming response whose chunks are truncated mid-JSON. */
export function truncated(): Response {
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(enc.encode('{"value": [{"name": "hub'));
      controller.close();
    },
  });
  return new Response(stream, { status: 200, headers: { "Content-Type": "application/json" } });
}

/** Response that never settles until the request is aborted. */
export function hang(init: RequestInit | undefined): Promise<Response> {
  return new Promise<Response>((_resolve, reject) => {
    const signal = init?.signal;
    if (!signal) return;
    const onAbort = (): void => reject(signal.reason instanceof Error ? signal.reason : new Error("aborted"));
    if (signal.aborted) return onAbort();
    signal.addEventListener("abort", onAbort, { once: true });
  });
}

/** Client factory with fast retry timings for tests. */
export function testClient(mock: ChaosMock, options: ClientOptions = {}): OrchidClient {
  return new OrchidClient({ fetch: mock.fetch, subscriptionId: "sub-1", baseDelayMs: 1, ...options });
}

/**
 * OAuth source that starts from `tokens[0]`, rotates to `tokens[1]`, ... on
 * every refresh and counts how many refreshes actually happened.
 */
export function countingOAuth(
  tokens: readonly string[],
  options: { delayMs?: number; expiresAt?: number } = {}
): { oauth: OAuthTokenOptions; refreshes: () => number } {
  let count = 0;
  const oauth: OAuthTokenOptions = {
    token: tokens[0],
    expiresAt: options.expiresAt ?? 1,
    refresh: async () => {
      if (options.delayMs) await new Promise((resolve) => setTimeout(resolve, options.delayMs));
      count += 1;
      const index = Math.min(count, tokens.length - 1);
      return { token: tokens[index] ?? "token", expiresAt: Date.now() + 3_600_000 };
    },
  };
  return { oauth, refreshes: () => count };
}

/** Unwrap a rejection into a value for inspection. */
export async function rejection(promise: Promise<unknown>): Promise<unknown> {
  try {
    await promise;
    return undefined;
  } catch (error) {
    return error;
  }
}

/** Status of an unknown error value, or 0 when it is not an `ApiError`. */
export function statusOf(error: unknown): number {
  return error instanceof ApiError ? error.status : 0;
}

/** Expose the token source type for tests that build it directly. */
export { TokenSource };
