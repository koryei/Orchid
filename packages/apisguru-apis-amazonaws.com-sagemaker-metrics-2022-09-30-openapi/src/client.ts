/**
 * Zero-dependency TypeScript SDK for Amazon SageMaker Metrics (2022-09-30).
 *
 * Uses only Web Standards: fetch, URL, Headers and AbortController. Every
 * operation is a JSON request whose path selects the operation, matching the
 * OpenAPI document at
 * `specs/valid/apisguru-apis-amazonaws.com-sagemaker-metrics-2022-09-30-openapi.json`.
 */
import { resolveSameOrigin } from "./url";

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

/** Options accepted by every SDK method. */
export interface RequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/**
 * SigV4 signing headers accepted by the service. All are optional so callers
 * can sign requests themselves or inject a pre-signed set of headers.
 */
export interface SigV4Headers {
  "X-Amz-Content-Sha256"?: string;
  "X-Amz-Date"?: string;
  "X-Amz-Algorithm"?: string;
  "X-Amz-Credential"?: string;
  "X-Amz-Security-Token"?: string;
  "X-Amz-Signature"?: string;
  "X-Amz-SignedHeaders"?: string;
}

/** Configuration for {@link SageMakerMetricsClient}. */
export interface SageMakerMetricsClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  sigv4?: SigV4Headers;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class SageMakerMetricsApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "SageMakerMetricsApiError";
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://metrics.sagemaker.${DEFAULT_REGION}.amazonaws.com`;

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** Error code reported for a metric that could not be stored. */
export type PutMetricsErrorCode =
  | "METRIC_LIMIT_EXCEEDED"
  | "INTERNAL_ERROR"
  | "VALIDATION_ERROR"
  | "CONFLICT_ERROR";

/** Trial component name, 1-120 chars. */
export type ExperimentEntityName = string;

/** Metric name, 1-255 chars. */
export type MetricName = string;

/** ISO-8601 timestamp of when a metric was recorded. */
export type Timestamp = string;

/** Epoch step the metric belongs to. */
export type Step = number;

/** Double precision metric value. */
export type Double = number;

/** Integer used for metric indexes. */
export type Integer = number;

/** One raw metric value sent to the service. */
export interface RawMetricData {
  MetricName: MetricName;
  Timestamp: Timestamp;
  Step?: Step;
  Value: Double;
}

/** A list of raw metric values, 1-10 entries. */
export type RawMetricDataList = RawMetricData[];

/** Request body for the BatchPutMetrics operation. */
export interface BatchPutMetricsRequest {
  TrialComponentName: ExperimentEntityName;
  MetricData: RawMetricDataList;
}

/** An error that occurred while putting metric data. */
export interface BatchPutMetricsError {
  Code?: PutMetricsErrorCode;
  MetricIndex?: Integer;
}

/** Errors returned by BatchPutMetrics, 1-10 entries. */
export type BatchPutMetricsErrorList = BatchPutMetricsError[];

/** Response body for the BatchPutMetrics operation. */
export interface BatchPutMetricsResponse {
  Errors?: BatchPutMetricsErrorList;
}

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS = [
  { method: "PUT", path: "/BatchPutMetrics", operationId: "BatchPutMetrics" },
] as const;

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

/**
 * Client for the Amazon SageMaker Metrics dataplane API.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff) live in one
 * place so each endpoint method stays a thin, typed wrapper.
 */
export class SageMakerMetricsClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: SageMakerMetricsClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? `https://metrics.sagemaker.${region}.amazonaws.com`).replace(
      /\/+$/,
      ""
    );
    const sigv4: Record<string, string> = {};
    for (const [key, value] of Object.entries(config.sigv4 ?? {})) {
      if (value !== undefined) {
        sigv4[key] = value;
      }
    }
    this.defaultHeaders = {
      "Content-Type": "application/json",
      Accept: "application/json",
      ...sigv4,
      ...config.headers,
    };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
  }

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(path: string): string {
    return resolveSameOrigin(this.baseUrl, path);
  }

  private async request<T>(
    operationId: string,
    method: string,
    path: string,
    body: unknown,
    options?: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path);
    const payload = JSON.stringify(body);
    const external = options?.signal ?? this.signal;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers(this.defaultHeaders);
        for (const [key, value] of Object.entries(options?.headers ?? {})) {
          headers.set(key, value);
        }
        const response = await this.fetchImpl(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text);
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new SageMakerMetricsApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed
        );
      } catch (error) {
        if (error instanceof SageMakerMetricsApiError) {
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
    throw new SageMakerMetricsApiError(`Retries exhausted for ${operationId}`, 0, undefined);
  }

  /** Used to ingest training metrics into SageMaker. */
  batchPutMetrics(
    body: BatchPutMetricsRequest,
    options?: RequestOptions
  ): Promise<BatchPutMetricsResponse> {
    return this.request<BatchPutMetricsResponse>(
      "BatchPutMetrics",
      "PUT",
      "/BatchPutMetrics",
      body,
      options
    );
  }
}

/** Creates a client with the given configuration. */
export function createClient(
  config: SageMakerMetricsClientConfig = {}
): SageMakerMetricsClient {
  return new SageMakerMetricsClient(config);
}
