/**
 * Zero-dependency TypeScript SDK for AWS Performance Insights (2018-02-27).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Requests follow the AWS JSON 1.1 protocol: every operation
 * is a POST to the service root with an `X-Amz-Target` header naming the
 * operation and a JSON body.
 */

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

/** Configuration for {@link PiClient}. */
export interface PiClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class PiApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  readonly code: string | undefined;

  constructor(message: string, status: number, body: unknown, code?: string) {
    super(message);
    this.name = "PiApiError";
    this.status = status;
    this.body = body;
    this.code = code;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://pi.${DEFAULT_REGION}.amazonaws.com`;
export const SERVICE_TARGET_PREFIX = "PerformanceInsightsv20180227";

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** ISO-8601 timestamp. */
export type ISOTimestamp = string;
/** Non-empty request string, at most 256 characters. */
export type RequestString = string;
/** Maximum number of items returned by a paginated call (0-25). */
export type MaxResults = number;
/** Opaque pagination token. */
export type NextToken = string;
/** Amazon Web Services service that owns the data source. */
export type ServiceType = "RDS" | "DOCDB";
/** Immutable region-unique identifier of a data source. */
export type IdentifierString = string;
/** Status of a dimension detail value. */
export type DetailStatus = "AVAILABLE" | "PROCESSING" | "UNAVAILABLE";
/** Status of a Performance Insights feature on a DB instance. */
export type FeatureStatus =
  | "ENABLED"
  | "DISABLED"
  | "UNSUPPORTED"
  | "ENABLED_PENDING_REBOOT"
  | "DISABLED_PENDING_REBOOT"
  | "UNKNOWN";
/** Timestamp alignment of the returned time periods. */
export type PeriodAlignment = "END_TIME" | "START_TIME";

/** Name-value map of dimensions. */
export interface DimensionMap {
  [key: string]: RequestString;
}

/** Map of dimension name to filter value. */
export interface MetricQueryFilterMap {
  [key: string]: RequestString;
}

/** Map of additional metric name to numeric value. */
export interface AdditionalMetricsMap {
  [key: string]: number;
}

/** A timestamp and a single numerical value. */
export interface DataPoint {
  Timestamp: ISOTimestamp;
  Value: number;
}

/** One metric key with its time-ordered data points. */
export interface MetricKeyDataPoints {
  Key?: ResponseResourceMetricKey;
  DataPoints?: DataPoint[];
}

/** Aggregated metric values for one dimension key. */
export interface DimensionKeyDescription {
  Dimensions?: DimensionMap;
  Total?: number;
  AdditionalMetrics?: AdditionalMetricsMap;
  Partitions?: number[];
}

/** A partition of dimension keys. */
export interface ResponsePartitionKey {
  Dimensions: DimensionMap;
}

/** Detail of one dimension within a group. */
export interface DimensionDetail {
  Identifier?: string;
}

/** Details of a dimension group. */
export interface DimensionGroupDetail {
  Group?: string;
  Dimensions?: DimensionDetail[];
}

/** Available dimension groups for one metric type. */
export interface MetricDimensionGroups {
  Metric?: string;
  Groups?: DimensionGroupDetail[];
}

/** Detail data for one dimension. */
export interface DimensionKeyDetail {
  Value?: string;
  Dimension?: string;
  Status?: DetailStatus;
}

/** Metadata of one Performance Insights feature. */
export interface FeatureMetadata {
  Status?: FeatureStatus;
}

/** Map of feature name to its metadata. */
export interface FeatureMetadataMap {
  [key: string]: FeatureMetadata;
}

/** A logical grouping of metrics for a related subject area. */
export interface DimensionGroup {
  Group: RequestString;
  Dimensions?: RequestString[];
  Limit?: number;
}

/** A single query to be processed. */
export interface MetricQuery {
  Metric: RequestString;
  GroupBy?: DimensionGroup;
  Filter?: MetricQueryFilterMap;
}

/** Metric name and the dimensions valid for it. */
export interface ResponseResourceMetricKey {
  Metric: string;
  Dimensions?: DimensionMap;
}

/** Full name, description and unit of a metric. */
export interface ResponseResourceMetric {
  Metric?: string;
  Description?: string;
  Unit?: string;
}

export interface DescribeDimensionKeysRequest extends JsonObject {
  ServiceType: ServiceType;
  Identifier: RequestString;
  StartTime: ISOTimestamp;
  EndTime: ISOTimestamp;
  Metric: RequestString;
  PeriodInSeconds?: number;
  GroupBy: DimensionGroup;
  AdditionalMetrics?: RequestString[];
  PartitionBy?: DimensionGroup;
  Filter?: MetricQueryFilterMap;
  MaxResults?: MaxResults;
  NextToken?: NextToken;
}

export interface DescribeDimensionKeysResponse extends JsonObject {
  AlignedStartTime?: ISOTimestamp;
  AlignedEndTime?: ISOTimestamp;
  PartitionKeys?: ResponsePartitionKey[];
  Keys?: DimensionKeyDescription[];
  NextToken?: NextToken;
}

export interface GetDimensionKeyDetailsRequest extends JsonObject {
  ServiceType: ServiceType;
  Identifier: IdentifierString;
  Group: RequestString;
  GroupIdentifier: RequestString;
  RequestedDimensions?: RequestString[];
}

export interface GetDimensionKeyDetailsResponse extends JsonObject {
  Dimensions?: DimensionKeyDetail[];
}

export interface GetResourceMetadataRequest extends JsonObject {
  ServiceType: ServiceType;
  Identifier: RequestString;
}

export interface GetResourceMetadataResponse extends JsonObject {
  Identifier?: string;
  Features?: FeatureMetadataMap;
}

export interface GetResourceMetricsRequest extends JsonObject {
  ServiceType: ServiceType;
  Identifier: RequestString;
  MetricQueries: MetricQuery[];
  StartTime: ISOTimestamp;
  EndTime: ISOTimestamp;
  PeriodInSeconds?: number;
  MaxResults?: MaxResults;
  NextToken?: NextToken;
  PeriodAlignment?: PeriodAlignment;
}

export interface GetResourceMetricsResponse extends JsonObject {
  AlignedStartTime?: ISOTimestamp;
  AlignedEndTime?: ISOTimestamp;
  Identifier?: string;
  MetricList?: MetricKeyDataPoints[];
  NextToken?: NextToken;
}

export interface ListAvailableResourceDimensionsRequest extends JsonObject {
  ServiceType: ServiceType;
  Identifier: RequestString;
  Metrics: RequestString[];
  MaxResults?: MaxResults;
  NextToken?: NextToken;
}

export interface ListAvailableResourceDimensionsResponse extends JsonObject {
  MetricDimensions?: MetricDimensionGroups[];
  NextToken?: NextToken;
}

export interface ListAvailableResourceMetricsRequest extends JsonObject {
  ServiceType: ServiceType;
  Identifier: RequestString;
  MetricTypes: RequestString[];
  NextToken?: NextToken;
  MaxResults?: MaxResults;
}

export interface ListAvailableResourceMetricsResponse extends JsonObject {
  Metrics?: ResponseResourceMetric[];
  NextToken?: NextToken;
}

/** Every operation of the OpenAPI document, in specification order. */
export const OPERATION_IDS = [
  "DescribeDimensionKeys",
  "GetDimensionKeyDetails",
  "GetResourceMetadata",
  "GetResourceMetrics",
  "ListAvailableResourceDimensions",
  "ListAvailableResourceMetrics",
] as const;

/** Identifier of one operation. */
export type OperationId = (typeof OPERATION_IDS)[number];

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: EndpointSpec[] = OPERATION_IDS.map((operationId) => ({
  method: "POST",
  path: `/#X-Amz-Target=${SERVICE_TARGET_PREFIX}.${operationId}`,
  operationId,
}));

/**
 * Resolves `path` against `baseUrl`, refusing protocol-relative, absolute or
 * backslash-smuggled paths that would escape the base origin (SSRF guard).
 */
export function resolveSameOrigin(baseUrl: string, path: string): string {
  const base = new URL(baseUrl);
  const relative = path.startsWith("/") ? path : `/${path}`;
  if (relative.startsWith("//") || relative.includes("\\")) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  const url = new URL(`${base.origin}${relative}`);
  if (url.origin !== base.origin || url.protocol !== base.protocol) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  return url.toString();
}

/**
 * Inserts query parameters before the `#fragment` of `path` so pagination
 * parameters stay on the wire without disturbing the operation selector.
 */
export function appendQuery(
  path: string,
  params: Record<string, string | number | undefined>
): string {
  const entries: Array<[string, string]> = [];
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === "") {
      continue;
    }
    entries.push([key, String(value)]);
  }
  if (entries.length === 0) {
    return path;
  }
  const qs = new URLSearchParams(entries).toString();
  const hashAt = path.indexOf("#");
  const head = hashAt < 0 ? path : path.slice(0, hashAt);
  const tail = hashAt < 0 ? "" : path.slice(hashAt);
  const sep = head.includes("?") ? "&" : "?";
  return `${head}${sep}${qs}${tail}`;
}

