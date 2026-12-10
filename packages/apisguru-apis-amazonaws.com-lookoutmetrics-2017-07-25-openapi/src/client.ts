/**
 * Zero-dependency TypeScript SDK for the Amazon Lookout for Metrics API
 * (2017-07-25).
 *
 * Built on Web Standards only: `fetch`, `URL`, `URLSearchParams`, `Headers`
 * and `AbortController`. Every operation is a plain REST call against
 * `https://lookoutmetrics.{region}.amazonaws.com`; AWS Signature V4 headers
 * are supplied by the caller through the `Authorization` header.
 */
import {
  appendQuery,
  fillPath,
  resolveSameOrigin,
  type PageQuery,
  type QueryParams,
} from "./query";

export { appendQuery, fillPath, resolveSameOrigin };
export type { PageQuery, QueryParams };

/** Loose JSON object shape used for free-form AWS payloads. */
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

/** Configuration for {@link LookoutMetricsClient}. */
export interface LookoutMetricsClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Map of tag key to tag value. */
export type TagMap = Record<string, string>;

/** Amazon Resource Name of a Lookout for Metrics resource. */
export type Arn = string;

/** Anomaly detector frequency, expressed as an ISO-8601 duration. */
export type Frequency = "P1D" | "PT1H" | "PT10M" | "PT5M";

/** Aggregation applied to a metric. */
export type AggregationFunction = "AVG" | "SUM";

/** Format of an SNS notification. */
export type SnsFormat = "LONG_TEXT" | "SHORT_TEXT" | "JSON";

/** A single metric of a dataset. */
export interface Metric extends JsonObject {
  MetricName: string;
  AggregationFunction: AggregationFunction;
  Namespace?: string;
}

/** SNS channel configuration for an alert action. */
export interface SnsConfiguration extends JsonObject {
  RoleArn: Arn;
  SnsTopicArn: Arn;
  SnsFormat?: SnsFormat;
}

/** Lambda channel configuration for an alert action. */
export interface LambdaConfiguration extends JsonObject {
  RoleArn: Arn;
  LambdaArn: Arn;
}

/** Action performed when anomalies are detected. */
export interface Action extends JsonObject {
  SNSConfiguration?: SnsConfiguration;
  LambdaConfiguration?: LambdaConfiguration;
}

/** Body of every operation that only identifies a detector. */
export interface AnomalyDetectorArnRequest extends JsonObject {
  AnomalyDetectorArn: Arn;
}

/** Body of every operation that only identifies an alert. */
export interface AlertArnRequest extends JsonObject {
  AlertArn: Arn;
}

/** Body of every operation that only identifies a dataset. */
export interface MetricSetArnRequest extends JsonObject {
  MetricSetArn: Arn;
}

/** Error thrown for every non-2xx response. */
export class LookoutMetricsApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "LookoutMetricsApiError";
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_REGION = "us-east-1";

