/**
 * Shared retry/backoff and error-redaction helpers for the SDK client.
 */
import { redactToken } from "./security";

/** HTTP statuses worth retrying (rate limiting and transient upstream failures). */
export const RETRYABLE_STATUS: ReadonlySet<number> = new Set<number>([429, 502, 503, 504]);

/** Longest Retry-After honoured, in milliseconds. */
export const MAX_RETRY_AFTER_MS = 2_000;

export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/** Backoff that honours a numeric Retry-After header, capped at {@link MAX_RETRY_AFTER_MS}. */
export function retryDelay(retryAfterHeader: string | null, attempt: number, baseDelayMs: number): number {
  const retryAfter = Number(retryAfterHeader ?? "0");
  if (Number.isFinite(retryAfter) && retryAfter > 0) {
    return Math.min(retryAfter * 1000, MAX_RETRY_AFTER_MS);
  }
  return baseDelayMs * (attempt + 1);
}

/**
 * Human-readable, token-free message for a failed attempt.
 * Never includes request headers or the bearer token.
 */
export function describeFailure(error: unknown, method: string, path: string, token?: string): string {
  const raw = error instanceof Error ? error.message : String(error);
  return redactToken(`${raw} (${method} ${path})`, token);
}
