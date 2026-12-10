/**
 * Zero-dependency TypeScript SDK for Amazon Timestream Query (2018-11-01).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Every operation is a typed wrapper over one shared
 * transport that resolves the AWS JSON protocol target path, query parameters
 * and JSON body described by
 * `specs/valid/apisguru-apis-amazonaws.com-timestream-query-2018-11-01-openapi.json`.
 */
import { appendQuery, resolveSameOrigin, sanitizeHeaderValue, splitTargetTemplate, type QueryParams } from "./transport";

/** Loose JSON object shape used for request payloads. */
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

/** Configuration for {@link TimestreamQueryClient}. */
export interface TimestreamQueryClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class TimestreamQueryApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "TimestreamQueryApiError";
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://query.timestream.${DEFAULT_REGION}.amazonaws.com`;

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** Amazon Resource Name of a Timestream or IAM resource. */
export type AmazonResourceName = string;
/** Identifier of a running query. */
export type QueryId = string;
/** Timestream query text (up to 256 KiB). */
export type QueryString = string;
/** ISO-8601 timestamp. */
export type TimestampTime = string;
/** Opaque pagination token. */
export type PaginationToken = string;
/** Idempotency token between 32 and 128 characters. */
export type ClientToken = string;
/** Scalar type of a result column. */
export type ScalarType =
  | "VARCHAR"
  | "BOOLEAN"
  | "BIGINT"
  | "DOUBLE"
  | "TIMESTAMP"
  | "DATE"
  | "TIME"
  | "INTERVAL_DAY_TO_SECOND"
  | "INTERVAL_YEAR_TO_MONTH"
  | "UNKNOWN"
  | "INTEGER";
/** Measure value type used when mapping results into Timestream. */
export type MeasureValueType = "BIGINT" | "BOOLEAN" | "DOUBLE" | "VARCHAR" | "MULTI";
/** Scalar measure value type for multi-measure attribute mappings. */
export type ScalarMeasureValueType = "BIGINT" | "BOOLEAN" | "DOUBLE" | "VARCHAR" | "TIMESTAMP";
/** Dimension value type of a mapped dimension. */
export type DimensionValueType = "VARCHAR";
/** Encryption option for error reports written to S3. */
export type S3EncryptionOption = "SSE_S3" | "SSE_KMS";
/** Lifecycle state of a scheduled query. */
export type ScheduledQueryState = "ENABLED" | "DISABLED";
/** Outcome of a scheduled query run. */
export type ScheduledQueryRunStatus =
  | "AUTO_TRIGGER_SUCCESS"
  | "AUTO_TRIGGER_FAILURE"
  | "MANUAL_TRIGGER_SUCCESS"
  | "MANUAL_TRIGGER_FAILURE";

/** Data type of a column, possibly nested. */
export interface Type {
  ScalarType?: ScalarType;
  ArrayColumnInfo?: ColumnInfo;
  TimeSeriesMeasureValueColumnInfo?: ColumnInfo;
  RowColumnInfo?: ColumnInfo[];
}

/** Metadata for one result column. */
export interface ColumnInfo {
  Name?: string;
  Type: Type;
}

/** One data point of a query result. */
export interface Datum {
  ScalarValue?: string;
  TimeSeriesValue?: Array<{ Time: string; Value: Datum }>;
  ArrayValue?: Datum[];
  RowValue?: Row;
  NullValue?: boolean;
}

/** One row of a query result. */
export interface Row {
  Data: Datum[];
}

/** Status of a running query. */
export interface QueryStatus {
  ProgressPercentage?: number;
  CumulativeBytesScanned?: number;
  CumulativeBytesMetered?: number;
}

/** Timestream table that receives a scheduled query result. */
export interface TimestreamDestination {
  DatabaseName?: string;
  TableName?: string;
}

/** Destination of a scheduled query result. */
export interface TargetDestination {
  TimestreamDestination?: TimestreamDestination;
}

/** Runtime statistics of one scheduled query run. */
export interface ExecutionStats {
  ExecutionTimeInMillis?: number;
  DataWrites?: number;
  BytesMetered?: number;
  RecordsIngested?: number;
  QueryResultRows?: number;
}

/** S3 location of an error report. */
export interface S3ReportLocation {
  BucketName?: string;
  ObjectKey?: string;
}

/** Location of the error report of a scheduled query run. */
export interface ErrorReportLocation {
  S3ReportLocation?: S3ReportLocation;
}

