/**
 * Shared helpers for the stateful chaos / OAuth refresh race suites.
 *
 * The mock transport is stateful: it records every call and derives each
 * response from the request index, so retry, backoff and abort behaviour can
 * be asserted precisely.
 */
import { ConfigCatClient } from "../src/client";

export interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: BodyInit | null | undefined;
  signal: AbortSignal | null | undefined;
}

export type Responder = (call: RecordedCall, index: number) => Response | Promise<Response>;

export interface MockTransport {
  fetch: typeof globalThis.fetch;
  calls: RecordedCall[];
}

/** Records calls and replays a scripted sequence of responses. */
export function mockTransport(responder: Responder): MockTransport {
  const calls: RecordedCall[] = [];
  const fetchImpl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const call: RecordedCall = {
      url: String(input),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: init?.body,
      signal: init?.signal,
    };
    calls.push(call);
    return responder(call, calls.length - 1);
  };
  return { fetch: fetchImpl as typeof globalThis.fetch, calls };
}

export function jsonResponse(status: number, payload: unknown, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

export function textResponse(status: number, body: string, headers: Record<string, string> = {}): Response {
  return new Response(body, { status, headers: { "Content-Type": "text/plain", ...headers } });
}

export function emptyResponse(status: number): Response {
  return new Response(null, { status });
}

/** Never settles on its own; rejects only when the request signal aborts. */
export function hangResponse(signal: AbortSignal | null | undefined): Promise<Response> {
  return new Promise<Response>((_resolve, reject) => {
    if (!signal) return;
    if (signal.aborted) {
      reject(new DOMException("The operation was aborted.", "AbortError"));
      return;
    }
    signal.addEventListener("abort", () => reject(new DOMException("The operation was aborted.", "AbortError")));
  });
}

export function makeClient(
  fetchImpl: typeof globalThis.fetch,
  extra: { maxRetries?: number; baseDelayMs?: number; timeoutMs?: number } = {}
): ConfigCatClient {
  return new ConfigCatClient({
    baseUrl: "https://api.configcat.com",
    username: "api-user",
    password: "api-secret",
    fetch: fetchImpl,
    maxRetries: extra.maxRetries ?? 0,
    baseDelayMs: extra.baseDelayMs ?? 1,
    timeoutMs: extra.timeoutMs ?? 15_000,
  });
}

export function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
