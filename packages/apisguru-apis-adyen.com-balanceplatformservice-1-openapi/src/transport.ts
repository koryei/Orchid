/**
 * Transport primitives of the Adyen Configuration API SDK.
 *
 * Everything here is pure Web Standards: no npm runtime dependency is involved.
 */
import type { QueryParams } from "./models";

/** Base URL of the documented test environment. */
export const DEFAULT_BASE_URL = "https://balanceplatform-api-test.adyen.com/bcl/v1";

/** Statuses that are worth retrying. */
export const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

const BASE_RETRY_DELAY_MS = 50;
/** Upper bound of a single backoff sleep, in milliseconds. */
export const MAX_RETRY_DELAY_MS = 2000;

/**
 * Parses a body that may be JSON, plain text or completely empty (204/205).
 * An empty body resolves to `undefined` instead of throwing, which is what the
 * Adyen endpoints that answer with no content rely on.
 */
export function parseBody(text: string): unknown {
  if (text.trim().length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

/**
 * Parses a `Retry-After` header, which may be a number of seconds or an HTTP
 * date, into milliseconds. Returns `null` when the header is unusable.
 */
export function parseRetryAfter(value: string | null, now: number = Date.now()): number | null {
  if (value === null) {
    return null;
  }
  const trimmed = value.trim();
  if (trimmed.length === 0) {
    return null;
  }
  const seconds = Number(trimmed);
  if (Number.isFinite(seconds)) {
    return seconds >= 0 ? seconds * 1000 : null;
  }
  const date = Date.parse(trimmed);
  if (Number.isNaN(date)) {
    return null;
  }
  return Math.max(date - now, 0);
}

/** Exponential backoff with jitter, capped at {@link MAX_RETRY_DELAY_MS}. */
export function backoffDelay(attempt: number, retryAfterMs: number | null): number {
  if (retryAfterMs !== null) {
    return Math.min(retryAfterMs, MAX_RETRY_DELAY_MS);
  }
  const exponential = BASE_RETRY_DELAY_MS * 2 ** attempt;
  const jitter = Math.floor(Math.random() * BASE_RETRY_DELAY_MS);
  return Math.min(exponential + jitter, MAX_RETRY_DELAY_MS);
}

/** Abortable `setTimeout` wrapper used between retry attempts. */
export function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted === true) {
      reject(new Error("Request aborted"));
      return;
    }
    const onAbort = (): void => {
      clearTimeout(timer);
      signal?.removeEventListener("abort", onAbort);
      reject(new Error("Request aborted"));
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    signal?.addEventListener("abort", onAbort);
  });
}

/** Replaces the `{param}` placeholders of an OpenAPI path template. */
export function fillPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value = params[name];
    if (value === undefined) {
      throw new Error(`Missing path parameter "${name}" for ${template}`);
    }
    return encodeURIComponent(value);
  });
}

/** Serializes query parameters, skipping `undefined`/`null` values. */
export function buildQuery(query?: QueryParams): string {
  if (query === undefined) {
    return "";
  }
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null) {
      continue;
    }
    if (Array.isArray(value)) {
      for (const item of value) {
        search.append(key, String(item));
      }
      continue;
    }
    search.append(key, String(value));
  }
  const serialized = search.toString();
  return serialized.length === 0 ? "" : `?${serialized}`;
}
