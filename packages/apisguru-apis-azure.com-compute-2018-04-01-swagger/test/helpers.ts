import type { FetchLike } from "../src/client";

/** One recorded outgoing request. */
export interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

/** Fetch stub that records calls and delegates to `handler`. */
export function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response | Promise<Response>
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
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

/** A stable test subscription id. */
export const SUB = "11111111-2222-3333-4444-555555555555";

/** Resolve a promise to its value or its rejection reason. */
export async function settled<T>(promise: Promise<T>): Promise<T | unknown> {
  return promise.then(
    (value) => value,
    (reason: unknown) => reason
  );
}
