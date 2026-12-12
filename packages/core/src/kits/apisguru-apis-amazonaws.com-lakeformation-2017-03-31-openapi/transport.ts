/** Transport primitives: JSON parsing, retry-aware backoff and the retry loop. */

export const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 500, 502, 503, 504]);

export const DEFAULT_MAX_RETRIES = 2;
export const DEFAULT_TIMEOUT_MS = 15_000;

export const MAX_BACKOFF_MS = 2_000;

export interface RetryPolicy {
  fetchImpl: typeof globalThis.fetch;
  maxRetries: number;
  timeoutMs: number;
  signal?: AbortSignal | undefined;
  makeError: (status: number, body: unknown) => Error;
}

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

export function backoffMs(attempt: number, retryAfter: number | null): number {
  if (retryAfter !== null) {
    return retryAfter;
  }
  return Math.min(50 * 2 ** attempt, MAX_BACKOFF_MS);
}

export function abortError(message = "The operation was aborted"): Error {
  const error = new Error(message);
  error.name = "AbortError";
  return error;
}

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
 * POSTs `body` and retries transient failures, honouring `Retry-After`.
 * An empty success body resolves to `{}`; a non-JSON success body is rejected.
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
