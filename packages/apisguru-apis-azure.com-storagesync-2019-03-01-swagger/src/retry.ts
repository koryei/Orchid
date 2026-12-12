/**
 * Client defaults and retry policy for the Storage Sync SDK.
 *
 * Kept in one place so the retryable-status list can never drift between
 * the retry branch and the error branch of the request loop.
 */

/** Default API root (the server of the OpenAPI document). */
export const DEFAULT_BASE_URL = "https://management.azure.com";

/** Default `api-version` query parameter. */
export const DEFAULT_API_VERSION = "2019-03-01";

/** Default per-attempt timeout in milliseconds. */
export const DEFAULT_TIMEOUT_MS = 15_000;

/** Default number of retries after the first attempt. */
export const DEFAULT_MAX_RETRIES = 2;

/** Default base backoff delay in milliseconds. */
export const DEFAULT_BASE_DELAY_MS = 50;

/** HTTP statuses that are safe to retry (transient upstream failures). */
export const RETRYABLE_STATUSES: readonly number[] = [429, 502, 503, 504];

/** True when a response status should be retried. */
export function isRetryable(status: number): boolean {
  return RETRYABLE_STATUSES.includes(status);
}

/** Longest `Retry-After` honoured, in milliseconds. */
export const MAX_RETRY_AFTER_MS = 2_000;

/** Delay before the next attempt, honouring a bounded `Retry-After`. */
export function retryDelay(
  retryAfterHeader: string | null,
  baseDelayMs: number,
  attempt: number
): number {
  const retryAfter = Number(retryAfterHeader ?? "0");
  if (Number.isFinite(retryAfter) && retryAfter > 0) {
    return Math.min(retryAfter * 1000, MAX_RETRY_AFTER_MS);
  }
  return baseDelayMs * (attempt + 1);
}
