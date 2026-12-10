/**
 * Shared hostile-request fixtures for the Fabric SDK test suites.
 *
 * Provides a recording fetch double, JSON response builders and the
 * origin-pinning assertion used by the SSRF regression test.
 */
import type { FetchLike } from "../src/client";

/** One captured outbound request. */
export interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

/** Build a fetch double that records every call and delegates to `handler`. */
export function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    const body = typeof init?.body === "string" ? init.body : undefined;
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers, body });
    return handler(url, init, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

/** Build a JSON `Response` with optional status and extra headers. */
export function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

/**
 * Assert a resolved URL stayed on the configured origin.
 *
 * A protocol-relative path such as `//evil.test/steal` must never retarget the
 * request host, which would turn the SDK into an SSRF gadget.
 */
export function assertOriginPinned(url: URL, expectedOrigin: string): void {
  if (url.origin !== expectedOrigin || url.host !== new URL(expectedOrigin).host) {
    throw new Error(`Origin escaped: ${url.origin}`);
  }
}
