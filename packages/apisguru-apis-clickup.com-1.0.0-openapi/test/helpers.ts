import type { FetchLike, Question } from "../src/client";

/** One recorded HTTP call made through the mock fetch implementation. */
export interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
}

/** Deterministic fetch double that records every call and delegates to `handler`. */
export function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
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

/** JSON response helper. */
export function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

/** A representative poll question payload. */
export const SAMPLE_QUESTION: Question = {
  question: "Favourite programming language?",
  published_at: "2015-08-05T08:40:51.620Z",
  choices: [
    { choice: "Swift", votes: 2048 },
    { choice: "Python", votes: 1024 },
  ],
};