function parseBody(text: string): unknown {
  if (text.trim().length === 0) {
    return {};
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function errorCode(body: unknown): string | undefined {
  if (body !== null && typeof body === "object" && "__type" in body) {
    const raw = (body as Record<string, unknown>)["__type"];
    if (typeof raw === "string") {
      const at = raw.indexOf("#");
      return at < 0 ? raw : raw.slice(at + 1);
    }
  }
  return undefined;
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
 * Client for AWS Performance Insights.
 *
 * Transport concerns (origin locking, timeouts, abort signals, retry with
 * backoff) live in one place so each endpoint method stays a thin wrapper.
 */
export class PiClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: PiClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? `https://pi.${region}.amazonaws.com`).replace(/\/+$/, "");
    this.defaultHeaders = {
      "Content-Type": "application/x-amz-json-1.1",
      Accept: "application/json",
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

  /** Path of one operation, including its `X-Amz-Target` selector. */
  operationPath(operationId: OperationId): string {
    return `/#X-Amz-Target=${SERVICE_TARGET_PREFIX}.${operationId}`;
  }

  private async invoke<T>(
    operationId: OperationId,
    body: JsonObject | undefined,
    options?: RequestOptions,
    query?: Record<string, string | number | undefined>
  ): Promise<T> {
    const path = appendQuery(this.operationPath(operationId), query ?? {});
    const url = this.buildUrl(path);
    const payload = body === undefined ? undefined : JSON.stringify(body);
    const external = options?.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      if (external !== undefined) {
        if (external.aborted) {
          controller.abort();
        }
        external.addEventListener("abort", onAbort);
      }
      try {
        const headers = new Headers(this.defaultHeaders);
        headers.set("X-Amz-Target", `${SERVICE_TARGET_PREFIX}.${operationId}`);
        for (const [key, value] of Object.entries(options?.headers ?? {})) {
          headers.set(key, value);
        }
        const response = await this.fetchImpl(url, {
          method: "POST",
          headers,
          body: payload,
          signal: controller.signal,
        });
        const parsed = parseBody(await response.text());
        if (response.ok) {
          return parsed as T;
        }
        if (external?.aborted !== true && RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new PiApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed,
          errorCode(parsed)
        );
      } catch (error) {
        lastError = error;
        if (error instanceof PiApiError || external?.aborted === true) {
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

  /** Retrieves the top N dimension keys for a metric over a time period. */
  describeDimensionKeys(
    body: DescribeDimensionKeysRequest,
    options?: RequestOptions
  ): Promise<DescribeDimensionKeysResponse> {
    return this.invoke<DescribeDimensionKeysResponse>("DescribeDimensionKeys", body, options, {
      MaxResults: body.MaxResults,
      NextToken: body.NextToken,
    });
  }

  /** Retrieves the attributes of a specified dimension group. */
  getDimensionKeyDetails(
    body: GetDimensionKeyDetailsRequest,
    options?: RequestOptions
  ): Promise<GetDimensionKeyDetailsResponse> {
    return this.invoke<GetDimensionKeyDetailsResponse>("GetDimensionKeyDetails", body, options);
  }

  /** Retrieves the metadata for different features of a data source. */
  getResourceMetadata(
    body: GetResourceMetadataRequest,
    options?: RequestOptions
  ): Promise<GetResourceMetadataResponse> {
    return this.invoke<GetResourceMetadataResponse>("GetResourceMetadata", body, options);
  }

  /** Retrieves metrics for a set of data sources over a time period. */
  getResourceMetrics(
    body: GetResourceMetricsRequest,
    options?: RequestOptions
  ): Promise<GetResourceMetricsResponse> {
    return this.invoke<GetResourceMetricsResponse>("GetResourceMetrics", body, options, {
      MaxResults: body.MaxResults,
      NextToken: body.NextToken,
    });
  }

  /** Retrieves the dimensions queryable for each metric type on a data source. */
  listAvailableResourceDimensions(
    body: ListAvailableResourceDimensionsRequest,
    options?: RequestOptions
  ): Promise<ListAvailableResourceDimensionsResponse> {
    return this.invoke<ListAvailableResourceDimensionsResponse>(
      "ListAvailableResourceDimensions",
      body,
      options,
      { MaxResults: body.MaxResults, NextToken: body.NextToken }
    );
  }

  /** Retrieves the metrics of the specified types queryable for a data source. */
  listAvailableResourceMetrics(
    body: ListAvailableResourceMetricsRequest,
    options?: RequestOptions
  ): Promise<ListAvailableResourceMetricsResponse> {
    return this.invoke<ListAvailableResourceMetricsResponse>(
      "ListAvailableResourceMetrics",
      body,
      options,
      { MaxResults: body.MaxResults, NextToken: body.NextToken }
    );
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: PiClientConfig = {}): PiClient {
  return new PiClient(config);
}
