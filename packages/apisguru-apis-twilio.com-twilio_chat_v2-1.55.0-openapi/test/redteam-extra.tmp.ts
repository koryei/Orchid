/**
 * Shared harness for the red-team suites.
 *
 * Bun only discovers files matching its test-file patterns, so this module
 * holds no tests: it exports the mock transport recorder, the JSON response
 * factory and the hostile-input builders that `redteam.test.ts` uses.
 */
import { TwilioChatClient, type ClientOptions, type FetchLike } from "../src/client";

/** One recorded HTTP call made by the SDK. */
export interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
}

/** Deterministic fetch double that records every call it receives. */
export function mockFetch(handler: (url: URL, call: number) => Response): {
  fetch: FetchLike;
  calls: Recorded[];
} {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : null,
    });
    return handler(url, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

/** JSON response helper. */
export function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

/** Client wired to a fetch double that never touches the network. */
export function offlineClient(extra: Partial<ClientOptions> = {}): TwilioChatClient {
  return new TwilioChatClient({ fetch: mockFetch(() => json({})).fetch, maxRetries: 0, ...extra });
}

/** Parse hostile JSON without ever writing the payload as a literal. */
export function parsed(raw: string): Record<string, unknown> {
  return JSON.parse(raw) as Record<string, unknown>;
}

/**
 * Force an own enumerable property, including `__proto__` and friends, which a
 * plain object literal or a JSON payload would otherwise swallow as the
 * object's prototype instead of a key.
 */
export function ownKey(target: Record<string, unknown>, key: string, value: unknown): Record<string, unknown> {
  Object.defineProperty(target, key, { value, enumerable: true, configurable: true, writable: true });
  return target;
}
