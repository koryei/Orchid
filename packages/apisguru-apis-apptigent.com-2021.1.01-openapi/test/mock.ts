import type { FetchLike } from "../src/client";

/** One request observed by {@link statefulFetch}. */
export interface CallRecord {
  url: string;
  method: string;
  headers: Headers;
  body: BodyInit | null;
}

/** Behaviour of the mock for one request, decided from the call index. */
export type Responder = (url: URL, init: RequestInit | undefined, call: number) => Response | Promise<Response>;

/** Stateful mock transport: the responder sees every request in order. */
export function statefulFetch(responder: Responder): { fetch: FetchLike; calls: CallRecord[] } {
  const calls: CallRecord[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: init?.body ?? null,
    });
    return responder(url, init, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

/** JSON response helper. */
export function jsonResponse(
  body: unknown,
  status = 200,
  headers: Record<string, string> = {}
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

/** Plain-text response helper (used for malformed payloads). */
export function textResponse(body: string, status = 200): Response {
  return new Response(body, { status, headers: { "Content-Type": "text/plain" } });
}

/** A response that never settles until the request is aborted. */
export function hangUntilAbort(init: RequestInit | undefined): Promise<Response> {
  return new Promise<Response>((_resolve, reject) => {
    const raw = init?.signal;
    const signal = raw === undefined || raw === null ? undefined : raw;
    if (signal === undefined) {
      return;
    }
    if (signal.aborted) {
      reject(new DOMException("The operation was aborted.", "AbortError"));
      return;
    }
    signal.addEventListener(
      "abort",
      () => reject(new DOMException("The operation was aborted.", "AbortError")),
      { once: true }
    );
  });
}

/** Resolve after `ms` milliseconds. */
export function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