/** Summary of one scheduled query run. */
export interface ScheduledQueryRunSummary {
  InvocationTime?: TimestampTime;
  TriggerTime?: TimestampTime;
  RunStatus?: ScheduledQueryRunStatus;
  ExecutionStats?: ExecutionStats;
  ErrorReportLocation?: ErrorReportLocation;
  FailureReason?: string;
}

/** Scheduled query entry returned by ListScheduledQueries. */
export interface ScheduledQuery {
  Arn: AmazonResourceName;
  Name: string;
  CreationTime?: TimestampTime;
  State: ScheduledQueryState;
  PreviousInvocationTime?: TimestampTime;
  NextInvocationTime?: TimestampTime;
  ErrorReportConfiguration?: ErrorReportConfiguration;
  TargetDestination?: TargetDestination;
  LastRunStatus?: ScheduledQueryRunStatus;
}

/** Schedule of a scheduled query. */
export interface ScheduleConfiguration {
  ScheduleExpression: string;
}

/** SNS notification configuration of a scheduled query. */
export interface NotificationConfiguration {
  SnsConfiguration: { TopicArn: AmazonResourceName };
}

/** S3 error-report configuration of a scheduled query. */
export interface ErrorReportConfiguration {
  S3Configuration: {
    BucketName: string;
    ObjectKeyPrefix?: string;
    EncryptionOption?: S3EncryptionOption;
  };
}

/** Attribute mapping for a MULTI measure. */
export interface MultiMeasureAttributeMapping {
  SourceColumn: string;
  TargetMultiMeasureAttributeName?: string;
  MeasureValueType: ScalarMeasureValueType;
}

/** Multi-measure mapping into the destination table. */
export interface MultiMeasureMappings {
  TargetMultiMeasureName?: string;
  MultiMeasureAttributeMappings: MultiMeasureAttributeMapping[];
}

/** Mixed measure mapping into the destination table. */
export interface MixedMeasureMapping {
  MeasureName?: string;
  SourceColumn?: string;
  TargetMeasureName?: string;
  MeasureValueType: MeasureValueType;
  MultiMeasureAttributeMappings?: MultiMeasureAttributeMapping[];
}

/** Mapping of a result column to a destination dimension. */
export interface DimensionMapping {
  Name: string;
  DimensionValueType: DimensionValueType;
}

/** Configuration writing query results into a Timestream table. */
export interface TimestreamConfiguration {
  DatabaseName: string;
  TableName: string;
  TimeColumn: string;
  DimensionMappings: DimensionMapping[];
  MultiMeasureMappings?: MultiMeasureMappings;
  MixedMeasureMappings?: MixedMeasureMapping[];
  MeasureNameColumn?: string;
}

/** Target configuration of a scheduled query. */
export interface TargetConfiguration {
  TimestreamConfiguration: TimestreamConfiguration;
}

/** Full description of a scheduled query. */
export interface ScheduledQueryDescription {
  Arn: AmazonResourceName;
  Name: string;
  QueryString: QueryString;
  CreationTime?: TimestampTime;
  State: ScheduledQueryState;
  PreviousInvocationTime?: TimestampTime;
  NextInvocationTime?: TimestampTime;
  ScheduleConfiguration: ScheduleConfiguration;
  NotificationConfiguration: NotificationConfiguration;
  TargetConfiguration?: TargetConfiguration;
  ScheduledQueryExecutionRoleArn?: AmazonResourceName;
  KmsKeyId?: string;
  ErrorReportConfiguration?: ErrorReportConfiguration;
  LastRunSummary?: ScheduledQueryRunSummary;
  RecentlyFailedRuns?: ScheduledQueryRunSummary[];
}

/** Named parameter mapping returned by PrepareQuery. */
export interface ParameterMapping {
  Name: string;
  Type: Type;
}

/** Column of a prepared statement. */
export interface SelectColumn {
  Name?: string;
  Type?: Type;
  DatabaseName?: string;
  TableName?: string;
  Aliased?: boolean;
}

