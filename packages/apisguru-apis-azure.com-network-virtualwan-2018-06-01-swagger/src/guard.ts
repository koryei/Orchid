/**
 * Request hardening helpers shared by the SDK client.
 *
 * Keeps header/CRLF injection, path traversal, origin (SSRF) checks and the
 * retry policy in one auditable place.
 */

/** Path parameters accepted by the templated routes. */
export type PathValue = string | number | boolean;

/** HTTP status codes that are safe to retry. */
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

/** Rejects header values containing CRLF sequences (header injection). */
export function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/** Rejects traversal segments and URL-encodes a path parameter. */
export function sanitizePathParam(value: PathValue): string {
  const raw = String(value);
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

/** True when a failed response may be retried. */
export function isRetryableStatus(status: number): boolean {
  return RETRYABLE_STATUS.has(status);
}

/** Resolves the delay before the next attempt, honouring `Retry-After`. */
export function retryDelayMs(retryAfterHeader: string | null, baseDelayMs: number, attempt: number): number {
  const retryAfter = Number(retryAfterHeader ?? "0");
  if (Number.isFinite(retryAfter) && retryAfter > 0) {
    return Math.min(retryAfter * 1000, 2_000);
  }
  return baseDelayMs * (attempt + 1);
}

/** Asserts that a resolved URL stays on the origin of the configured base URL. */
export function assertSameOrigin(candidate: URL, base: URL): void {
  if (candidate.origin !== base.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
}
