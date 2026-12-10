/**
 * Zero-dependency TypeScript SDK for the Amazon Forecast Query Service
 * (2018-06-26).
 *
 * Uses only Web Standards: fetch, URL, Headers and AbortController. Both
 * operations of the service are AWS JSON 1.1 style calls against the root path
 * `POST /`, disambiguated by the `X-Amz-Target` header as encoded in the
 * OpenAPI document.
 */
import { appendQuery, resolveSameOrigin, splitTemplate, type QueryParams } from "./url";

/** Loose JSON object shape used for free-form payloads. */
export interface JsonObject {
  [key: string]: unknown;
}

/** Shape of one entry of {@link SDK_ENDPOINTS}. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Per-call options accepted by every SDK method. */
export interface RequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Configuration for {@link ForecastQueryClient}. */
export interface ForecastQueryClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class ForecastQueryApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly body: unknown;

  constructor(message: string, status: number, code: string, body: unknown) {
    super(message);
    this.name = "ForecastQueryApiError";
    this.status = status;
    this.code = code;
    this.body = body;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://forecastquery.${DEFAULT_REGION}.amazonaws.com`;

/** Header carrying the AWS JSON operation name. */
export const TARGET_HEADER = "X-Amz-Target";

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** Amazon Resource Name of a forecast (`arn:...:forecast:...`). */
export type Arn = string;
/** Amazon Resource Name of a what-if forecast; same shape, longer limit. */
export type LongArn = string;
/** ISO-8601 date-time string such as `2015-01-01T08:00:00`. */
export type DateTime = string;
/** Name of a dataset attribute or forecast dimension. */
export type AttributeName = string;
/** Value matched against an attribute in a filter. */
export type AttributeValue = string;
/** Opaque pagination token. */
export type NextToken = string;
/** Forecast timestamp of one data point. */
export type Timestamp = string;
/** Forecast value of one data point. */
export type Double = number;

/** Filtering criteria: attribute name to attribute value, 1-50 entries. */
export type Filters = Record<string, AttributeValue>;

/** One point of a forecast time series. */
export interface DataPoint {
  Timestamp?: Timestamp;
  Value?: Double;
}

/** Forecast values over time for one statistic. */
export type TimeSeries = DataPoint[];

/** Map of statistic name (`p10`, `p50`, `p90`, ...) to a time series. */
export type Predictions = Record<string, TimeSeries>;

/** Forecast payload returned by both query operations. */
export interface Forecast {
  Predictions?: Predictions;
}

/** Response of `QueryForecast`. */
export interface QueryForecastResponse {
  Forecast?: Forecast;
}

/** Request body of `QueryForecast`. */
export interface QueryForecastRequest {
  ForecastArn: Arn;
  StartDate?: DateTime;
  EndDate?: DateTime;
  Filters: Filters;
  NextToken?: NextToken;
}

/** Response of `QueryWhatIfForecast`. */
export interface QueryWhatIfForecastResponse {
  Forecast?: Forecast;
}

/** Request body of `QueryWhatIfForecast`. */
export interface QueryWhatIfForecastRequest {
  WhatIfForecastArn: LongArn;
  StartDate?: DateTime;
  EndDate?: DateTime;
  Filters: Filters;
  NextToken?: NextToken;
}

interface CallOptions {
  query?: QueryParams;
  body?: unknown;
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "POST",
    path: "/#X-Amz-Target=AmazonForecastRuntime.QueryForecast",
    operationId: "QueryForecast",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=AmazonForecastRuntime.QueryWhatIfForecast",
    operationId: "QueryWhatIfForecast",
  },
];

export type SdkEndpoint = (typeof SDK_ENDPOINTS)[number];

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function backoffMs(attempt: number, baseDelayMs: number, retryAfter: string | null): number {
  const seconds = retryAfter === null ? Number.NaN : Number(retryAfter);
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(seconds * 1000, 2000);
  }
  return baseDelayMs * (attempt + 1);
}

function errorCode(body: unknown, status: number): string {
  if (body !== null && typeof body === "object") {
    const record = body as Record<string, unknown>;
    const raw = record.__type ?? record.code ?? record.Code;
    if (typeof raw === "string" && raw.length > 0) {
      return raw.includes("#") ? raw.slice(raw.lastIndexOf("#") + 1) : raw;
    }
  }
  return `HTTP_${status}`;
}

/**
 * Client for the Amazon Forecast Query Service.
 *
 * Transport concerns (origin locking, timeouts, abort signals, retry with
 * backoff) live in one place so each operation stays a thin, typed wrapper.
 */
export class ForecastQueryClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: ForecastQueryClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? `https://forecastquery.${region}.amazonaws.com`).replace(
      /\/+$/,
      ""
    );
    this.defaultHeaders = { Accept: "application/json", ...config.headers };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
  }

  /** Resolves a concrete request path against the configured base URL. */
  buildUrl(path: string, query?: QueryParams): string {
    return resolveSameOrigin(this.baseUrl, appendQuery(path, query ?? {}));
  }

  private async request<T>(
    method: string,
    operationId: string,
    template: string,
    options: CallOptions = {}
  ): Promise<T> {
    const parts = splitTemplate(template);
    const url = this.buildUrl(parts.path, options.query);
    const payload = options.body === undefined ? undefined : JSON.stringify(options.body);
    const external = options.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers(this.defaultHeaders);
        if (parts.target.length > 0) {
          headers.set(TARGET_HEADER, parts.target);
        }
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        for (const [key, value] of Object.entries(options.headers ?? {})) {
          headers.set(key, value);
        }
        const response = await this.fetchImpl(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const parsed = parseBody(await response.text());
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new ForecastQueryApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          errorCode(parsed, response.status),
          parsed
        );
      } catch (error) {
        lastError = error;
        if (error instanceof ForecastQueryApiError) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, null));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        external?.removeEventListener("abort", onAbort);
      }
    }
    throw lastError;
  }

  /** Retrieves a forecast for a single item, filtered by the supplied criteria. */
  queryForecast(
    input: QueryForecastRequest,
    options?: RequestOptions
  ): Promise<QueryForecastResponse> {
    return this.request<QueryForecastResponse>(
      "POST",
      "QueryForecast",
      "/#X-Amz-Target=AmazonForecastRuntime.QueryForecast",
      { body: input, ...options }
    );
  }

  /** Retrieves a what-if forecast, filtered by the supplied criteria. */
  queryWhatIfForecast(
    input: QueryWhatIfForecastRequest,
    options?: RequestOptions
  ): Promise<QueryWhatIfForecastResponse> {
    return this.request<QueryWhatIfForecastResponse>(
      "POST",
      "QueryWhatIfForecast",
      "/#X-Amz-Target=AmazonForecastRuntime.QueryWhatIfForecast",
      { body: input, ...options }
    );
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: ForecastQueryClientConfig = {}): ForecastQueryClient {
  return new ForecastQueryClient(config);
}
