/**
 * Chaos-hardened transport for the MSK SDK.
 *
 * {@link ResilientKafkaClient} is a drop-in replacement for
 * {@link KafkaClient} that keeps the same public surface but hardens the
 * transport against hostile and flaky servers:
 *
 * - `429` / `5xx` retries honour `Retry-After` in both delta-seconds and
 *   HTTP-date form, clamped to a caller supplied ceiling.
 * - Retry sleeps are abortable, so an `AbortController` cancels a pending
 *   backoff immediately instead of after the timer fires.
 * - A pre-aborted signal never reaches the network.
 * - Timeouts retry with a fresh `AbortSignal.timeout`, then surface the abort.
 * - Empty `204` bodies and truncated/non-JSON payloads are tolerated.
 * - OAuth bearer tokens are refreshed through a single-flight provider, so a
 *   burst of concurrent calls performs exactly one refresh, and a `401`
 *   invalidates the cached token and retries once with a fresh one.
 */
import {
  KafkaApiError,
  KafkaClient,
  SDK_ENDPOINTS,
  type KafkaClientConfig,
  type OperationId,
  type PathParams,
  type QueryParams,
  type RequestOptions,
} from "./client";

/** HTTP status codes that a retry may recover from. */
export const RETRYABLE_STATUSES: readonly number[] = [429, 500, 502, 503, 504];

/** Default ceiling applied to any single retry delay. */
export const DEFAULT_MAX_DELAY_MS = 2000;

