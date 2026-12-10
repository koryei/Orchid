/**
 * Zero-dependency TypeScript SDK for Amazon Timestream Write (2018-11-01).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Every operation is a JSON POST whose path selects the
 * operation, matching the OpenAPI document at
 * `specs/valid/apisguru-apis-amazonaws.com-timestream-write-2018-11-01-openapi.json`.
 */
import { appendQuery, resolveSameOrigin } from "./url";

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
  headers?: globalThis.Record<string, string>;
  signal?: AbortSignal;
}

/** Configuration for {@link TimestreamWriteClient}. */
export interface TimestreamWriteClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: globalThis.Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class TimestreamWriteApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "TimestreamWriteApiError";
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://ingest.timestream.${DEFAULT_REGION}.amazonaws.com`;
export const SERVICE_TARGET_PREFIX = "Timestream_20181101";

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** Short name of a Timestream database or table. */
export type ResourceName = string;
/** Amazon Resource Name of a Timestream resource. */
export type AmazonResourceName = string;
/** Opaque pagination token. */
export type NextToken = string;
/** Identifier of a batch load task. */
export type BatchLoadTaskId = string;
/** ISO-8601 timestamp. */
export type Date = string;
/** Granularity of a record timestamp. */
export type TimeUnit = "MILLISECONDS" | "SECONDS" | "MICROSECONDS" | "NANOSECONDS";
/** Data type of a measure value. */
export type MeasureValueType = "DOUBLE" | "BIGINT" | "VARCHAR" | "BOOLEAN" | "TIMESTAMP" | "MULTI";
/** Data type of a scalar measure value. */
export type ScalarMeasureValueType = "DOUBLE" | "BIGINT" | "BOOLEAN" | "VARCHAR" | "TIMESTAMP";
/** Lifecycle status of a table. */
export type TableStatus = "ACTIVE" | "DELETING" | "RESTORING";
/** Lifecycle status of a batch load task. */
export type BatchLoadStatus =
  | "CREATED"
  | "IN_PROGRESS"
  | "FAILED"
  | "SUCCEEDED"
  | "PROGRESS_STOPPED"
  | "PENDING_RESUME";
/** Type of a partition key. */
export type PartitionKeyType = "DIMENSION" | "MEASURE";
/** Enforcement level of a partition key. */
export type PartitionKeyEnforcementLevel = "REQUIRED" | "OPTIONAL";

/** A key/value tag attached to a Timestream resource. */
export interface Tag {
  Key: string;
  Value: string;
}

/** Retention durations for the memory and magnetic stores. */
export interface RetentionProperties {
  MemoryStoreRetentionPeriodInHours: number;
  MagneticStoreRetentionPeriodInDays: number;
}

/** S3 encryption option for rejected-record reports. */
export type S3EncryptionOption = "SSE_S3" | "SSE_KMS";

/** S3 location used for rejected-record reports. */
export interface S3Configuration {
  BucketName?: string;
  ObjectKeyPrefix?: string;
  EncryptionOption?: S3EncryptionOption;
  KmsKeyId?: string;
}

/** Location for records rejected asynchronously by magnetic store writes. */
export interface MagneticStoreRejectedDataLocation {
  S3Configuration?: S3Configuration;
}

/** Magnetic store write settings of a table. */
export interface MagneticStoreWriteProperties {
  EnableMagneticStoreWrites: boolean;
  MagneticStoreRejectedDataLocation?: MagneticStoreRejectedDataLocation;
}

/** An attribute used to partition table data. */
export interface PartitionKey {
  Type: PartitionKeyType;
  Name?: string;
  EnforcementInRecord?: PartitionKeyEnforcementLevel;
}

/** Expected data model of a table. */
export interface Schema {
  CompositePartitionKey?: PartitionKey[];
}

/** A Timestream database. */
export interface Database extends JsonObject {
  Arn?: string;
  DatabaseName?: ResourceName;
  TableCount?: number;
  KmsKeyId?: string;
  CreationTime?: Date;
  LastUpdatedTime?: Date;
}

/** A Timestream table. */
export interface Table extends JsonObject {
  Arn?: string;
  TableName?: ResourceName;
  DatabaseName?: ResourceName;
  TableStatus?: TableStatus;
  RetentionProperties?: RetentionProperties;
  CreationTime?: Date;
  LastUpdatedTime?: Date;
  MagneticStoreWriteProperties?: MagneticStoreWriteProperties;
  Schema?: Schema;
}

