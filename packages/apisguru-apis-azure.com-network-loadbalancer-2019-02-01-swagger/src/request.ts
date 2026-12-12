/**
 * Request execution shared by every SDK operation: header assembly, the
 * per-attempt timeout, retry of transient failures and `Retry-After` backoff.
 */
import {
  ApiError,
  redactSecrets,
  safeHeaderName,
  safeHeaderValue,
  sleep,
} from "./http";

/** Minimal fetch signature the dispatcher depends on (Web Standard subset). */
export type HttpFetch = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Everything the dispatcher needs that belongs to the client instance. */
export interface RequestOptions {
  readonly fetch: HttpFetch;
  readonly timeoutMs: number;
  readonly maxRetries: number;
  readonly baseDelayMs: number;
  readonly headers: Readonly<Record<string, string>>;
  readonly accessToken: string | undefined;
}

const RETRY = new Set([429, 502, 503, 504]);
const MAX_RETRY_AFTER_MS = 2000;
const ABORTED = "The operation was aborted";

/** Resolve after `ms`, or reject as soon as the caller aborts. */
function wait(ms: number, signal: AbortSignal | undefined): Promise<void> {
  if (signal?.aborted) return Promise.reject(new Error(ABORTED));
  if (!signal) return sleep(ms);
  return new Promise<void>((resolve, reject) => {
    const onAbort = (): void => {
      clearTimeout(timer);
      reject(new Error(ABORTED));
    };
    const timer = setTimeout(() => {
      signal.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    signal.addEventListener("abort", onAbort, { once: true });
  });
}

/** Read a `Retry-After` header (seconds or HTTP date) as a bounded delay. */
function retryAfterMs(response: Response): number | undefined {
  const raw = response.headers.get("Retry-After");
  if (raw === null) return undefined;
  const seconds = Number(raw);
  const ms = Number.isFinite(seconds) ? seconds * 1000 : Date.parse(raw) - Date.now();
  if (!Number.isFinite(ms) || ms <= 0) return 0;
  return Math.min(ms, MAX_RETRY_AFTER_MS);
}

/** One HTTP attempt with its own abort controller and timeout timer. */
async function attempt(
  url: URL,
  method: string,
  payload: string | undefined,
  signal: AbortSignal | undefined,
  options: RequestOptions
): Promise<Response> {
  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, options.timeoutMs);
  const forward = (): void => controller.abort();
  signal?.addEventListener("abort", forward, { once: true });
  try {
    const headers = new Headers();
    for (const [key, value] of Object.entries(options.headers)) {
      headers.set(safeHeaderName(key), safeHeaderValue(key, value));
    }
    headers.set("Accept", "application/json");
    if (options.accessToken !== undefined) {
      headers.set(
        "Authorization",
        `Bearer ${safeHeaderValue("Authorization", options.accessToken)}`
      );
    }
    const init: RequestInit = { method, headers, signal: controller.signal };
    if (payload !== undefined) {
      headers.set("Content-Type", "application/json");
      init.body = payload;
    }
    return await options.fetch(url, init);
  } catch (error) {
    if (signal?.aborted) throw new Error(ABORTED);
    if (timedOut) {
      throw new Error(
        redactSecrets(`Request timed out after ${options.timeoutMs}ms: ${method} ${url.pathname}`)
      );
    }
    throw new Error(redactSecrets(error instanceof Error ? error.message : String(error)));
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", forward);
  }
}

/**
 * Send one request, retrying 429/502/503/504 responses, timeouts and network
 * failures up to `maxRetries` times. Caller aborts are never retried.
 */
export async function request(
  url: URL,
  method: string,
  payload: string | undefined,
  signal: AbortSignal | undefined,
  options: RequestOptions
): Promise<Response> {
  for (let index = 0; ; index += 1) {
    if (signal?.aborted) throw new Error(ABORTED);
    let response: Response;
    try {
      response = await attempt(url, method, payload, signal, options);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      if (message === ABORTED || index >= options.maxRetries) throw error;
      await wait(options.baseDelayMs * (index + 1), signal);
      continue;
    }
    if (response.ok) return response;
    const text = redactSecrets(await response.text());
    let parsed: unknown = text;
    try {
      parsed = JSON.parse(text) as unknown;
    } catch {
      parsed = text;
    }
    if (RETRY.has(response.status) && index < options.maxRetries) {
      const after = retryAfterMs(response) ?? 0;
      await wait(after > 0 ? after : options.baseDelayMs * (index + 1), signal);
      continue;
    }
    const reason = typeof parsed === "string" ? parsed : JSON.stringify(parsed ?? "");
    throw new ApiError(
      redactSecrets(`HTTP ${response.status} for ${method} ${url.pathname}`) +
        (reason ? `: ${reason}` : ""),
      response.status,
      parsed
    );
  }
}