/** Default freshness margin applied to cached OAuth tokens. */
export const DEFAULT_TOKEN_SKEW_MS = 30_000;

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
function parseBody(text: string): unknown {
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
function errorCode(body: unknown): string | undefined {
  if (body === null || typeof body !== "object") {
    return undefined;
  }
  const message = (body as Record<string, unknown>)["message"];
  return typeof message === "string" && message ? message : undefined;
}

/** One OAuth access token with its absolute expiry. */
export interface OAuthToken {
  readonly accessToken: string;
  readonly expiresAt: number;
  readonly tokenType?: string;
}

/** Configuration of an {@link OAuthTokenProvider}. */
export interface OAuthTokenProviderOptions {
  readonly refresh: (signal?: AbortSignal) => Promise<OAuthToken>;
  readonly now?: () => number;
  readonly skewMs?: number;
}

/**
 * Single-flight OAuth token cache.
 *
 * Concurrent callers that find no fresh token share one in-flight refresh, so
 * a thundering herd of SDK calls triggers exactly one token request. A failed
 * refresh clears the in-flight slot and is rethrown to every waiter, letting
 * the next call try again.
 */
export class OAuthTokenProvider {
  private token: OAuthToken | null = null;
  private inFlight: Promise<OAuthToken> | null = null;
  private refreshCount = 0;
  private readonly refresh: (signal?: AbortSignal) => Promise<OAuthToken>;
  private readonly now: () => number;
  private readonly skewMs: number;

  constructor(options: OAuthTokenProviderOptions) {
    this.refresh = options.refresh;
    this.now = options.now ?? ((): number => Date.now());
    this.skewMs = options.skewMs ?? DEFAULT_TOKEN_SKEW_MS;
  }

  /** Number of refresh operations actually started (single-flight deduped). */
  get refreshes(): number {
    return this.refreshCount;
  }

  /** The cached token, if any, without refreshing. */
  get cached(): OAuthToken | null {
    return this.token;
  }

  /** Returns a valid access token, refreshing at most once concurrently. */
  async getToken(signal?: AbortSignal): Promise<string> {
    const cached = this.token;
    if (cached !== null && cached.expiresAt - this.skewMs > this.now()) {
      return cached.accessToken;
    }
    return (await this.refreshOnce(signal)).accessToken;
  }

  /** Drops the cached token; the next call performs a fresh refresh. */
  invalidate(): void {
    this.token = null;
  }

  private refreshOnce(signal?: AbortSignal): Promise<OAuthToken> {
    if (this.inFlight === null) {
      this.refreshCount += 1;
      const pending = this.refresh(signal).then((token) => {
        this.token = token;
        return token;
      });
      this.inFlight = pending.finally(() => {
        this.inFlight = null;
      });
    }
    return this.inFlight;
  }
}

/** One retry decision, reported to {@link ResilientClientConfig.onRetry}. */
export interface RetryEvent {
  readonly operationId: OperationId;
  readonly attempt: number;
  readonly status: number;
  readonly delayMs: number;
}

/** Configuration of a {@link ResilientKafkaClient}. */
export interface ResilientClientConfig extends KafkaClientConfig {
  readonly tokenProvider?: OAuthTokenProvider;
  readonly maxDelayMs?: number;
  readonly onRetry?: (event: RetryEvent) => void;
}

/** Immutable transport settings of a {@link ResilientKafkaClient}. */
interface ResilienceSettings {
  readonly fetchImpl: typeof globalThis.fetch;
  readonly timeoutMs: number;
  readonly maxRetries: number;
  readonly baseDelayMs: number;
  readonly maxDelayMs: number;
  readonly signal: AbortSignal | undefined;
  readonly getAuthHeader: (() => Promise<string | undefined> | string | undefined) | undefined;
  readonly tokenProvider: OAuthTokenProvider | undefined;
  readonly onRetry: ((event: RetryEvent) => void) | undefined;
  readonly headers: Record<string, string>;
}

/**
 * `KafkaClient` with abortable retries, `Retry-After` awareness, single-flight
 * OAuth refresh and `401` token invalidation.
 */
export class ResilientKafkaClient extends KafkaClient {
  private readonly resilience: ResilienceSettings;

  constructor(config: ResilientClientConfig = {}) {
    super(config);
    this.resilience = {
      fetchImpl: config.fetch ?? globalThis.fetch,
      timeoutMs: config.timeoutMs ?? 15_000,
      maxRetries: config.maxRetries ?? 2,
      baseDelayMs: config.baseDelayMs ?? 50,
      maxDelayMs: config.maxDelayMs ?? DEFAULT_MAX_DELAY_MS,
      signal: config.signal,
      getAuthHeader: config.getAuthHeader,
      tokenProvider: config.tokenProvider,
      onRetry: config.onRetry,
      headers: { ...config.headers },
    };
  }

  /** Dispatches one operation, retrying transient failures with backoff. */
  override async call<T>(
    operationId: OperationId,
    options: RequestOptions = {},
    pathParams?: PathParams,
    query?: QueryParams,
    body?: unknown
  ): Promise<T> {
    const settings = this.resilience;
    const endpoint = SDK_ENDPOINTS.find((candidate) => candidate.operationId === operationId);
    if (endpoint === undefined) {
      throw new Error(`Unknown operation: ${operationId}`);
    }
    const url = this.buildUrl(endpoint.path, pathParams, query);
    const payload = body === undefined ? undefined : JSON.stringify(body);
    const external = options.signal ?? settings.signal;
    const attempts = settings.maxRetries + 1;

    for (let attempt = 0; attempt < attempts; attempt += 1) {
      if (isAborted(external)) {
        throw abortReason(external);
      }
      const timeout = AbortSignal.timeout(settings.timeoutMs);
      const signal = external === undefined ? timeout : AbortSignal.any([external, timeout]);
      try {
        const headers = new Headers(settings.headers);
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        for (const [key, value] of Object.entries(options.headers ?? {})) {
          headers.set(key, value);
        }
        const auth = await this.resolveAuth();
        if (auth !== undefined && auth !== "") {
          headers.set("Authorization", auth);
        }
        const response = await settings.fetchImpl(url, {
          method: endpoint.method,
          headers,
          body: payload,
          signal,
        });
        const parsed = parseBody(await response.text());
        if (response.ok) {
          return parsed as T;
        }
        if (isAborted(external)) {
          throw abortReason(external);
        }
        const canRetry = attempt + 1 < attempts;
        if (RETRYABLE_STATUSES.includes(response.status) && canRetry) {
          const delayMs = backoffDelay(
            attempt,
            settings.baseDelayMs,
            parseRetryAfter(response.headers.get("Retry-After")),
            settings.maxDelayMs
          );
          settings.onRetry?.({ operationId, attempt, status: response.status, delayMs });
          await sleep(delayMs, external);
          continue;
        }
        if (response.status === 401 && settings.tokenProvider !== undefined && canRetry) {
          settings.tokenProvider.invalidate();
          settings.onRetry?.({ operationId, attempt, status: 401, delayMs: 0 });
          continue;
        }
        throw new KafkaApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed,
          errorCode(parsed)
        );
      } catch (error) {
        if (error instanceof KafkaApiError) {
          throw error;
        }
        if (isAborted(external)) {
          throw abortReason(external);
        }
        if (attempt + 1 >= attempts) {
          throw error;
        }
        const delayMs = backoffDelay(attempt, settings.baseDelayMs, null, settings.maxDelayMs);
        settings.onRetry?.({ operationId, attempt, status: 0, delayMs });
        await sleep(delayMs, external);
      }
    }
    throw new Error(`Retries exhausted for ${operationId}`);
  }

  private async resolveAuth(): Promise<string | undefined> {
    const settings = this.resilience;
    if (settings.tokenProvider !== undefined) {
      return settings.tokenProvider.getToken();
    }
    if (settings.getAuthHeader === undefined) {
      return undefined;
    }
    return settings.getAuthHeader();
  }
}

/** Creates a chaos-hardened client with the given configuration. */
export function createResilientClient(config: ResilientClientConfig = {}): ResilientKafkaClient {
  return new ResilientKafkaClient(config);
}
