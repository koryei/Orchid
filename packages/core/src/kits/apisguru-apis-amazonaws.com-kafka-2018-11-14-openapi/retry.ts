/**
 * Abortable retry primitives shared by the MSK transport: `Retry-After`
 * parsing, bounded backoff, abort normalisation and an abortable sleep.
 */

/** HTTP status codes that a retry may recover from. */
export const RETRYABLE_STATUSES: readonly number[] = [429, 500, 502, 503, 504];

/** Default ceiling applied to any single retry delay. */
export const DEFAULT_MAX_DELAY_MS = 2000;

/**
 * Parses a `Retry-After` header value.
 *
 * Both wire forms are accepted: delta-seconds (`"120"`) and an HTTP-date
 * (`"Wed, 21 Oct 2015 07:28:00 GMT"`). Returns milliseconds, or `null` when
 * the header is absent or unparseable.
 */
export function parseRetryAfter(value: string | null, now: number = Date.now()): number | null {
  if (value === null) {
    return null;
  }
  const trimmed = value.trim();
  if (trimmed.length === 0) {
    return null;
  }
  if (/^\d+(?:\.\d+)?$/.test(trimmed)) {
    const seconds = Number(trimmed);
    return Number.isFinite(seconds) ? Math.max(0, Math.round(seconds * 1000)) : null;
  }
  const at = Date.parse(trimmed);
  if (Number.isNaN(at)) {
    return null;
  }
  return Math.max(0, at - now);
}

/**
 * Delay of one retry: the server requested `Retry-After` when present (and
 * positive), otherwise exponential backoff. Always clamped to `maxDelayMs`.
 */
export function backoffDelay(
  attempt: number,
  baseDelayMs: number,
  retryAfterMs: number | null,
  maxDelayMs: number = DEFAULT_MAX_DELAY_MS
): number {
  const exponential = baseDelayMs * 2 ** attempt;
  const requested = retryAfterMs !== null && retryAfterMs > 0 ? retryAfterMs : exponential;
  return Math.max(0, Math.min(Math.round(requested), maxDelayMs));
}

/** Normalises an abort signal into a throwable error. */
export function abortReason(signal?: AbortSignal): Error {
  const reason: unknown = signal?.reason;
  if (reason instanceof Error) {
    return reason;
  }
  const error = new Error("The operation was aborted");
  error.name = "AbortError";
  return error;
}

/** True when the signal exists and has already been aborted. */
export function isAborted(signal?: AbortSignal): boolean {
  return signal !== undefined && signal.aborted;
}

/** Abortable sleep used between retries. */
export function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  if (isAborted(signal) && signal !== undefined) {
    return Promise.reject(abortReason(signal));
  }
  return new Promise<void>((resolve, reject) => {
    let timer: ReturnType<typeof setTimeout> | null = null;
    const onAbort = (): void => {
      if (timer !== null) {
        clearTimeout(timer);
      }
      reject(abortReason(signal));
    };
    timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

/** Parses a response body, tolerating empty and non-JSON payloads. */
export function parseBody(text: string): unknown {
  if (!text.trim()) {
    return {};
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

/** Extracts the API error code from a parsed error body. */
export function errorCode(body: unknown): string | undefined {
  if (body === null || typeof body !== "object") {
    return undefined;
  }
  const message = (body as Record<string, unknown>)["message"];
  return typeof message === "string" && message ? message : undefined;
}
