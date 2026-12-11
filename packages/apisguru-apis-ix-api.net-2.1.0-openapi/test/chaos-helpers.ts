import type { FetchLike } from "../src/client";

/** One recorded request made through the injectable fetch. */
export interface Recorded {
  readonly url: string;
  readonly method: string;
  readonly headers: Headers;
  readonly body: string | undefined;
}

/** What a mock handler may return: a response, a hang, or a thrown fault. */
export type MockReply = Response | Promise<Response> | Error;

/** Stateful mock fetch: the reply is recomputed for every call. */
export interface MockFetch {
  readonly fetch: FetchLike;
  readonly calls: Recorded[];
}

/** Build a fetch double whose reply depends on the call number. */
export function mockFetch(handler: (url: URL, init: RequestInit | undefined, call: number) => MockReply): MockFetch {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    const reply = handler(url, init, calls.length);
    if (reply instanceof Error) {
      throw reply;
    }
    return reply;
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

/** Raw text response helper (malformed JSON, HTML error pages). */
export function text(body: string, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(body, { status, headers });
}

/** Empty body response (204 No Content, 304). */
export function empty(status = 204, headers: Record<string, string> = {}): Response {
  return new Response(null, { status, headers });
}

/** A handler that never answers until the request is aborted. */
export function hang(_url: URL, init: RequestInit | undefined): Promise<Response> {
  const signal = init?.signal;
  return new Promise<Response>((_resolve, reject) => {
    const abort = (): void => reject(new DOMException("The operation was aborted.", "AbortError"));
    if (signal?.aborted) {
      abort();
      return;
    }
    signal?.addEventListener("abort", abort, { once: true });
  });
}

/** A network fault shaped like an undici socket reset. */
export function socketReset(): Error {
  const error = new TypeError("fetch failed");
  const cause = new Error("read ECONNRESET");
  (cause as Error & { code?: string }).code = "ECONNRESET";
  (error as Error & { cause?: unknown }).cause = cause;
  return error;
}

/** Capture the rejection of a promise without losing its type. */
export async function rejection(promise: Promise<unknown>): Promise<unknown> {
  return promise.then(
    () => {
      throw new Error("expected the promise to reject");
    },
    (error: unknown) => error
  );
}

/** Resolve after `ms` milliseconds. */
export function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
