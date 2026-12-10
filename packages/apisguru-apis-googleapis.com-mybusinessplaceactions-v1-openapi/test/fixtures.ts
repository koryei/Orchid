import type { FetchLike, PlaceActionLink } from "../src/client";

/** A representative place action link returned by the mock API. */
export const LINK: PlaceActionLink = {
  name: "locations/123/placeActionLinks/456",
  uri: "https://example.test/book",
  placeActionType: "APPOINTMENT",
  isPreferred: true,
};

/** One recorded HTTP call made through {@link mockFetch}. */
export interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

/** Deterministic fetch double that records every call. */
export function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return handler(url, init, calls.length);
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
