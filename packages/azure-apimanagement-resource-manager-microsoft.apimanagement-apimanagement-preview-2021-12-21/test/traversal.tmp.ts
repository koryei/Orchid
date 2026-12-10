/**
 * Shared test doubles for the API Management Notification SDK suite.
 *
 * `mockFetch` records every outbound request and delegates the response to a
 * deterministic handler, while `json` builds typed JSON responses.
 */
import type { FetchLike } from "../src/client";

/** One recorded outbound request captured by {@link mockFetch}. */
export interface Recorded {
  readonly url: string;
  readonly method: string;
  readonly headers: Headers;
}

/** A deterministic fetch double plus the requests it received. */
export interface MockFetch {
  readonly fetch: FetchLike;
  readonly calls: Recorded[];
}

/** Build a fetch double that delegates to `handler` and records every call. */
export function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): MockFetch {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers: new Headers(init?.headers) });
    return handler(url, init, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

/** Build a JSON `Response` with the given status and extra headers. */
export function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}
