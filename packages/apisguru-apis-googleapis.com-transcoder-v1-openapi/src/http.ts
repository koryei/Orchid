/**
 * Shared low-level HTTP plumbing for the Transcoder SDK client: retry
 * classification, backoff, header safety and the Google API query mapping.
 */

/** Statuses that are safe to retry: rate limiting and transient upstream failures. */
const RETRYABLE_STATUSES: ReadonlySet<number> = new Set([429, 502, 503, 504]);

/** Upper bound applied to a server supplied `Retry-After` delay, in milliseconds. */
export const MAX_RETRY_AFTER_MS = 2000;

export function isRetryableStatus(status: number): boolean {
  return RETRYABLE_STATUSES.has(status);
}

/**
 * Backoff for a given attempt. A positive `Retry-After` value (seconds) wins
 * over the local backoff, capped at {@link MAX_RETRY_AFTER_MS}.
 */
export function computeBackoffMs(attempt: number, baseDelayMs: number, retryAfterHeader?: string | null): number {
  const retryAfter = Number(retryAfterHeader ?? "0");
  if (Number.isFinite(retryAfter) && retryAfter > 0) {
    return Math.min(retryAfter * 1000, MAX_RETRY_AFTER_MS);
  }
  return baseDelayMs * (attempt + 1);
}

/** Rejects header values containing CR/LF so callers cannot inject headers. */
export function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

export function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Query parameters shared by every Transcoder v1 method (components.parameters). */
export interface GoogleApiParams {
  xgafv?: "1" | "2";
  access_token?: string;
  alt?: "json" | "media" | "proto" | string;
  callback?: string;
  fields?: string;
  key?: string;
  oauth_token?: string;
  prettyPrint?: boolean;
  quotaUser?: string;
  upload_protocol?: string;
  uploadType?: string;
}

export type QueryValue = string | number | boolean | undefined;

/** Maps the Google API query parameters onto their wire names. */
export function commonQuery(params: GoogleApiParams | undefined): Record<string, QueryValue> {
  if (!params) return {};
  return {
    "$.xgafv": params.xgafv,
    access_token: params.access_token,
    alt: params.alt,
    callback: params.callback,
    fields: params.fields,
    key: params.key,
    oauth_token: params.oauth_token,
    prettyPrint: params.prettyPrint,
    quotaUser: params.quotaUser,
    upload_protocol: params.upload_protocol,
    uploadType: params.uploadType,
  };
}