/** One addressable Timestream endpoint and its cache TTL. */
export interface Endpoint {
  Address: string;
  CachePeriodInMinutes: number;
}

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "POST", path: "/#X-Amz-Target=Timestream_20181101.CancelQuery", operationId: "CancelQuery" },
  {
    method: "POST",
    path: "/#X-Amz-Target=Timestream_20181101.CreateScheduledQuery",
    operationId: "CreateScheduledQuery",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=Timestream_20181101.DeleteScheduledQuery",
    operationId: "DeleteScheduledQuery",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=Timestream_20181101.DescribeEndpoints",
    operationId: "DescribeEndpoints",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=Timestream_20181101.DescribeScheduledQuery",
    operationId: "DescribeScheduledQuery",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=Timestream_20181101.ExecuteScheduledQuery",
    operationId: "ExecuteScheduledQuery",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=Timestream_20181101.ListScheduledQueries",
    operationId: "ListScheduledQueries",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=Timestream_20181101.ListTagsForResource",
    operationId: "ListTagsForResource",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=Timestream_20181101.PrepareQuery",
    operationId: "PrepareQuery",
  },
  { method: "POST", path: "/#X-Amz-Target=Timestream_20181101.Query", operationId: "Query" },
  { method: "POST", path: "/#X-Amz-Target=Timestream_20181101.TagResource", operationId: "TagResource" },
  { method: "POST", path: "/#X-Amz-Target=Timestream_20181101.UntagResource", operationId: "UntagResource" },
  {
    method: "POST",
    path: "/#X-Amz-Target=Timestream_20181101.UpdateScheduledQuery",
    operationId: "UpdateScheduledQuery",
  },
];

export type SdkEndpoint = (typeof SDK_ENDPOINTS)[number];

