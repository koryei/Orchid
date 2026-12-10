/**
 * Shared HTTP mock utilities for the Network Watcher SDK test suite.
 *
 * Provides a recording `fetch` double that captures every request the SDK
 * makes (URL, method, headers and serialised body) so tests can assert on both
 * the decoded payload and the wire-level request.
 */
import type { FetchLike } from "../src/client";

/** One request captured by {@link mockFetch}. */
export interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
}

/** A fetch double plus the requests it captured. */
export interface MockFetch {
  fetch: FetchLike;
  calls: Recorded[];
}

/**
 * Build a recording fetch double.
 *
 * @param handler Produces the `Response` for a request; receives the parsed
 *   URL, the request init and the 1-based call counter (for retry scenarios).
 */
export function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): MockFetch {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
      body: typeof init?.body === "string" ? init.body : null,
    });
    return handler(url, init, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

/** Build a JSON `Response` with an optional status and extra headers. */
export function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}
