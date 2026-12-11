/**
 * Hardened entry points: a client factory that validates the base URL and
 * every static header, sanitises outgoing JSON bodies (prototype pollution,
 * depth and node budgets) and redacts transport errors, plus a redacting
 * single-flight token cache for concurrent OAuth refreshes.
 */
import { OrchidClient, type ClientOptions, type FetchLike } from "./client";
import { assertSafeBaseUrl, assertSafeHeader, redact, sanitizeJson, TokenCache } from "./guard";

/** API root used when the caller does not supply one. */
export const DEFAULT_BASE_URL = "https://management.azure.com";

function sanitizeBody(body: string): string {
  let parsed: unknown;
  try {
    parsed = JSON.parse(body);
  } catch {
    return body;
  }
  return JSON.stringify(sanitizeJson(parsed));
}

function sanitizingFetch(inner: FetchLike): FetchLike {
  return async (input, init) => {
    const next: RequestInit = { ...init };
    if (typeof next.body === "string") {
      next.body = sanitizeBody(next.body);
    }
    try {
      return await inner(input, next);
    } catch (error) {
      throw new Error(redact(error instanceof Error ? error.message : "Request failed"));
    }
  };
}

/**
 * Build a client whose base URL, headers and payloads are hardened before any
 * request leaves the process.
 */
export function createSecureClient(options: ClientOptions = {}): OrchidClient {
  const baseUrl = assertSafeBaseUrl(options.baseUrl ?? DEFAULT_BASE_URL);
  const headers: Record<string, string> = { ...(options.headers ?? {}) };
  for (const [name, value] of Object.entries(headers)) {
    assertSafeHeader(name, value);
  }
  return new OrchidClient({
    ...options,
    baseUrl,
    headers,
    fetch: sanitizingFetch(options.fetch ?? globalThis.fetch),
  });
}

/** Token cache whose provider failures never echo the token itself. */
export function createTokenCache(provider: () => Promise<string>): TokenCache {
  return new TokenCache(async () => {
    try {
      return await provider();
    } catch (error) {
      const message = error instanceof Error ? error.message : "Token refresh failed";
      throw new Error(redact(message));
    }
  });
}
