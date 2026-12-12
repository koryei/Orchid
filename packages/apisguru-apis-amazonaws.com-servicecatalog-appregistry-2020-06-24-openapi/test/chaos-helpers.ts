/**
 * Shared fixtures for the chaos suites.
 *
 * `mockFetch` is a scriptable transport: each request is recorded (url, method,
 * headers, body, abort signal) and handed to a responder that decides the
 * response per call, so a suite can replay a stateful server (rate limits,
 * outages, hangs, truncated bodies) request by request.
 */

export interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
  signal: AbortSignal | null;
}

export type Responder = (call: RecordedCall, index: number) => Response | Promise<Response>;

export interface MockTransport {
  fetch: typeof globalThis.fetch;
  calls: RecordedCall[];
}

export function mockFetch(responder: Responder): MockTransport {
  const calls: RecordedCall[] = [];
  const impl = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url =
      typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    const call: RecordedCall = {
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
      signal: init?.signal ?? null,
    };
    calls.push(call);
    return responder(call, calls.length - 1);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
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

export function raw(body: string, status: number, headers: Record<string, string> = {}): Response {
  return new Response(body, { status, headers });
}

export function empty(status: number, headers: Record<string, string> = {}): Response {
  return new Response(null, { status, headers });
}

/** A response that never settles until the request signal aborts. */
export function hanging(signal: AbortSignal | null): Promise<Response> {
  return new Promise<Response>((_resolve, reject) => {
    const fail = (): void => {
      const error = new Error("The operation was aborted");
      error.name = "AbortError";
      reject(error);
    };
    if (signal?.aborted === true) {
      fail();
      return;
    }
    signal?.addEventListener("abort", fail, { once: true });
  });
}

export function callAt(calls: RecordedCall[], index: number): RecordedCall {
  const call = calls[index];
  if (call === undefined) {
    throw new Error(`no recorded call at index ${index}`);
  }
  return call;
}

export interface Deferred<T> {
  readonly promise: Promise<T>;
  resolve: (value: T) => void;
  reject: (reason: unknown) => void;
}

export function deferred<T>(): Deferred<T> {
  let settle: (value: T) => void = () => undefined;
  let fail: (reason: unknown) => void = () => undefined;
  const promise = new Promise<T>((resolve, reject) => {
    settle = resolve;
    fail = reject;
  });
  return { promise, resolve: settle, reject: fail };
}

export const BASE = "https://servicecatalog-appregistry.us-east-1.amazonaws.com";
export const APP_ARN = "arn:aws:servicecatalog:us-east-1:123456789012:/applications/abc123";
export const GROUP_ARN = "arn:aws:servicecatalog:us-east-1:123456789012:/attribute-groups/xyz789";
export const SECRET = "Sup3rSecretSessionTokenValue";

/** Resolves after `ms` milliseconds. */
export function wait(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}
