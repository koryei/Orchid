/**
 * Retry policy and shared hardening re-exports for the SDK client.
 */
export { MAX_DEPTH, MAX_TEXT, SecurityError, redact, safeJsonParse, sanitize } from "./hardening";

/** HTTP statuses that are safe to retry. */
export const RETRYABLE_STATUS: ReadonlySet<number> = new Set<number>([429, 502, 503, 504]);

/** True when a response status warrants another attempt. */
export function isRetryable(status: number): boolean {
  return RETRYABLE_STATUS.has(status);
}

/** Backoff for the next attempt, honouring a bounded `Retry-After` header. */
export function retryDelayMs(retryAfter: string | null, attempt: number, baseDelayMs: number): number {
  const seconds = Number(retryAfter ?? "0");
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(seconds * 1000, 2_000);
  }
  return baseDelayMs * (attempt + 1);
}
