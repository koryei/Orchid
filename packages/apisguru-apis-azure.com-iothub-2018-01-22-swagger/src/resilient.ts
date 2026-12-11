/**
 * Stateful retry + auth transport for the Azure IoT Hub SDK.
 *
 * The raw SDK client issues one fetch per attempt. This module wraps fetch
 * with the production transport policy Azure expects:
 *  - 429 / 502 / 503 / 504 are retried honouring Retry-After (seconds, HTTP
 *    date, retry-after-ms and the Azure x-ms-retry-after-ms header) and
 *    exponential backoff.
 *  - 401 invalidates the cached bearer token and retries once through a
 *    single-flight token source, so a burst of concurrent 401s mints exactly
 *    one new token. Invalidation is scoped to the token that was actually
 *    rejected, so a late 401 for an old token cannot discard a fresh one.
 *  - A per-attempt AbortController timeout aborts hung sockets. Timeouts are
 *    never retried: retrying a hung request multiplies latency by the retry
 *    budget without improving the odds of success.
 *  - Network failures are retried with backoff until the budget is spent.
 */
import { IotHubClient, type ClientOptions } from "./client.js";
import type { TokenSource } from "./auth.js";

export interface RetryInfo {
  readonly attempt: number;
  readonly status: number;
  readonly delayMs: number;
}

export interface ResilientFetchOptions {
  fetch?: typeof globalThis.fetch;
  tokenSource?: TokenSource;
  maxRetries?: number;
  baseDelayMs?: number;
  maxDelayMs?: number;
  timeoutMs?: number;
  sleep?: (ms: number) => Promise<void>;
  now?: () => number;
  onRetry?: (info: RetryInfo) => void;
}

export interface ResilientClientOptions extends ClientOptions {
  tokenSource?: TokenSource;
  sleep?: (ms: number) => Promise<void>;
  now?: () => number;
  onRetry?: (info: RetryInfo) => void;
}

export class TimeoutError extends Error {
  constructor(timeoutMs: number) {
    super(`Request timed out after ${timeoutMs}ms`);
    this.name = "TimeoutError";
  }
}

const RETRYABLE_STATUS = new Set([429, 502, 503, 504]);

function parseDelayHeader(raw: string | null): number | undefined {
  if (raw === null) return undefined;
  const trimmed = raw.trim();
  if (/^\d+$/.test(trimmed)) return Number(trimmed);
  return undefined;
}

/**
 * Parses a Retry-After value into milliseconds. Accepts both the delta-seconds
 * form and the HTTP-date form, which Azure returns under heavy throttling.
 */
export function parseRetryAfter(value: string | null, nowMs: number): number | undefined {
  if (value === null) return undefined;
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  if (/^\d+$/.test(trimmed)) return Number(trimmed) * 1000;
  const at = Date.parse(trimmed);
  if (Number.isNaN(at)) return undefined;
  return Math.max(0, at - nowMs);
}

function retryDelayMs(response: Response, nowMs: number): number | undefined {
  const millis =
    parseDelayHeader(response.headers.get("retry-after-ms")) ??
    parseDelayHeader(response.headers.get("x-ms-retry-after-ms"));
  if (millis !== undefined) return millis;
  return parseRetryAfter(response.headers.get("retry-after"), nowMs);
}

async function discard(response: Response): Promise<void> {
  try {
    if (response.body) {
      await response.body.cancel();
    } else {
      await response.text();
    }
  } catch {
    // The body is already unusable; nothing to release.
  }
}

interface AttemptOutcome {
  response?: Response;
  error?: unknown;
  timedOut: boolean;
  tokenUsed?: string;
}

export function createResilientFetch(options: ResilientFetchOptions = {}): typeof globalThis.fetch {
  const inner = options.fetch ?? globalThis.fetch;
  const maxRetries = options.maxRetries ?? 3;
  const baseDelayMs = options.baseDelayMs ?? 20;
  const maxDelayMs = options.maxDelayMs ?? 2_000;
  const timeoutMs = options.timeoutMs ?? 15_000;
  const now = options.now ?? Date.now;
  const sleep =
    options.sleep ?? ((ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms)));

  const attempt = async (input: RequestInfo | URL, init: RequestInit | undefined): Promise<AttemptOutcome> => {
    const outer = init?.signal ?? null;
    const headers = new Headers(init?.headers);
    let tokenUsed: string | undefined;
    if (options.tokenSource) {
      tokenUsed = await options.tokenSource.getToken();
      headers.set("Authorization", `Bearer ${tokenUsed}`);
    }
    const controller = new AbortController();
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, timeoutMs);
    const forward = (): void => controller.abort();
    if (outer) {
      if (outer.aborted) controller.abort();
      else outer.addEventListener("abort", forward, { once: true });
    }
    try {
      const response = await inner(input, { ...init, headers, signal: controller.signal });
      return { response, timedOut, tokenUsed };
    } catch (error) {
      return { error, timedOut, tokenUsed };
    } finally {
      clearTimeout(timer);
      outer?.removeEventListener("abort", forward);
    }
  };

  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    let attemptIndex = 0;
    let refreshed = false;

    for (;;) {
      const outcome = await attempt(input, init);

      if (outcome.error !== undefined) {
        if (outcome.timedOut) throw new TimeoutError(timeoutMs);
        if (init?.signal?.aborted || attemptIndex >= maxRetries) throw outcome.error;
        const delayMs = Math.min(baseDelayMs * 2 ** attemptIndex, maxDelayMs);
        attemptIndex++;
        if (delayMs > 0) await sleep(delayMs);
        continue;
      }

      const response = outcome.response as Response;

      if (response.status === 401 && options.tokenSource && !refreshed) {
        refreshed = true;
        options.tokenSource.invalidate(outcome.tokenUsed);
        await discard(response);
        continue;
      }

      if (RETRYABLE_STATUS.has(response.status) && attemptIndex < maxRetries) {
        const hinted = retryDelayMs(response, now());
        const delayMs = Math.min(hinted ?? baseDelayMs * 2 ** attemptIndex, maxDelayMs);
        await discard(response);
        options.onRetry?.({ attempt: attemptIndex, status: response.status, delayMs });
        attemptIndex++;
        if (delayMs > 0) await sleep(delayMs);
        continue;
      }

      return response;
    }
  };

  return impl as typeof globalThis.fetch;
}

/**
 * Builds an IotHubClient whose transport owns retries, timeouts and token
 * refresh. The inner client keeps a backstop abort that covers the whole retry
 * budget, including the sleeps between attempts, so a single call can never
 * hang forever while still allowing Retry-After waits to complete.
 */
export function createResilientClient(options: ResilientClientOptions = {}): IotHubClient {
  const timeoutMs = options.timeoutMs ?? 15_000;
  const maxRetries = options.maxRetries ?? 3;
  const maxDelayMs = 2_000;
  const transport = createResilientFetch({
    fetch: options.fetch,
    tokenSource: options.tokenSource,
    maxRetries,
    baseDelayMs: options.baseDelayMs ?? 20,
    maxDelayMs,
    timeoutMs,
    sleep: options.sleep,
    now: options.now,
    onRetry: options.onRetry,
  });
  return new IotHubClient({
    baseUrl: options.baseUrl,
    headers: options.headers,
    apiVersion: options.apiVersion,
    fetch: transport,
    maxRetries: 0,
    baseDelayMs: 0,
    timeoutMs: timeoutMs + (timeoutMs + maxDelayMs) * (maxRetries + 1),
  });
}
