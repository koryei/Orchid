/**
 * Resilience layer for the zero-dependency Mastodon SDK.
 *
 * Adds bounded retry with `Retry-After` backoff for 429/502/503/504 responses and
 * AbortController driven request timeouts. Everything is expressed in Web Standards
 * (`fetch`, `Headers`, `AbortController`) so the SDK keeps zero runtime dependencies.
 */
import { MastodonClient, type MastodonClientConfig, type RequestOptions } from "./client";

export interface RetryPolicy {
  readonly maxRetries: number;
  readonly baseDelayMs: number;
  readonly maxDelayMs: number;
}

export const DEFAULT_RETRY_POLICY: RetryPolicy = {
  maxRetries: 3,
  baseDelayMs: 25,
  maxDelayMs: 2_000,
};

/** Transient statuses worth replaying: rate limits and upstream gateway outages. */
export const RETRYABLE_STATUSES: ReadonlySet<number> = new Set([429, 502, 503, 504]);

export interface RetryEvent {
  readonly attempt: number;
  readonly status: number;
  readonly delayMs: number;
}

export interface ResilienceOptions {
  readonly policy?: Partial<RetryPolicy>;
  readonly timeoutMs?: number;
  readonly sleep?: (delayMs: number) => Promise<void>;
  readonly now?: () => number;
  readonly onRetry?: (event: RetryEvent) => void;
}

const defaultSleep = (delayMs: number): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, delayMs);
  });

const abortReason = (signal: AbortSignal): Error =>
  signal.reason instanceof Error ? signal.reason : new Error("Request aborted");

/** Parses `Retry-After` in either delta-seconds or HTTP-date form into milliseconds. */
export const parseRetryAfter = (raw: string | null, now: number = Date.now()): number | undefined => {
  if (raw === null) return undefined;
  const trimmed = raw.trim();
  if (trimmed.length === 0) return undefined;
  if (/^\d+$/.test(trimmed)) return Number(trimmed) * 1000;
  const timestamp = Date.parse(trimmed);
  if (Number.isNaN(timestamp)) return undefined;
  return Math.max(0, timestamp - now);
};

/** Exponential backoff honouring a server supplied delay, capped by the policy. */
export const backoffDelay = (
  policy: RetryPolicy,
  attempt: number,
  retryAfterMs?: number
): number => {
  const exponential = policy.baseDelayMs * 2 ** attempt;
  const raw = retryAfterMs === undefined ? exponential : retryAfterMs;
  return Math.min(policy.maxDelayMs, Math.max(0, raw));
};

export const resolveRetryPolicy = (overrides: Partial<RetryPolicy> = {}): RetryPolicy => ({
  maxRetries: overrides.maxRetries ?? DEFAULT_RETRY_POLICY.maxRetries,
  baseDelayMs: overrides.baseDelayMs ?? DEFAULT_RETRY_POLICY.baseDelayMs,
  maxDelayMs: overrides.maxDelayMs ?? DEFAULT_RETRY_POLICY.maxDelayMs,
});

/**
 * Wraps a `fetch` implementation with bounded transient-failure retries.
 * The request body is a string in this SDK, so every attempt is replayable.
 */
export const createResilientFetch = (
  inner: typeof fetch,
  options: ResilienceOptions = {}
): typeof fetch => {
  const policy = resolveRetryPolicy(options.policy);
  const sleep = options.sleep ?? defaultSleep;
  const now = options.now ?? Date.now;
  const resilient = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    let attempt = 0;
    for (;;) {
      const response = await inner(input, init);
      if (!RETRYABLE_STATUSES.has(response.status) || attempt >= policy.maxRetries) {
        return response;
      }
      const signal = init?.signal ?? undefined;
      const delayMs = backoffDelay(
        policy,
        attempt,
        parseRetryAfter(response.headers.get("retry-after"), now())
      );
      options.onRetry?.({ attempt, status: response.status, delayMs });
      await response.text();
      attempt += 1;
      if (signal?.aborted) throw abortReason(signal);
      await sleep(delayMs);
      if (signal?.aborted) throw abortReason(signal);
    }
  };
  return resilient as unknown as typeof fetch;
};

export interface LinkedSignal {
  readonly signal: AbortSignal;
  readonly dispose: () => void;
}

/** Combines a caller signal with a timeout signal so either one cancels the request. */
export const linkAbortSignals = (signal: AbortSignal | undefined, timeoutMs: number): LinkedSignal => {
  const controller = new AbortController();
  const timer =
    timeoutMs > 0
      ? setTimeout(() => {
          controller.abort(new Error(`Request timed out after ${timeoutMs}ms`));
        }, timeoutMs)
      : null;
  const forward = (): void => {
    controller.abort(signal ? abortReason(signal) : new Error("Request aborted"));
  };
  if (signal) {
    if (signal.aborted) forward();
    else signal.addEventListener("abort", forward, { once: true });
  }
  return {
    signal: controller.signal,
    dispose: () => {
      if (timer !== null) clearTimeout(timer);
      signal?.removeEventListener("abort", forward);
    },
  };
};

export interface ResilientMastodonClientConfig {
  readonly client?: MastodonClientConfig;
  readonly resilience?: ResilienceOptions;
}

/** Mastodon SDK client with retry, backoff and timeout support. */
export class ResilientMastodonClient extends MastodonClient {
  private readonly timeoutMs: number;
  private readonly policy: RetryPolicy;

  constructor(config: MastodonClientConfig = {}, options: ResilienceOptions = {}) {
    super({ ...config, fetch: createResilientFetch(config.fetch ?? fetch, options) });
    this.timeoutMs = options.timeoutMs ?? 0;
    this.policy = resolveRetryPolicy(options.policy);
  }

  get retryPolicy(): RetryPolicy {
    return this.policy;
  }

  get timeout(): number {
    return this.timeoutMs;
  }

  override async request<T = unknown>(
    method: string,
    path: string,
    options: RequestOptions = {}
  ): Promise<T> {
    if (this.timeoutMs <= 0) return super.request<T>(method, path, options);
    const linked = linkAbortSignals(options.signal, this.timeoutMs);
    try {
      return await super.request<T>(method, path, { ...options, signal: linked.signal });
    } finally {
      linked.dispose();
    }
  }
}

export const createResilientMastodonClient = (
  config: MastodonClientConfig = {},
  options: ResilienceOptions = {}
): ResilientMastodonClient => new ResilientMastodonClient(config, options);