/** A dimension of a time-series point. */
export interface Dimension {
  Name: string;
  Value: string;
  DimensionValueType?: "VARCHAR";
}

/** A measure value of a multi-measure record. */
export interface MeasureValue {
  Name: string;
  Value: string;
  Type: MeasureValueType;
}

/** A single time-series data point. */
export interface TimestreamRecord extends JsonObject {
  Dimensions?: Dimension[];
  MeasureName?: string;
  MeasureValue?: string;
  MeasureValueType?: MeasureValueType;
  Time?: string;
  TimeUnit?: TimeUnit;
  Version?: number;
  MeasureValues?: MeasureValue[];
}

/** Counts of records ingested by a write request. */
export interface RecordsIngested {
  Total?: number;
  MemoryStore?: number;
  MagneticStore?: number;
}

/** An available endpoint and the TTL of its discovery cache. */
export interface Endpoint {
  Address: string;
  CachePeriodInMinutes: number;
}

/** Details about a batch load task. */
export interface BatchLoadTask extends JsonObject {
  TaskId?: BatchLoadTaskId;
  TaskStatus?: BatchLoadStatus;
  DatabaseName?: ResourceName;
  TableName?: ResourceName;
  CreationTime?: Date;
  LastUpdatedTime?: Date;
  ResumableUntil?: Date;
}

/** Progress report of a batch load task. */
export interface BatchLoadProgressReport extends JsonObject {
  RecordsProcessed?: number;
  RecordsIngested?: number;
  ParseFailures?: number;
  RecordIngestionFailures?: number;
  FileFailures?: number;
  BytesMetered?: number;
}

/** CSV parsing options for a batch load source. */
export interface CsvConfiguration {
  ColumnSeparator?: string;
  EscapeChar?: string;
  QuoteChar?: string;
  NullValue?: string;
  TrimWhiteSpace?: boolean;
}

/** S3 location of a batch load data source. */
export interface DataSourceS3Configuration {
  BucketName: string;
  ObjectKeyPrefix?: string;
}

/** Data source configuration of a batch load task. */
export interface DataSourceConfiguration {
  DataSourceS3Configuration: DataSourceS3Configuration;
  CsvConfiguration?: CsvConfiguration;
  DataFormat: "CSV";
}

/** S3 location for batch load reports. */
export interface ReportS3Configuration {
  BucketName: string;
  ObjectKeyPrefix?: string;
  EncryptionOption?: S3EncryptionOption;
  KmsKeyId?: string;
}

/** Report configuration of a batch load task. */
export interface ReportConfiguration {
  ReportS3Configuration?: ReportS3Configuration;
}

/** S3 location of a batch load data model. */
export interface DataModelS3Configuration {
  BucketName?: string;
  ObjectKey?: string;
}

/** Source to target mapping for a dimension. */
export interface DimensionMapping {
  SourceColumn?: string;
  DestinationColumn?: string;
}

/** Source to target mapping for one multi-measure attribute. */
export interface MultiMeasureAttributeMapping {
  SourceColumn: string;
  TargetMultiMeasureAttributeName?: string;
  MeasureValueType?: ScalarMeasureValueType;
}

/** Source to target mapping for a measure. */
export interface MixedMeasureMapping {
  MeasureName?: string;
  SourceColumn?: string;
  TargetMeasureName?: string;
  MeasureValueType: MeasureValueType;
  MultiMeasureAttributeMappings?: MultiMeasureAttributeMapping[];
}

/** Multi-measure mapping block of a data model. */
export interface MultiMeasureMappings {
  TargetMultiMeasureName?: string;
  MultiMeasureAttributeMappings: MultiMeasureAttributeMapping[];
}

/** Data model of a batch load task. */
export interface DataModel {
  TimeColumn?: string;
  TimeUnit?: TimeUnit;
  DimensionMappings: DimensionMapping[];
  MultiMeasureMappings?: MultiMeasureMappings;
  MixedMeasureMappings?: MixedMeasureMapping[];
  MeasureNameColumn?: string;
}

/** Data model configuration of a batch load task. */
export interface DataModelConfiguration {
  DataModel?: DataModel;
  DataModelS3Configuration?: DataModelS3Configuration;
}

