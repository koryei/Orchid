import type { FetchLike } from "../src/client";

/** One request captured by the mock fetch implementation. */
export interface Recorded {
  url: URL;
  method: string;
  headers: Headers;
  body: string | null;
}

/** Mock fetch that records every call and delegates the response to `handler`. */
export function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    const body = typeof init?.body === "string" ? init.body : null;
    calls.push({ url, method: init?.method ?? "GET", headers, body });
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

/** Policy XML response helper. */
export function policyText(body: string): Response {
  return new Response(body, {
    status: 200,
    headers: { "Content-Type": "application/vnd.ms-azure-apim.policy+xml" },
  });
}