interface CallOptions {
  query?: QueryParams;
  body?: JsonObject;
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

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
 * Client for Amazon Timestream Query.
 *
 * Transport concerns (origin locking, header sanitisation, timeouts, abort
 * signals, retry with backoff) live in one place so each endpoint method stays
 * a thin, typed wrapper.
 */
export class TimestreamQueryClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: TimestreamQueryClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? `https://query.timestream.${region}.amazonaws.com`).replace(
      /\/+$/,
      ""
    );
    this.defaultHeaders = {
      Accept: "application/json",
      "Content-Type": "application/x-amz-json-1.0",
      ...config.headers,
    };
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
    const target = splitTargetTemplate(template);
    const url = this.buildUrl(target.path, options.query);
    const payload = options.body === undefined ? undefined : JSON.stringify(options.body);
    const external = options.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.defaultHeaders)) {
          headers.set(key, sanitizeHeaderValue(key, value));
        }
        if (target.headerName !== null && target.headerValue !== null) {
          headers.set(target.headerName, target.headerValue);
        }
        for (const [key, value] of Object.entries(options.headers ?? {})) {
          headers.set(key, sanitizeHeaderValue(key, value));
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
        throw new TimestreamQueryApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed
        );
      } catch (error) {
        lastError = error;
        if (error instanceof TimestreamQueryApiError) {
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

  /** Cancels a query that has been issued. */
  cancelQuery(
    input: { QueryId: QueryId },
    options?: RequestOptions
  ): Promise<{ CancellationMessage?: string }> {
    return this.request("POST", "CancelQuery", "/#X-Amz-Target=Timestream_20181101.CancelQuery", {
      body: input,
      ...options,
    });
  }

  /** Creates a scheduled query that runs on your behalf at the configured schedule. */
  createScheduledQuery(
    input: {
      Name: string;
      QueryString: QueryString;
      ScheduleConfiguration: ScheduleConfiguration;
      NotificationConfiguration: NotificationConfiguration;
      ScheduledQueryExecutionRoleArn: AmazonResourceName;
      ErrorReportConfiguration: ErrorReportConfiguration;
      TargetConfiguration?: TargetConfiguration;
      ClientToken?: ClientToken;
      Tags?: Array<{ Key: string; Value: string }>;
      KmsKeyId?: string;
    },
    options?: RequestOptions
  ): Promise<{ Arn: AmazonResourceName }> {
    return this.request(
      "POST",
      "CreateScheduledQuery",
      "/#X-Amz-Target=Timestream_20181101.CreateScheduledQuery",
      { body: input, ...options }
    );
  }

  /** Deletes a scheduled query. This is irreversible. */
  deleteScheduledQuery(
    input: { ScheduledQueryArn: AmazonResourceName },
    options?: RequestOptions
  ): Promise<void> {
    return this.request(
      "POST",
      "DeleteScheduledQuery",
      "/#X-Amz-Target=Timestream_20181101.DeleteScheduledQuery",
      { body: input, ...options }
    );
  }

  /** Returns the available endpoints to call the Timestream API against. */
  describeEndpoints(
    input: JsonObject = {},
    options?: RequestOptions
  ): Promise<{ Endpoints: Endpoint[] }> {
    return this.request(
      "POST",
      "DescribeEndpoints",
      "/#X-Amz-Target=Timestream_20181101.DescribeEndpoints",
      { body: input, ...options }
    );
  }

  /** Provides detailed information about a scheduled query. */
  describeScheduledQuery(
    input: { ScheduledQueryArn: AmazonResourceName },
    options?: RequestOptions
  ): Promise<{ ScheduledQuery: ScheduledQueryDescription }> {
    return this.request(
      "POST",
      "DescribeScheduledQuery",
      "/#X-Amz-Target=Timestream_20181101.DescribeScheduledQuery",
      { body: input, ...options }
    );
  }

  /** Runs a scheduled query manually. */
  executeScheduledQuery(
    input: {
      ScheduledQueryArn: AmazonResourceName;
      InvocationTime: TimestampTime;
      ClientToken?: ClientToken;
    },
    options?: RequestOptions
  ): Promise<void> {
    return this.request(
      "POST",
      "ExecuteScheduledQuery",
      "/#X-Amz-Target=Timestream_20181101.ExecuteScheduledQuery",
      { body: input, ...options }
    );
  }

  /** Lists every scheduled query in the caller's account and region. */
  listScheduledQueries(
    input: { MaxResults?: number; NextToken?: string } = {},
    options?: RequestOptions
  ): Promise<{ ScheduledQueries: ScheduledQuery[]; NextToken?: string }> {
    const { MaxResults, NextToken, ...rest } = input;
    return this.request(
      "POST",
      "ListScheduledQueries",
      "/#X-Amz-Target=Timestream_20181101.ListScheduledQueries",
      {
        query: { MaxResults, NextToken },
        body: rest,
        ...options,
      }
    );
  }

  /** Lists all tags on a Timestream query resource. */
  listTagsForResource(
    input: { ResourceARN: AmazonResourceName; MaxResults?: number; NextToken?: string },
    options?: RequestOptions
  ): Promise<{ Tags: Array<{ Key: string; Value: string }>; NextToken?: string }> {
    const { MaxResults, NextToken, ...body } = input;
    return this.request(
      "POST",
      "ListTagsForResource",
      "/#X-Amz-Target=Timestream_20181101.ListTagsForResource",
      { query: { MaxResults, NextToken }, body, ...options }
    );
  }

  /** Validates a query string and returns the columns and parameters it uses. */
  prepareQuery(
    input: { QueryString: QueryString; ValidateOnly?: boolean },
    options?: RequestOptions
  ): Promise<{ QueryString: QueryString; Columns: SelectColumn[]; Parameters: ParameterMapping[] }> {
    return this.request("POST", "PrepareQuery", "/#X-Amz-Target=Timestream_20181101.PrepareQuery", {
      body: input,
      ...options,
    });
  }

  /** Runs a query against Timestream data synchronously. */
  query(
    input: {
      QueryString: QueryString;
      ClientToken?: ClientToken;
      NextToken?: PaginationToken;
      MaxRows?: number;
    },
    options?: RequestOptions
  ): Promise<{
    QueryId: QueryId;
    NextToken?: PaginationToken;
    Rows: Row[];
    ColumnInfo: ColumnInfo[];
    QueryStatus?: QueryStatus;
  }> {
    const { MaxRows, NextToken, ...body } = input;
    return this.request("POST", "Query", "/#X-Amz-Target=Timestream_20181101.Query", {
      query: { MaxRows, NextToken },
      body,
      ...options,
    });
  }

  /** Associates a set of tags with a Timestream resource. */
  tagResource(
    input: { ResourceARN: AmazonResourceName; Tags: Array<{ Key: string; Value: string }> },
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request("POST", "TagResource", "/#X-Amz-Target=Timestream_20181101.TagResource", {
      body: input,
      ...options,
    });
  }

  /** Removes the association of tags from a Timestream query resource. */
  untagResource(
    input: { ResourceARN: AmazonResourceName; TagKeys: string[] },
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request("POST", "UntagResource", "/#X-Amz-Target=Timestream_20181101.UntagResource", {
      body: input,
      ...options,
    });
  }

  /** Updates a scheduled query. */
  updateScheduledQuery(
    input: { ScheduledQueryArn: AmazonResourceName; State: ScheduledQueryState },
    options?: RequestOptions
  ): Promise<void> {
    return this.request(
      "POST",
      "UpdateScheduledQuery",
      "/#X-Amz-Target=Timestream_20181101.UpdateScheduledQuery",
      { body: input, ...options }
    );
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: TimestreamQueryClientConfig = {}): TimestreamQueryClient {
  return new TimestreamQueryClient(config);
}
