/**
 * HTTP transport for the SDK: one generic request loop handling retries,
 * `Retry-After` backoff, timeouts, aborts and single-flight OAuth refresh.
 */

export class GkeHubApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "GkeHubApiError";
    this.status = status;
    this.body = body;
  }
}

export interface RetryAuth {
  get(): Promise<string | undefined>;
  refresh(): Promise<string>;
}

export interface SendOptions {
  fetch: typeof globalThis.fetch;
  url: string;
  method: string;
  payload?: string;
  headers: Record<string, string>;
  timeoutMs: number;
  maxRetries: number;
  signal?: AbortSignal;
  auth?: RetryAuth;
}

export const RETRYABLE: readonly number[] = [429, 500, 502, 503, 504];

const MAX_BACKOFF_MS = 2000;

function parseBody(text: string): unknown {
  if (text.length === 0) return undefined;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function pause(attempt: number, retryAfter: string | null): Promise<void> {
  const seconds = retryAfter === null ? Number.NaN : Number(retryAfter);
  const ms =
    Number.isFinite(seconds) && seconds >= 0
      ? Math.min(seconds * 1000, MAX_BACKOFF_MS)
      : 50 * 2 ** attempt;
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function abortError(message: string): Error {
  const error = new Error(message);
  error.name = "AbortError";
  return error;
}

function isAborted(signal?: AbortSignal): boolean {
  return signal !== undefined && signal.aborted;
}

/** Executes one request with retries, timeouts, aborts and OAuth refresh. */
export async function sendRequest<T>(options: SendOptions): Promise<T> {
  let attempt = 0;
  let authRetries = 0;

  for (;;) {
    if (isAborted(options.signal)) {
      throw abortError("request aborted before send");
    }
    const token = options.auth === undefined ? undefined : await options.auth.get();
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), options.timeoutMs);
    const onAbort = (): void => controller.abort();
    options.signal?.addEventListener("abort", onAbort);
    try {
      const headers = new Headers(Object.entries(options.headers));
      if (token !== undefined) headers.set("Authorization", `Bearer ${token}`);
      if (options.payload !== undefined) headers.set("Content-Type", "application/json");
      const response = await options.fetch(options.url, {
        method: options.method,
        headers,
        body: options.payload,
        signal: controller.signal,
      });
      const parsed = parseBody(await response.text());
      if (response.ok) return parsed as T;
      if (response.status === 401 && options.auth !== undefined && authRetries === 0) {
        authRetries += 1;
        await options.auth.refresh();
        continue;
      }
      if (RETRYABLE.includes(response.status) && attempt < options.maxRetries) {
        await pause(attempt, response.headers.get("Retry-After"));
        attempt += 1;
        continue;
      }
      throw new GkeHubApiError(
        `HTTP ${response.status} for ${options.method} ${options.url}`,
        response.status,
        parsed
      );
    } catch (error) {
      if (error instanceof GkeHubApiError) throw error;
      // A caller-driven abort is final; a timeout or transport failure may be
      // retried while attempts remain.
      if (isAborted(options.signal) || attempt >= options.maxRetries) throw error;
      await pause(attempt, null);
      attempt += 1;
    } finally {
      clearTimeout(timer);
      options.signal?.removeEventListener("abort", onAbort);
    }
  }
}
