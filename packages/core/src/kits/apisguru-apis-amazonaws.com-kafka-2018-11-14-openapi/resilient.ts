/**
 * Chaos-hardened transport for the MSK SDK.
 *
 * {@link ResilientKafkaClient} keeps the public surface of `KafkaClient` but
 * hardens the transport against hostile and flaky servers:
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
import { SDK_ENDPOINTS } from "./endpoints";
import { OAuthTokenProvider } from "./oauth";
import {
  DEFAULT_MAX_DELAY_MS,
  RETRYABLE_STATUSES,
  abortReason,
  backoffDelay,
  errorCode,
  isAborted,
  parseBody,
  parseRetryAfter,
  sleep,
} from "./retry";
import { KafkaApiError, KafkaClient } from "./transport";
import type { KafkaClientConfig, PathParams, QueryParams, RequestOptions } from "./types";

export {
  DEFAULT_MAX_DELAY_MS,
  RETRYABLE_STATUSES,
  abortReason,
  backoffDelay,
  isAborted,
  parseRetryAfter,
  sleep,
} from "./retry";
export { DEFAULT_TOKEN_SKEW_MS, OAuthTokenProvider } from "./oauth";
export type { OAuthToken, OAuthTokenProviderOptions } from "./oauth";

/** One retry decision, reported to {@link ResilientClientConfig.onRetry}. */
export interface RetryEvent {
  readonly operationId: string;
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
    operationId: string,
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
