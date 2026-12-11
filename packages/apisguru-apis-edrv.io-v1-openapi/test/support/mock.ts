import { EdrvClient } from "../../src/client";
import type { JsonValue } from "../../src/client";

/** One intercepted HTTP call made by the SDK. */
export interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: BodyInit | null | undefined;
  signal: AbortSignal | null;
}

/** Scripted responder: receives the call and its zero-based index. */
export type Responder = (call: RecordedCall, index: number) => Response | Promise<Response>;

/**
 * The `fetch` global carries static helpers (`preconnect`) that a plain
 * function double does not implement, so doubles are narrowed through
 * `unknown` at the single boundary where they are handed to the SDK.
 */
export function asFetch(impl: (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>): typeof globalThis.fetch {
  return impl as unknown as typeof globalThis.fetch;
}

/** In-memory fetch double that records every call. */
export function mockTransport(responder: Responder): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const fetchImpl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const call: RecordedCall = {
      url: String(input),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: init?.body,
      signal: init?.signal ?? null,
    };
    calls.push(call);
    return responder(call, calls.length - 1);
  };
  return { fetch: asFetch(fetchImpl), calls };
}

/** JSON response helper. */
export function jsonResponse(status: number, payload: JsonValue, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

/** Response whose body stream fails half-way, simulating a truncated chunk. */
export function truncatedResponse(status = 200, headers: Record<string, string> = { "Content-Type": "application/json" }): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: new Headers(headers),
    text: () => Promise.reject(new TypeError("terminated: truncated ReadableStream chunk")),
  } as unknown as Response;
}

/** Fetch double that never resolves until its AbortSignal fires. */
export const hangingFetch = asFetch(
  (_input: RequestInfo | URL, init?: RequestInit): Promise<Response> =>
    new Promise<Response>((_resolve, reject) => {
      const signal = init?.signal;
      if (!signal) {
        return;
      }
      signal.addEventListener("abort", () => reject(new DOMException("The operation was aborted.", "AbortError")), {
        once: true,
      });
    })
);

/** Fetch double that always rejects like an offline socket. */
export const offlineFetch = asFetch(() => Promise.reject(new TypeError("fetch failed: ECONNRESET")));

/** Client factory with retries disabled unless overridden. */
export function makeClient(
  fetchImpl: typeof globalThis.fetch,
  extra: {
    maxRetries?: number;
    baseDelayMs?: number;
    maxRetryAfterMs?: number;
    timeoutMs?: number;
    token?: string;
    getToken?: () => Promise<string | undefined> | string | undefined;
  } = {}
): EdrvClient {
  return new EdrvClient({
    baseUrl: "https://api.edrv.io",
    token: extra.token ?? "test-token",
    fetch: fetchImpl,
    maxRetries: extra.maxRetries ?? 0,
    baseDelayMs: extra.baseDelayMs ?? 1,
    maxRetryAfterMs: extra.maxRetryAfterMs,
    timeoutMs: extra.timeoutMs,
    getToken: extra.getToken,
  });
}

/** Awaits a promise and returns the settled value or error. */
export async function settle<T>(promise: Promise<T>): Promise<{ value?: T; error?: unknown }> {
  try {
    return { value: await promise };
  } catch (error: unknown) {
    return { error };
  }
}

/** Resolves after `ms` milliseconds. */
export function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