/** Full description of a batch load task. */
export interface BatchLoadTaskDescription extends JsonObject {
  TaskId?: BatchLoadTaskId;
  ErrorMessage?: string;
  DataSourceConfiguration?: DataSourceConfiguration;
  ProgressReport?: BatchLoadProgressReport;
  ReportConfiguration?: ReportConfiguration;
  DataModelConfiguration?: DataModelConfiguration;
  TargetDatabaseName?: ResourceName;
  TargetTableName?: ResourceName;
  TaskStatus?: BatchLoadStatus;
  RecordVersion?: number;
  CreationTime?: Date;
  LastUpdatedTime?: Date;
  ResumableUntil?: Date;
}

export interface CreateBatchLoadTaskRequest extends JsonObject {
  ClientToken?: string;
  DataModelConfiguration?: DataModelConfiguration;
  DataSourceConfiguration: DataSourceConfiguration;
  ReportConfiguration: ReportConfiguration;
  TargetDatabaseName: ResourceName;
  TargetTableName: ResourceName;
  RecordVersion?: number;
}

export interface CreateBatchLoadTaskResponse extends JsonObject {
  TaskId: BatchLoadTaskId;
}

export interface CreateDatabaseRequest extends JsonObject {
  DatabaseName: ResourceName;
  KmsKeyId?: string;
  Tags?: Tag[];
}

export interface CreateDatabaseResponse extends JsonObject {
  Database?: Database;
}

export interface CreateTableRequest extends JsonObject {
  DatabaseName: ResourceName;
  TableName: ResourceName;
  RetentionProperties?: RetentionProperties;
  Tags?: Tag[];
  MagneticStoreWriteProperties?: MagneticStoreWriteProperties;
  Schema?: Schema;
}

export interface CreateTableResponse extends JsonObject {
  Table?: Table;
}

export interface DeleteDatabaseRequest extends JsonObject {
  DatabaseName: ResourceName;
}

export type DeleteDatabaseResponse = JsonObject;

export interface DeleteTableRequest extends JsonObject {
  DatabaseName: ResourceName;
  TableName: ResourceName;
}

export type DeleteTableResponse = JsonObject;

export interface DescribeBatchLoadTaskRequest extends JsonObject {
  TaskId: BatchLoadTaskId;
}

export interface DescribeBatchLoadTaskResponse extends JsonObject {
  BatchLoadTaskDescription: BatchLoadTaskDescription;
}

export interface DescribeDatabaseRequest extends JsonObject {
  DatabaseName: ResourceName;
}

export interface DescribeDatabaseResponse extends JsonObject {
  Database?: Database;
}

export interface DescribeEndpointsRequest extends JsonObject {
  [key: string]: unknown;
}

export interface DescribeEndpointsResponse extends JsonObject {
  Endpoints: Endpoint[];
}

export interface DescribeTableRequest extends JsonObject {
  DatabaseName: ResourceName;
  TableName: ResourceName;
}

export interface DescribeTableResponse extends JsonObject {
  Table?: Table;
}

export interface ListBatchLoadTasksRequest extends JsonObject {
  NextToken?: NextToken;
  MaxResults?: number;
  TaskStatus?: BatchLoadStatus;
}

export interface ListBatchLoadTasksResponse extends JsonObject {
  NextToken?: NextToken;
  BatchLoadTasks?: BatchLoadTask[];
}

export interface ListDatabasesRequest extends JsonObject {
  NextToken?: NextToken;
  MaxResults?: number;
}

export interface ListDatabasesResponse extends JsonObject {
  Databases?: Database[];
  NextToken?: NextToken;
}

export interface ListTablesRequest extends JsonObject {
  DatabaseName?: ResourceName;
  NextToken?: NextToken;
  MaxResults?: number;
}

export interface ListTablesResponse extends JsonObject {
  Tables?: Table[];
  NextToken?: NextToken;
}

export interface ListTagsForResourceRequest extends JsonObject {
  ResourceARN: AmazonResourceName;
}

export interface ListTagsForResourceResponse extends JsonObject {
  Tags?: Tag[];
}

export interface ResumeBatchLoadTaskRequest extends JsonObject {
  TaskId: BatchLoadTaskId;
}

