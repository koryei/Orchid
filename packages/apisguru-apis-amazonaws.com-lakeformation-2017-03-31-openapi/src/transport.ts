/**
 * Transport primitives shared by the SDK client: JSON body parsing,
 * `Retry-After` aware backoff, abort-aware sleeping and the retry loop.
 *
 * Keeping them here (instead of inline in the client) makes each one testable
 * in isolation and keeps the minified client bundle small.
 */

/** HTTP statuses that are worth retrying. */
export const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 500, 502, 503, 504]);

export const DEFAULT_MAX_RETRIES = 2;
export const DEFAULT_TIMEOUT_MS = 15_000;

/** Upper bound for a single backoff sleep so a hostile header cannot stall a call. */
export const MAX_BACKOFF_MS = 2_000;

/** Everything the retry loop needs from the caller. */
export interface RetryPolicy {
  fetchImpl: typeof globalThis.fetch;
  maxRetries: number;
  timeoutMs: number;
  signal?: AbortSignal | undefined;
  makeError: (status: number, body: unknown) => Error;
}

/** Parses a JSON body, returning the raw text when it is not valid JSON. */
export function parseJsonBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

/**
 * Reads a retry delay in milliseconds from a `Retry-After` header or, when the
 * header is absent or unusable, from the `retryAfterSeconds` field that AWS
 * throttling responses put in the JSON body.
 */
export function retryAfterMs(header: string | null, body: unknown): number | null {
  const candidates: unknown[] = [header];
  if (typeof body === "object" && body !== null && !Array.isArray(body)) {
    candidates.push((body as Record<string, unknown>).retryAfterSeconds);
  }
  for (const candidate of candidates) {
    if (typeof candidate !== "string" && typeof candidate !== "number") {
      continue;
    }
    if (candidate === "") {
      continue;
    }
    const seconds = Number(candidate);
    if (Number.isFinite(seconds) && seconds > 0) {
      return Math.min(seconds * 1000, MAX_BACKOFF_MS);
    }
  }
  return null;
}

/** Exponential backoff, overridden by an explicit retry delay. */
export function backoffMs(attempt: number, retryAfter: number | null): number {
  if (retryAfter !== null) {
    return retryAfter;
  }
  return Math.min(50 * 2 ** attempt, MAX_BACKOFF_MS);
}

/** Creates a DOM-shaped abort error. */
export function abortError(message = "The operation was aborted"): Error {
  const error = new Error(message);
  error.name = "AbortError";
  return error;
}

/** Sleeps `ms`, rejecting early when `signal` aborts. */
export function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise<void>((resolve, reject) => {
    if (signal?.aborted === true) {
      reject(abortError());
      return;
    }
    let timer: ReturnType<typeof setTimeout> | undefined;
    const onAbort = (): void => {
      if (timer !== undefined) {
        clearTimeout(timer);
      }
      reject(abortError());
    };
    timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

/**
 * POSTs `body` and retries transient failures.
 *
 * Retries on {@link RETRYABLE_STATUS} responses and on network errors, honouring
 * `Retry-After`, and gives up immediately when the caller aborts: a timeout
 * aborts the attempt (and is retried), an external signal aborts the whole call.
 * An empty body resolves to `{}` (204 responses) and a non-JSON success body is
 * rejected instead of being leaked to the caller as a bogus object.
 */
export async function requestJson(
  url: string,
  headers: Headers,
  body: string,
  policy: RetryPolicy
): Promise<unknown> {
  const external = policy.signal;
  let lastError: unknown = new Error("request failed");

  for (let attempt = 0; attempt <= policy.maxRetries; attempt += 1) {
    const controller = new AbortController();
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, policy.timeoutMs);
    const onAbort = (): void => controller.abort();
    if (external?.aborted === true) {
      controller.abort();
    }
    external?.addEventListener("abort", onAbort);

    let status = 0;
    let ok = false;
    let text = "";
    let retryAfterHeader: string | null = null;
    try {
      const response = await policy.fetchImpl(url, {
        method: "POST",
        headers,
        body,
        signal: controller.signal,
      });
      status = response.status;
      ok = response.ok;
      retryAfterHeader = response.headers.get("Retry-After");
      text = await response.text();
    } catch (error) {
      if (external?.aborted === true) {
        throw error;
      }
      lastError = timedOut ? new Error(`Request timed out after ${policy.timeoutMs}ms`) : error;
      if (attempt < policy.maxRetries) {
        await sleep(backoffMs(attempt, null), external);
        continue;
      }
      throw lastError;
    } finally {
      clearTimeout(timer);
      external?.removeEventListener("abort", onAbort);
    }

    const parsed = parseJsonBody(text);
    if (ok) {
      if (text.length === 0) {
        return {};
      }
      if (typeof parsed === "string") {
        throw new Error(`Malformed JSON response body (${text.length} bytes)`);
      }
      return parsed;
    }
    if (RETRYABLE_STATUS.has(status) && attempt < policy.maxRetries) {
      await sleep(backoffMs(attempt, retryAfterMs(retryAfterHeader, parsed)), external);
      continue;
    }
    throw policy.makeError(status, parsed);
  }

  throw lastError;
}