/** Base URL used when no region or base URL is configured. */
export const DEFAULT_BASE_URL = `https://lookoutmetrics.${DEFAULT_REGION}.amazonaws.com`;

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS = [
  { method: "POST", path: "/ActivateAnomalyDetector", operationId: "ActivateAnomalyDetector" },
  { method: "POST", path: "/BackTestAnomalyDetector", operationId: "BackTestAnomalyDetector" },
  { method: "POST", path: "/CreateAlert", operationId: "CreateAlert" },
  { method: "POST", path: "/CreateAnomalyDetector", operationId: "CreateAnomalyDetector" },
  { method: "POST", path: "/CreateMetricSet", operationId: "CreateMetricSet" },
  { method: "POST", path: "/DeactivateAnomalyDetector", operationId: "DeactivateAnomalyDetector" },
  { method: "POST", path: "/DeleteAlert", operationId: "DeleteAlert" },
  { method: "POST", path: "/DeleteAnomalyDetector", operationId: "DeleteAnomalyDetector" },
  { method: "POST", path: "/DescribeAlert", operationId: "DescribeAlert" },
  {
    method: "POST",
    path: "/DescribeAnomalyDetectionExecutions",
    operationId: "DescribeAnomalyDetectionExecutions",
  },
  { method: "POST", path: "/DescribeAnomalyDetector", operationId: "DescribeAnomalyDetector" },
  { method: "POST", path: "/DescribeMetricSet", operationId: "DescribeMetricSet" },
  { method: "POST", path: "/DetectMetricSetConfig", operationId: "DetectMetricSetConfig" },
  { method: "POST", path: "/GetAnomalyGroup", operationId: "GetAnomalyGroup" },
  { method: "POST", path: "/GetDataQualityMetrics", operationId: "GetDataQualityMetrics" },
  { method: "POST", path: "/GetFeedback", operationId: "GetFeedback" },
  { method: "POST", path: "/GetSampleData", operationId: "GetSampleData" },
  { method: "POST", path: "/ListAlerts", operationId: "ListAlerts" },
  { method: "POST", path: "/ListAnomalyDetectors", operationId: "ListAnomalyDetectors" },
  {
    method: "POST",
    path: "/ListAnomalyGroupRelatedMetrics",
    operationId: "ListAnomalyGroupRelatedMetrics",
  },
  { method: "POST", path: "/ListAnomalyGroupSummaries", operationId: "ListAnomalyGroupSummaries" },
  { method: "POST", path: "/ListAnomalyGroupTimeSeries", operationId: "ListAnomalyGroupTimeSeries" },
  { method: "POST", path: "/ListMetricSets", operationId: "ListMetricSets" },
  { method: "GET", path: "/tags/{resourceArn}", operationId: "ListTagsForResource" },
  { method: "POST", path: "/tags/{resourceArn}", operationId: "TagResource" },
  { method: "POST", path: "/PutFeedback", operationId: "PutFeedback" },
  { method: "DELETE", path: "/tags/{resourceArn}#tagKeys", operationId: "UntagResource" },
  { method: "POST", path: "/UpdateAlert", operationId: "UpdateAlert" },
  { method: "POST", path: "/UpdateAnomalyDetector", operationId: "UpdateAnomalyDetector" },
  { method: "POST", path: "/UpdateMetricSet", operationId: "UpdateMetricSet" },
] as const satisfies readonly EndpointSpec[];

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

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

function backoffMs(attempt: number, baseDelayMs: number, retryAfter: string | null): number {
  const seconds = retryAfter === null ? Number.NaN : Number(retryAfter);
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(seconds * 1000, 2000);
  }
  return baseDelayMs * (attempt + 1);
}

/**
 * Client for the Amazon Lookout for Metrics API.
 *
 * Transport concerns (timeouts, abort signals, retry with exponential backoff)
 * live in one place so every endpoint method stays a thin typed wrapper.
 */