export type ResumeBatchLoadTaskResponse = JsonObject;

export interface TagResourceRequest extends JsonObject {
  ResourceARN: AmazonResourceName;
  Tags: Tag[];
}

export type TagResourceResponse = JsonObject;

export interface UntagResourceRequest extends JsonObject {
  ResourceARN: AmazonResourceName;
  TagKeys: string[];
}

export type UntagResourceResponse = JsonObject;

export interface UpdateDatabaseRequest extends JsonObject {
  DatabaseName: ResourceName;
  KmsKeyId: string;
}

export interface UpdateDatabaseResponse extends JsonObject {
  Database?: Database;
}

export interface UpdateTableRequest extends JsonObject {
  DatabaseName: ResourceName;
  TableName: ResourceName;
  RetentionProperties?: RetentionProperties;
  MagneticStoreWriteProperties?: MagneticStoreWriteProperties;
  Schema?: Schema;
}

export interface UpdateTableResponse extends JsonObject {
  Table?: Table;
}

export interface WriteRecordsRequest extends JsonObject {
  DatabaseName: ResourceName;
  TableName: ResourceName;
  CommonAttributes?: TimestreamRecord;
  Records: TimestreamRecord[];
}

export interface WriteRecordsResponse extends JsonObject {
  RecordsIngested?: RecordsIngested;
}

const TARGET = SERVICE_TARGET_PREFIX;

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS = [
  {
    method: "POST",
    path: `/#X-Amz-Target=${TARGET}.CreateBatchLoadTask`,
    operationId: "CreateBatchLoadTask",
  },
  {
    method: "POST",
    path: `/#X-Amz-Target=${TARGET}.CreateDatabase`,
    operationId: "CreateDatabase",
  },
  { method: "POST", path: `/#X-Amz-Target=${TARGET}.CreateTable`, operationId: "CreateTable" },
  {
    method: "POST",
    path: `/#X-Amz-Target=${TARGET}.DeleteDatabase`,
    operationId: "DeleteDatabase",
  },
  { method: "POST", path: `/#X-Amz-Target=${TARGET}.DeleteTable`, operationId: "DeleteTable" },
  {
    method: "POST",
    path: `/#X-Amz-Target=${TARGET}.DescribeBatchLoadTask`,
    operationId: "DescribeBatchLoadTask",
  },
  {
    method: "POST",
    path: `/#X-Amz-Target=${TARGET}.DescribeDatabase`,
    operationId: "DescribeDatabase",
  },
  {
    method: "POST",
    path: `/#X-Amz-Target=${TARGET}.DescribeEndpoints`,
    operationId: "DescribeEndpoints",
  },
  {
    method: "POST",
    path: `/#X-Amz-Target=${TARGET}.DescribeTable`,
    operationId: "DescribeTable",
  },
  {
    method: "POST",
    path: `/#X-Amz-Target=${TARGET}.ListBatchLoadTasks`,
    operationId: "ListBatchLoadTasks",
  },
  {
    method: "POST",
    path: `/#X-Amz-Target=${TARGET}.ListDatabases`,
    operationId: "ListDatabases",
  },
  { method: "POST", path: `/#X-Amz-Target=${TARGET}.ListTables`, operationId: "ListTables" },
  {
    method: "POST",
    path: `/#X-Amz-Target=${TARGET}.ListTagsForResource`,
    operationId: "ListTagsForResource",
  },
  {
    method: "POST",
    path: `/#X-Amz-Target=${TARGET}.ResumeBatchLoadTask`,
    operationId: "ResumeBatchLoadTask",
  },
  { method: "POST", path: `/#X-Amz-Target=${TARGET}.TagResource`, operationId: "TagResource" },
  { method: "POST", path: `/#X-Amz-Target=${TARGET}.UntagResource`, operationId: "UntagResource" },
  {
    method: "POST",
    path: `/#X-Amz-Target=${TARGET}.UpdateDatabase`,
    operationId: "UpdateDatabase",
  },
  { method: "POST", path: `/#X-Amz-Target=${TARGET}.UpdateTable`, operationId: "UpdateTable" },
  { method: "POST", path: `/#X-Amz-Target=${TARGET}.WriteRecords`, operationId: "WriteRecords" },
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
 * Client for the Amazon Timestream Write API.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff) live in one
 * place so each endpoint method stays a thin, typed wrapper.
 */
