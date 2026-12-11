/**
 * Hardened entry points: a client factory that validates the base URL and
 * every static header, sanitises outgoing JSON bodies (prototype pollution,
 * depth and node budgets) and redacts transport errors, plus a redacting
 * single-flight token cache for concurrent OAuth refreshes and a retrying
 * transport that honours `Retry-After` and caller cancellation.
 */
import { OrchidClient, type ClientOptions, type FetchLike } from "./client";
import { assertSafeBaseUrl, assertSafeHeader, redact, sanitizeJson, TokenCache } from "./guard";
import { backoffDelay, isAborted, isRetryableStatus, parseRetryAfter, sleepWithSignal } from "./retry";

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

/** Tuning knobs for {@link createResilientFetch}. */
export interface ResilientFetchOptions {
  /** Total attempts, including the first one (default 3). */
  maxAttempts?: number;
  /** Exponential backoff base in milliseconds (default 20). */
  baseDelayMs?: number;
  /** Per-attempt timeout in milliseconds (default 10000). */
  timeoutMs?: number;
  /** Injectable randomness for deterministic backoff in tests. */
  random?: () => number;
}

/**
 * Wrap a fetch implementation with a retrying, timeout-bounded transport.
 *
 * Retries transient statuses (`isRetryableStatus`), honours both forms of the
 * `Retry-After` header, applies jittered exponential backoff, aborts each
 * attempt after `timeoutMs` and rejects as soon as the caller's signal fires -
 * even while sleeping between attempts.
 */
export function createResilientFetch(inner: FetchLike, options: ResilientFetchOptions = {}): FetchLike {
  const maxAttempts = Math.max(1, options.maxAttempts ?? 3);
  const baseDelayMs = options.baseDelayMs ?? 20;
  const timeoutMs = options.timeoutMs ?? 10_000;
  const random = options.random ?? Math.random;

  return async (input, init) => {
    const callerSignal: AbortSignal | undefined = init?.signal ?? undefined;
    for (let attempt = 0; ; attempt += 1) {
      if (isAborted(callerSignal)) {
        throw new Error("Request aborted");
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      const forward = (): void => controller.abort();
      callerSignal?.addEventListener("abort", forward, { once: true });
      try {
        const response = await inner(input, { ...init, signal: controller.signal });
        if (!isRetryableStatus(response.status) || attempt >= maxAttempts - 1) {
          return response;
        }
        const delay =
          parseRetryAfter(response.headers.get("Retry-After")) ?? backoffDelay(attempt, baseDelayMs, random);
        await sleepWithSignal(delay, callerSignal);
      } catch (error) {
        if (isAborted(callerSignal)) {
          throw new Error("Request aborted");
        }
        if (attempt >= maxAttempts - 1) {
          throw error;
        }
        await sleepWithSignal(backoffDelay(attempt, baseDelayMs, random), callerSignal);
      } finally {
        clearTimeout(timer);
        callerSignal?.removeEventListener("abort", forward);
      }
    }
  };
}
