/**
 * Shared mock HTTP harness for the SDK test suite.
 *
 * Records every request the SDK issues and lets a test answer with a
 * hand-written `Response`, so SDK behaviour is asserted without a network.
 */
import type { FetchLike } from "../src/client";

/** A request captured by {@link mockFetch}. */
export interface Recorded {
  readonly url: string;
  readonly method: string;
  readonly headers: Headers;
  readonly body: string | null;
}

/** Mock fetch implementation plus the list of requests it captured. */
export interface MockFetch {
  readonly fetch: FetchLike;
  readonly calls: Recorded[];
}

/** Build a recording fetch double driven by `handler`. */
export function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): MockFetch {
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

/** Build a JSON `Response` with optional status and extra headers. */
export function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}