export class LookoutMetricsClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: LookoutMetricsClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? `https://lookoutmetrics.${region}.amazonaws.com`).replace(
      /\/+$/,
      ""
    );
    this.defaultHeaders = { Accept: "application/json", ...config.headers };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
  }

  /** The origin every request is locked to. */
  get origin(): string {
    return new URL(this.baseUrl).origin;
  }

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(path: string): string {
    return resolveSameOrigin(this.baseUrl, path);
  }

  private async request<T>(
    method: string,
    path: string,
    body: JsonObject | undefined,
    options?: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path);
    const payload = body === undefined ? undefined : JSON.stringify(body);
    const external = options?.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      if (external?.aborted === true) {
        controller.abort();
      }
      try {
        const headers = new Headers(this.defaultHeaders);
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        for (const [key, value] of Object.entries(options?.headers ?? {})) {
          headers.set(key, value);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          init.body = payload;
        }
        const response = await this.fetchImpl(url, init);
        const text = await response.text();
        const parsed = parseBody(text);
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new LookoutMetricsApiError(
          `HTTP ${response.status} for ${method} ${path}`,
          response.status,
          parsed
        );
      } catch (error) {
        lastError = error;
        if (error instanceof LookoutMetricsApiError) {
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

  private send<T>(
    method: string,
    template: string,
    body: JsonObject | undefined,
    query: QueryParams = {},
    options?: RequestOptions
  ): Promise<T> {
    return this.request<T>(method, appendQuery(template, query), body, options);
  }

  private sendPath<T>(
    method: string,
    template: string,
    params: Record<string, string>,
    body: JsonObject | undefined,
    query: QueryParams = {},
    options?: RequestOptions
  ): Promise<T> {
    return this.request<T>(method, appendQuery(fillPath(template, params), query), body, options);
  }

  /** Activates an anomaly detector. */
  activateAnomalyDetector(
    body: AnomalyDetectorArnRequest,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.send("POST", "/ActivateAnomalyDetector", body, {}, options);
  }

  /** Runs a backtest for anomaly detection on the specified resource. */
  backTestAnomalyDetector(
    body: AnomalyDetectorArnRequest,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.send("POST", "/BackTestAnomalyDetector", body, {}, options);
  }

  /** Creates an alert for an anomaly detector. */
  createAlert(
    body: JsonObject & { AlertName: string; AnomalyDetectorArn: Arn; Action: Action },
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.send("POST", "/CreateAlert", body, {}, options);
  }

  /** Creates an anomaly detector. */
  createAnomalyDetector(
    body: JsonObject & { AnomalyDetectorName: string; AnomalyDetectorConfig: JsonObject },
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.send("POST", "/CreateAnomalyDetector", body, {}, options);
  }

  /** Creates a dataset. */
  createMetricSet(
    body: JsonObject & {
      AnomalyDetectorArn: Arn;
      MetricSetName: string;
      MetricList: readonly Metric[];
      MetricSource: JsonObject;
    },
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.send("POST", "/CreateMetricSet", body, {}, options);
  }

  /** Deactivates an anomaly detector. */
  deactivateAnomalyDetector(
    body: AnomalyDetectorArnRequest,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.send("POST", "/DeactivateAnomalyDetector", body, {}, options);
  }

  /** Deletes an alert. */
  deleteAlert(body: AlertArnRequest, options?: RequestOptions): Promise<JsonObject> {
    return this.send("POST", "/DeleteAlert", body, {}, options);
  }

  /** Deletes a detector and all of its datasets and alerts. */
  deleteAnomalyDetector(
    body: AnomalyDetectorArnRequest,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.send("POST", "/DeleteAnomalyDetector", body, {}, options);
  }

  /** Describes an alert. */
  describeAlert(body: AlertArnRequest, options?: RequestOptions): Promise<JsonObject> {
    return this.send("POST", "/DescribeAlert", body, {}, options);
  }

  /** Returns the status of the specified anomaly detection jobs. */
  describeAnomalyDetectionExecutions(
    body: AnomalyDetectorArnRequest & { Timestamp?: string; MaxResults?: number; NextToken?: string },
    query: PageQuery = {},
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.send("POST", "/DescribeAnomalyDetectionExecutions", body, query, options);
  }

  /** Describes a detector. */
  describeAnomalyDetector(
    body: AnomalyDetectorArnRequest,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.send("POST", "/DescribeAnomalyDetector", body, {}, options);
  }

  /** Describes a dataset. */
  describeMetricSet(body: MetricSetArnRequest, options?: RequestOptions): Promise<JsonObject> {
    return this.send("POST", "/DescribeMetricSet", body, {}, options);
  }

  /** Detects an Amazon S3 dataset's file format, interval and offset. */
  detectMetricSetConfig(
    body: JsonObject & { AnomalyDetectorArn: Arn; AutoDetectionMetricSource: JsonObject },
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.send("POST", "/DetectMetricSetConfig", body, {}, options);
  }

  /** Returns details about a group of anomalous metrics. */
  getAnomalyGroup(
    body: JsonObject & { AnomalyGroupId: string; AnomalyDetectorArn: Arn },
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.send("POST", "/GetAnomalyGroup", body, {}, options);
  }

  /** Returns details about the requested data quality metrics. */
  getDataQualityMetrics(
    body: AnomalyDetectorArnRequest & { MetricSetArn?: Arn },
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.send("POST", "/GetDataQualityMetrics", body, {}, options);
  }

  /** Gets feedback for an anomaly group. */
  getFeedback(
    body: JsonObject & {
      AnomalyDetectorArn: Arn;
      AnomalyGroupTimeSeriesFeedback: JsonObject;
      MaxResults?: number;
      NextToken?: string;
    },
    query: PageQuery = {},
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.send("POST", "/GetFeedback", body, query, options);
  }

  /** Returns a selection of sample records from an Amazon S3 datasource. */
  getSampleData(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.send("POST", "/GetSampleData", body, {}, options);
  }

  /** Lists the alerts attached to a detector. */
  listAlerts(
    body: JsonObject & { AnomalyDetectorArn?: Arn; NextToken?: string; MaxResults?: number } = {},
    query: PageQuery = {},
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.send("POST", "/ListAlerts", body, query, options);
  }

  /** Lists the detectors in the current AWS Region. */
  listAnomalyDetectors(
    body: JsonObject & { MaxResults?: number; NextToken?: string } = {},
    query: PageQuery = {},
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.send("POST", "/ListAnomalyDetectors", body, query, options);
  }

  /** Lists measures that are potential causes or effects of an anomaly group. */
  listAnomalyGroupRelatedMetrics(
    body: JsonObject & {
      AnomalyDetectorArn: Arn;
      AnomalyGroupId: string;
      RelationshipTypeFilter?: "CAUSE_OF_INPUT_ANOMALY_GROUP" | "EFFECT_OF_INPUT_ANOMALY_GROUP";
      MaxResults?: number;
      NextToken?: string;
    },
    query: PageQuery = {},
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.send("POST", "/ListAnomalyGroupRelatedMetrics", body, query, options);
  }

  /** Returns a list of anomaly groups. */
  listAnomalyGroupSummaries(
    body: JsonObject & {
      AnomalyDetectorArn: Arn;
      SensitivityThreshold: number;
      MaxResults?: number;
      NextToken?: string;
    },
    query: PageQuery = {},
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.send("POST", "/ListAnomalyGroupSummaries", body, query, options);
  }

  /** Gets a list of anomalous metrics for a measure in an anomaly group. */
  listAnomalyGroupTimeSeries(
    body: JsonObject & {
      AnomalyDetectorArn: Arn;
      AnomalyGroupId: string;
      MetricName: string;
      MaxResults?: number;
      NextToken?: string;
    },
    query: PageQuery = {},
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.send("POST", "/ListAnomalyGroupTimeSeries", body, query, options);
  }

  /** Lists the datasets in the current AWS Region. */
  listMetricSets(
    body: JsonObject & { AnomalyDetectorArn?: Arn; MaxResults?: number; NextToken?: string } = {},
    query: PageQuery = {},
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.send("POST", "/ListMetricSets", body, query, options);
  }

  /** Gets the tags for a detector, dataset or alert. */
  listTagsForResource(resourceArn: Arn, options?: RequestOptions): Promise<JsonObject> {
    return this.sendPath("GET", "/tags/{resourceArn}", { resourceArn }, undefined, {}, options);
  }

  /** Adds tags to a detector, dataset or alert. */
  tagResource(
    resourceArn: Arn,
    body: { Tags: TagMap },
    options?: RequestOptions
  ): Promise<JsonObject | undefined> {
    return this.sendPath("POST", "/tags/{resourceArn}", { resourceArn }, body, {}, options);
  }

  /** Adds feedback for an anomalous metric. */
  putFeedback(
    body: JsonObject & { AnomalyDetectorArn: Arn; AnomalyGroupTimeSeriesFeedback: JsonObject },
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.send("POST", "/PutFeedback", body, {}, options);
  }

  /** Removes tags from a detector, dataset or alert. */
  untagResource(
    resourceArn: Arn,
    tagKeys: readonly string[],
    options?: RequestOptions
  ): Promise<JsonObject | undefined> {
    return this.sendPath(
      "DELETE",
      "/tags/{resourceArn}#tagKeys",
      { resourceArn },
      undefined,
      { tagKeys },
      options
    );
  }

  /** Makes changes to an existing alert. */
  updateAlert(
    body: AlertArnRequest & { Action?: Action; AlertFilters?: JsonObject },
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.send("POST", "/UpdateAlert", body, {}, options);
  }

  /** Updates a detector. */
  updateAnomalyDetector(
    body: AnomalyDetectorArnRequest & JsonObject,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.send("POST", "/UpdateAnomalyDetector", body, {}, options);
  }

  /** Updates a dataset. */
  updateMetricSet(
    body: MetricSetArnRequest & JsonObject,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.send("POST", "/UpdateMetricSet", body, {}, options);
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: LookoutMetricsClientConfig = {}): LookoutMetricsClient {
  return new LookoutMetricsClient(config);
}