export class TimestreamWriteClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: globalThis.Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: TimestreamWriteClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (
      config.baseUrl ?? `https://ingest.timestream.${region}.amazonaws.com`
    ).replace(/\/+$/, "");
    this.defaultHeaders = {
      "Content-Type": "application/json",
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

  private async request<T>(
    operationId: string,
    path: string,
    body: JsonObject,
    options?: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path);
    const payload = JSON.stringify(body);
    const external = options?.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers(this.defaultHeaders);
        headers.set("X-Amz-Target", `${TARGET}.${operationId}`);
        for (const [key, value] of Object.entries(options?.headers ?? {})) {
          headers.set(key, value);
        }
        const response = await this.fetchImpl(url, {
          method: "POST",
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
        throw new TimestreamWriteApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed
        );
      } catch (error) {
        lastError = error;
        if (error instanceof TimestreamWriteApiError) {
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
    throw lastError instanceof Error ? lastError : new Error(String(lastError));
  }

  /** Creates a new Timestream batch load task. */
  createBatchLoadTask(
    body: CreateBatchLoadTaskRequest,
    options?: RequestOptions
  ): Promise<CreateBatchLoadTaskResponse> {
    return this.request<CreateBatchLoadTaskResponse>(
      "CreateBatchLoadTask",
      `/#X-Amz-Target=${TARGET}.CreateBatchLoadTask`,
      body,
      options
    );
  }

  /** Creates a new Timestream database. */
  createDatabase(
    body: CreateDatabaseRequest,
    options?: RequestOptions
  ): Promise<CreateDatabaseResponse> {
    return this.request<CreateDatabaseResponse>(
      "CreateDatabase",
      `/#X-Amz-Target=${TARGET}.CreateDatabase`,
      body,
      options
    );
  }

  /** Adds a new table to an existing database. */
  createTable(body: CreateTableRequest, options?: RequestOptions): Promise<CreateTableResponse> {
    return this.request<CreateTableResponse>(
      "CreateTable",
      `/#X-Amz-Target=${TARGET}.CreateTable`,
      body,
      options
    );
  }

  /** Deletes a given Timestream database. */
  deleteDatabase(
    body: DeleteDatabaseRequest,
    options?: RequestOptions
  ): Promise<DeleteDatabaseResponse> {
    return this.request<DeleteDatabaseResponse>(
      "DeleteDatabase",
      `/#X-Amz-Target=${TARGET}.DeleteDatabase`,
      body,
      options
    );
  }

  /** Deletes a given Timestream table. */
  deleteTable(body: DeleteTableRequest, options?: RequestOptions): Promise<DeleteTableResponse> {
    return this.request<DeleteTableResponse>(
      "DeleteTable",
      `/#X-Amz-Target=${TARGET}.DeleteTable`,
      body,
      options
    );
  }

  /** Returns information about a batch load task. */
  describeBatchLoadTask(
    body: DescribeBatchLoadTaskRequest,
    options?: RequestOptions
  ): Promise<DescribeBatchLoadTaskResponse> {
    return this.request<DescribeBatchLoadTaskResponse>(
      "DescribeBatchLoadTask",
      `/#X-Amz-Target=${TARGET}.DescribeBatchLoadTask`,
      body,
      options
    );
  }

  /** Returns information about a database. */
  describeDatabase(
    body: DescribeDatabaseRequest,
    options?: RequestOptions
  ): Promise<DescribeDatabaseResponse> {
    return this.request<DescribeDatabaseResponse>(
      "DescribeDatabase",
      `/#X-Amz-Target=${TARGET}.DescribeDatabase`,
      body,
      options
    );
  }

  /** Returns a list of available endpoints to make calls against. */
  describeEndpoints(
    body: DescribeEndpointsRequest = {},
    options?: RequestOptions
  ): Promise<DescribeEndpointsResponse> {
    return this.request<DescribeEndpointsResponse>(
      "DescribeEndpoints",
      `/#X-Amz-Target=${TARGET}.DescribeEndpoints`,
      body,
      options
    );
  }

  /** Returns information about a table. */
  describeTable(
    body: DescribeTableRequest,
    options?: RequestOptions
  ): Promise<DescribeTableResponse> {
    return this.request<DescribeTableResponse>(
      "DescribeTable",
      `/#X-Amz-Target=${TARGET}.DescribeTable`,
      body,
      options
    );
  }

  /** Provides a list of batch load tasks. */
  listBatchLoadTasks(
    body: ListBatchLoadTasksRequest = {},
    options?: RequestOptions
  ): Promise<ListBatchLoadTasksResponse> {
    const path = appendQuery(`/#X-Amz-Target=${TARGET}.ListBatchLoadTasks`, {
      MaxResults: body.MaxResults,
      NextToken: body.NextToken,
    });
    return this.request<ListBatchLoadTasksResponse>("ListBatchLoadTasks", path, body, options);
  }

  /** Returns a list of Timestream databases. */
  listDatabases(
    body: ListDatabasesRequest = {},
    options?: RequestOptions
  ): Promise<ListDatabasesResponse> {
    const path = appendQuery(`/#X-Amz-Target=${TARGET}.ListDatabases`, {
      MaxResults: body.MaxResults,
      NextToken: body.NextToken,
    });
    return this.request<ListDatabasesResponse>("ListDatabases", path, body, options);
  }

  /** Provides a list of tables. */
  listTables(body: ListTablesRequest = {}, options?: RequestOptions): Promise<ListTablesResponse> {
    const path = appendQuery(`/#X-Amz-Target=${TARGET}.ListTables`, {
      MaxResults: body.MaxResults,
      NextToken: body.NextToken,
    });
    return this.request<ListTablesResponse>("ListTables", path, body, options);
  }

  /** Lists all tags on a Timestream resource. */
  listTagsForResource(
    body: ListTagsForResourceRequest,
    options?: RequestOptions
  ): Promise<ListTagsForResourceResponse> {
    return this.request<ListTagsForResourceResponse>(
      "ListTagsForResource",
      `/#X-Amz-Target=${TARGET}.ListTagsForResource`,
      body,
      options
    );
  }

  /** Resumes a stopped batch load task. */
  resumeBatchLoadTask(
    body: ResumeBatchLoadTaskRequest,
    options?: RequestOptions
  ): Promise<ResumeBatchLoadTaskResponse> {
    return this.request<ResumeBatchLoadTaskResponse>(
      "ResumeBatchLoadTask",
      `/#X-Amz-Target=${TARGET}.ResumeBatchLoadTask`,
      body,
      options
    );
  }

  /** Associates a set of tags with a Timestream resource. */
  tagResource(body: TagResourceRequest, options?: RequestOptions): Promise<TagResourceResponse> {
    return this.request<TagResourceResponse>(
      "TagResource",
      `/#X-Amz-Target=${TARGET}.TagResource`,
      body,
      options
    );
  }

  /** Removes the association of tags from a Timestream resource. */
  untagResource(
    body: UntagResourceRequest,
    options?: RequestOptions
  ): Promise<UntagResourceResponse> {
    return this.request<UntagResourceResponse>(
      "UntagResource",
      `/#X-Amz-Target=${TARGET}.UntagResource`,
      body,
      options
    );
  }

  /** Modifies the KMS key for an existing database. */
  updateDatabase(
    body: UpdateDatabaseRequest,
    options?: RequestOptions
  ): Promise<UpdateDatabaseResponse> {
    return this.request<UpdateDatabaseResponse>(
      "UpdateDatabase",
      `/#X-Amz-Target=${TARGET}.UpdateDatabase`,
      body,
      options
    );
  }

  /** Modifies the retention duration of a table's stores. */
  updateTable(body: UpdateTableRequest, options?: RequestOptions): Promise<UpdateTableResponse> {
    return this.request<UpdateTableResponse>(
      "UpdateTable",
      `/#X-Amz-Target=${TARGET}.UpdateTable`,
      body,
      options
    );
  }

  /** Writes time-series data into Timestream. */
  writeRecords(
    body: WriteRecordsRequest,
    options?: RequestOptions
  ): Promise<WriteRecordsResponse> {
    return this.request<WriteRecordsResponse>(
      "WriteRecords",
      `/#X-Amz-Target=${TARGET}.WriteRecords`,
      body,
      options
    );
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: TimestreamWriteClientConfig = {}): TimestreamWriteClient {
  return new TimestreamWriteClient(config);
}
