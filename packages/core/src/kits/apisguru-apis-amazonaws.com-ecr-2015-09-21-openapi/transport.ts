/**
 * Defensive transport wrapper.
 *
 * `guardFetch` wraps any fetch implementation so that every outgoing request is
 * pinned to an allowed origin, carries only well-formed headers, and never
 * forwards prototype-pollution keys from a JSON body.
 */
import { assertSafeHeader, stripUnsafeKeys } from "./safety";

/** Signature of a fetch implementation. */
export type FetchLike = typeof globalThis.fetch;

function requestUrl(input: string | URL | Request): string {
  if (typeof input === "string") {
    return input;
  }
  if (input instanceof URL) {
    return input.toString();
  }
  return input.url;
}

/**
 * Wraps `inner` with origin pinning, header validation and JSON body
 * sanitisation.
 *
 * @param inner Real fetch implementation (or a mock).
 * @param allowedOrigin When given, requests to any other origin are refused.
 * @throws Error when the request targets a foreign origin, a non-HTTP scheme,
 * or a header with control characters.
 */
export function guardFetch(inner: FetchLike, allowedOrigin?: string): FetchLike {
  const guarded = async (
    input: string | URL | Request,
    init?: RequestInit
  ): Promise<Response> => {
    const url = new URL(requestUrl(input));
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error("Refusing to send a request with a non-HTTP protocol");
    }
    if (allowedOrigin !== undefined && url.origin !== allowedOrigin) {
      throw new Error("Refusing to send a request to a foreign origin");
    }
    const headers = new Headers(init?.headers);
    for (const [name, value] of headers.entries()) {
      assertSafeHeader(name, value);
    }
    let body = init?.body;
    if (typeof body === "string" && body.length > 0) {
      const raw: string = body;
      try {
        body = JSON.stringify(stripUnsafeKeys(JSON.parse(raw) as unknown));
      } catch (error) {
        if (error instanceof Error && error.message.includes("nesting depth")) {
          throw error;
        }
        body = raw;
      }
    }
    return inner(input, { ...init, headers, body });
  };
  return guarded as FetchLike;
}
