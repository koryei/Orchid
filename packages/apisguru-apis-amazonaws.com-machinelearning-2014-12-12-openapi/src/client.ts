/**
 * Zero-dependency TypeScript SDK for Amazon Machine Learning (2014-12-12).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Requests follow the AWS JSON 1.1 protocol: every operation
 * is a POST to the service root with an `X-Amz-Target` header naming the
 * operation and a JSON body.
 */
import { appendQuery } from "./query";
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

/** Configuration for {@link MachineLearningClient}. */
export interface MachineLearningClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class MachineLearningApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  readonly code: string | undefined;

  constructor(message: string, status: number, body: unknown, code?: string) {
    super(message);
    this.name = "MachineLearningApiError";
    this.status = status;
    this.body = body;
    this.code = code;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://machinelearning.${DEFAULT_REGION}.amazonaws.com`;
export const SERVICE_TARGET_PREFIX = "AmazonML_20141212";

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** Identifier of an Amazon ML entity (a-zA-Z0-9_.-, 1-64 chars). */
export type EntityId = string;
/** Human readable name or description of an Amazon ML resource. */
export type EntityName = string;
/** Lifecycle status shared by every Amazon ML entity. */
export type EntityStatus = "PENDING" | "INPROGRESS" | "FAILED" | "COMPLETED" | "DELETED";
/** Amazon S3 URL such as `s3://bucket/prefix`. */
export type S3Url = string;
/** Epoch timestamp serialised as a string. */
export type EpochTime = string;
/** 64-bit signed integer. */
export type LongType = number;
/** 32-bit signed integer. */
export type IntegerType = number;
/** Generic string type. */
export type StringType = string;
/** Description of the most recent details about an object. */
export type Message = string;
/** URI of a real-time prediction endpoint. */
export type VipURL = string;
/** Amazon Resource Name of an IAM role. */
export type RoleARN = string;
/** JSON encoded data rearrangement descriptor. */
export type DataRearrangement = string;
/** JSON encoded data schema. */
export type DataSchema = string;
/** Comparator value used by the describe filters. */
export type ComparatorValue = string;
/** Maximum number of results returned by a paginated call. */
export type PageLimit = number;
/** Opaque pagination token. */
export type NextToken = string;
/** Sort direction of a describe call. */
export type SortOrder = "asc" | "dsc";
/** Resource types that support tagging. */
export type TaggableResourceType = "BatchPrediction" | "DataSource" | "Evaluation" | "MLModel";
/** Category of supervised learning addressed by a model. */
export type MLModelType = "REGRESSION" | "BINARY" | "MULTICLASS";
/** Training algorithm used by a model. */
export type Algorithm = "sgd";
/** Status of a real-time endpoint. */
export type RealtimeEndpointStatus = "NONE" | "READY" | "UPDATING" | "FAILED";
/** Map of training parameter name to value. */
export type TrainingParameters = Record<string, StringType>;
/** Map of performance metric name to value. */
export type PerformanceMetricsProperties = Record<string, string>;
/** Map of observation variable name to value. */
export interface ObservationMap {
  [variableName: string]: string;
}
/** Raw classification score per label. */
export type ScoreValuePerLabelMap = Record<string, number>;

/** Filter variables available to DescribeBatchPredictions. */
export type BatchPredictionFilterVariable =
  | "CreatedAt"
  | "LastUpdatedAt"
  | "Status"
  | "Name"
  | "IAMUser"
  | "MLModelId"
  | "DataSourceId"
  | "DataURI";

/** Filter variables available to DescribeDataSources. */
export type DataSourceFilterVariable =
  | "CreatedAt"
  | "LastUpdatedAt"
  | "Status"
  | "Name"
  | "DataLocationS3"
  | "IAMUser";

/** Filter variables available to DescribeEvaluations. */
export type EvaluationFilterVariable =
  | "CreatedAt"
  | "LastUpdatedAt"
  | "Status"
  | "Name"
  | "IAMUser"
  | "MLModelId"
  | "DataSourceId"
  | "DataURI";

/** Filter variables available to DescribeMLModels. */
export type MLModelFilterVariable =
  | "CreatedAt"
  | "LastUpdatedAt"
  | "Status"
  | "Name"
  | "IAMUser"
  | "TrainingDataSourceId"
  | "RealtimeEndpointStatus"
  | "MLModelType"
  | "Algorithm"
  | "TrainingDataURI";

/** A custom key-value pair associated with an ML object. */
export interface Tag {
  Key?: string;
  Value?: string;
}

/** One or more tags applied to an ML object. */
export type TagList = Tag[];

/** Keys of the tags to delete. */
export type TagKeyList = string[];

/** Real-time endpoint information of a model. */
export interface RealtimeEndpointInfo {
  PeakRequestsPerSecond?: IntegerType;
  CreatedAt?: EpochTime;
  EndpointUrl?: VipURL;
  EndpointStatus?: RealtimeEndpointStatus;
}

/** Summary of a batch prediction resource. */
export interface BatchPrediction extends JsonObject {
  BatchPredictionId?: EntityId;
  MLModelId?: EntityId;
  BatchPredictionDataSourceId?: EntityId;
  InputDataLocationS3?: S3Url;
  CreatedByIamUser?: string;
  CreatedAt?: EpochTime;
  LastUpdatedAt?: EpochTime;
  Name?: EntityName;
  Status?: EntityStatus;
  OutputUri?: S3Url;
  Message?: Message;
  ComputeTime?: LongType;
  FinishedAt?: EpochTime;
  StartedAt?: EpochTime;
  TotalRecordCount?: LongType;
  InvalidRecordCount?: LongType;
}

/** Summary of a data source resource. */
export interface DataSource extends JsonObject {
  DataSourceId?: EntityId;
  DataLocationS3?: S3Url;
  DataRearrangement?: DataRearrangement;
  CreatedByIamUser?: string;
  CreatedAt?: EpochTime;
  LastUpdatedAt?: EpochTime;
  DataSizeInBytes?: LongType;
  NumberOfFiles?: LongType;
  Name?: EntityName;
  Status?: EntityStatus;
  Message?: Message;
  RedshiftMetadata?: RedshiftMetadata;
  RDSMetadata?: RDSMetadata;
  RoleARN?: RoleARN;
  ComputeStatistics?: boolean;
  ComputeTime?: LongType;
  FinishedAt?: EpochTime;
  StartedAt?: EpochTime;
}

/** Database details specific to Amazon Redshift data sources. */
export interface RedshiftMetadata extends JsonObject {
  RedshiftDatabase?: RedshiftDatabase;
  DatabaseUserName?: string;
  SelectSqlQuery?: string;
}

/** Database details specific to Amazon RDS data sources. */
export interface RDSMetadata extends JsonObject {
  Database?: RDSDatabase;
  DatabaseUserName?: string;
  SelectSqlQuery?: string;
  ResourceRole?: string;
  ServiceRole?: string;
  DataPipelineId?: string;
}

/** Database details required to connect to Amazon Redshift. */
export interface RedshiftDatabase extends JsonObject {
  DatabaseName: string;
  ClusterIdentifier: string;
}

/** Database details required to connect to Amazon RDS. */
export interface RDSDatabase extends JsonObject {
  InstanceIdentifier: string;
  DatabaseName: string;
}

/** Credentials used to connect to an Amazon Redshift cluster. */
export interface RedshiftDatabaseCredentials extends JsonObject {
  Username: string;
  Password: string;
}

/** Credentials used to connect to an Amazon RDS instance. */
export interface RDSDatabaseCredentials extends JsonObject {
  Username: string;
  Password: string;
}

/** Data specification of an Amazon RDS data source. */
export interface RDSDataSpec extends JsonObject {
  DatabaseInformation: RDSDatabase;
  SelectSqlQuery: string;
  DatabaseCredentials: RDSDatabaseCredentials;
  S3StagingLocation: S3Url;
  DataRearrangement?: DataRearrangement;
  DataSchema?: DataSchema;
  DataSchemaUri?: S3Url;
  ResourceRole: string;
  ServiceRole: string;
  SubnetId: string;
  SecurityGroupIds: string[];
}

/** Data specification of an Amazon Redshift data source. */
export interface RedshiftDataSpec extends JsonObject {
  DatabaseInformation: RedshiftDatabase;
  SelectSqlQuery: string;
  DatabaseCredentials: RedshiftDatabaseCredentials;
  S3StagingLocation: S3Url;
  DataRearrangement?: DataRearrangement;
  DataSchema?: DataSchema;
  DataSchemaUri?: S3Url;
}

/** Data specification of an Amazon S3 data source. */
export interface S3DataSpec extends JsonObject {
  DataLocationS3: S3Url;
  DataRearrangement?: DataRearrangement;
  DataSchema?: DataSchema;
  DataSchemaLocationS3?: S3Url;
}

/** Measurements of how well a model performed on known observations. */
export interface PerformanceMetrics extends JsonObject {
  Properties?: PerformanceMetricsProperties;
}

/** Summary of an evaluation resource. */
export interface Evaluation extends JsonObject {
  EvaluationId?: EntityId;
  MLModelId?: EntityId;
  EvaluationDataSourceId?: EntityId;
  InputDataLocationS3?: S3Url;
  CreatedByIamUser?: string;
  CreatedAt?: EpochTime;
  LastUpdatedAt?: EpochTime;
  Name?: EntityName;
  Status?: EntityStatus;
  PerformanceMetrics?: PerformanceMetrics;
  Message?: Message;
  ComputeTime?: LongType;
  FinishedAt?: EpochTime;
  StartedAt?: EpochTime;
}

/** Summary of a model resource. */
export interface MLModel extends JsonObject {
  MLModelId?: EntityId;
  TrainingDataSourceId?: EntityId;
  CreatedByIamUser?: string;
  CreatedAt?: EpochTime;
  LastUpdatedAt?: EpochTime;
  Name?: EntityName;
  Status?: EntityStatus;
  SizeInBytes?: LongType;
  EndpointInfo?: RealtimeEndpointInfo;
  TrainingParameters?: TrainingParameters;
  InputDataLocationS3?: S3Url;
  Algorithm?: Algorithm;
  MLModelType?: MLModelType;
  ScoreThreshold?: number;
  ScoreThresholdLastUpdatedAt?: EpochTime;
  Message?: Message;
  ComputeTime?: LongType;
  FinishedAt?: EpochTime;
  StartedAt?: EpochTime;
}

/** Output of a prediction request. */
export interface Prediction extends JsonObject {
  predictedLabel?: string;
  predictedValue?: number;
  predictedScores?: ScoreValuePerLabelMap;
  details?: Record<string, string>;
}

export interface AddTagsInput extends JsonObject {
  Tags: TagList;
  ResourceId: EntityId;
  ResourceType: TaggableResourceType;
}

export interface AddTagsOutput extends JsonObject {
  ResourceId?: EntityId;
  ResourceType?: TaggableResourceType;
}

export interface DeleteTagsInput extends JsonObject {
  TagKeys: TagKeyList;
  ResourceId: EntityId;
  ResourceType: TaggableResourceType;
}

export interface DeleteTagsOutput extends JsonObject {
  ResourceId?: EntityId;
  ResourceType?: TaggableResourceType;
}

export interface DescribeTagsInput extends JsonObject {
  ResourceId: EntityId;
  ResourceType: TaggableResourceType;
}

export interface DescribeTagsOutput extends JsonObject {
  ResourceId?: EntityId;
  ResourceType?: TaggableResourceType;
  Tags?: TagList;
}

export interface CreateBatchPredictionInput extends JsonObject {
  BatchPredictionId: EntityId;
  BatchPredictionName?: EntityName;
  MLModelId: EntityId;
  BatchPredictionDataSourceId: EntityId;
  OutputUri: S3Url;
}

export interface CreateBatchPredictionOutput extends JsonObject {
  BatchPredictionId?: EntityId;
}

export interface CreateDataSourceFromRDSInput extends JsonObject {
  DataSourceId: EntityId;
  DataSourceName?: EntityName;
  RDSData: RDSDataSpec;
  RoleARN: RoleARN;
  ComputeStatistics?: boolean;
}

export interface CreateDataSourceFromRDSOutput extends JsonObject {
  DataSourceId?: EntityId;
}

export interface CreateDataSourceFromRedshiftInput extends JsonObject {
  DataSourceId: EntityId;
  DataSourceName?: EntityName;
  DataSpec: RedshiftDataSpec;
  RoleARN: RoleARN;
  ComputeStatistics?: boolean;
}

export interface CreateDataSourceFromRedshiftOutput extends JsonObject {
  DataSourceId?: EntityId;
}

export interface CreateDataSourceFromS3Input extends JsonObject {
  DataSourceId: EntityId;
  DataSourceName?: EntityName;
  DataSpec: S3DataSpec;
  ComputeStatistics?: boolean;
}

export interface CreateDataSourceFromS3Output extends JsonObject {
  DataSourceId?: EntityId;
}

export interface CreateEvaluationInput extends JsonObject {
  EvaluationId: EntityId;
  EvaluationName?: EntityName;
  MLModelId: EntityId;
  EvaluationDataSourceId: EntityId;
}

export interface CreateEvaluationOutput extends JsonObject {
  EvaluationId?: EntityId;
}

export interface CreateMLModelInput extends JsonObject {
  MLModelId: EntityId;
  MLModelName?: EntityName;
  MLModelType: MLModelType;
  Parameters?: TrainingParameters;
  TrainingDataSourceId: EntityId;
  Recipe?: string;
  RecipeUri?: S3Url;
}

export interface CreateMLModelOutput extends JsonObject {
  MLModelId?: EntityId;
}

export interface CreateRealtimeEndpointInput extends JsonObject {
  MLModelId: EntityId;
}

export interface CreateRealtimeEndpointOutput extends JsonObject {
  MLModelId?: EntityId;
  RealtimeEndpointInfo?: RealtimeEndpointInfo;
}

export interface DeleteBatchPredictionInput extends JsonObject {
  BatchPredictionId: EntityId;
}

export interface DeleteBatchPredictionOutput extends JsonObject {
  BatchPredictionId?: EntityId;
}

export interface DeleteDataSourceInput extends JsonObject {
  DataSourceId: EntityId;
}

export interface DeleteDataSourceOutput extends JsonObject {
  DataSourceId?: EntityId;
}

export interface DeleteEvaluationInput extends JsonObject {
  EvaluationId: EntityId;
}

export interface DeleteEvaluationOutput extends JsonObject {
  EvaluationId?: EntityId;
}

export interface DeleteMLModelInput extends JsonObject {
  MLModelId: EntityId;
}

export interface DeleteMLModelOutput extends JsonObject {
  MLModelId?: EntityId;
}

export interface DeleteRealtimeEndpointInput extends JsonObject {
  MLModelId: EntityId;
}

export interface DeleteRealtimeEndpointOutput extends JsonObject {
  MLModelId?: EntityId;
  RealtimeEndpointInfo?: RealtimeEndpointInfo;
}

export interface DescribeBatchPredictionsInput extends JsonObject {
  FilterVariable?: BatchPredictionFilterVariable;
  EQ?: ComparatorValue;
  GT?: ComparatorValue;
  LT?: ComparatorValue;
  GE?: ComparatorValue;
  LE?: ComparatorValue;
  NE?: ComparatorValue;
  Prefix?: ComparatorValue;
  SortOrder?: SortOrder;
  NextToken?: NextToken;
  Limit?: PageLimit;
}

export interface DescribeBatchPredictionsOutput extends JsonObject {
  Results?: BatchPrediction[];
  NextToken?: NextToken;
}

export interface DescribeDataSourcesInput extends JsonObject {
  FilterVariable?: DataSourceFilterVariable;
  EQ?: ComparatorValue;
  GT?: ComparatorValue;
  LT?: ComparatorValue;
  GE?: ComparatorValue;
  LE?: ComparatorValue;
  NE?: ComparatorValue;
  Prefix?: ComparatorValue;
  SortOrder?: SortOrder;
  NextToken?: NextToken;
  Limit?: PageLimit;
}

export interface DescribeDataSourcesOutput extends JsonObject {
  Results?: DataSource[];
  NextToken?: NextToken;
}

export interface DescribeEvaluationsInput extends JsonObject {
  FilterVariable?: EvaluationFilterVariable;
  EQ?: ComparatorValue;
  GT?: ComparatorValue;
  LT?: ComparatorValue;
  GE?: ComparatorValue;
  LE?: ComparatorValue;
  NE?: ComparatorValue;
  Prefix?: ComparatorValue;
  SortOrder?: SortOrder;
  NextToken?: NextToken;
  Limit?: PageLimit;
}

export interface DescribeEvaluationsOutput extends JsonObject {
  Results?: Evaluation[];
  NextToken?: NextToken;
}

export interface DescribeMLModelsInput extends JsonObject {
  FilterVariable?: MLModelFilterVariable;
  EQ?: ComparatorValue;
  GT?: ComparatorValue;
  LT?: ComparatorValue;
  GE?: ComparatorValue;
  LE?: ComparatorValue;
  NE?: ComparatorValue;
  Prefix?: ComparatorValue;
  SortOrder?: SortOrder;
  NextToken?: NextToken;
  Limit?: PageLimit;
}

export interface DescribeMLModelsOutput extends JsonObject {
  Results?: MLModel[];
  NextToken?: NextToken;
}

export interface GetBatchPredictionInput extends JsonObject {
  BatchPredictionId: EntityId;
}

export interface GetBatchPredictionOutput extends JsonObject {
  BatchPredictionId?: EntityId;
  MLModelId?: EntityId;
  BatchPredictionDataSourceId?: EntityId;
  InputDataLocationS3?: S3Url;
  CreatedByIamUser?: string;
  CreatedAt?: EpochTime;
  LastUpdatedAt?: EpochTime;
  Name?: EntityName;
  Status?: EntityStatus;
  OutputUri?: S3Url;
  LogUri?: string;
  Message?: Message;
  ComputeTime?: LongType;
  FinishedAt?: EpochTime;
  StartedAt?: EpochTime;
  TotalRecordCount?: LongType;
  InvalidRecordCount?: LongType;
}

export interface GetDataSourceInput extends JsonObject {
  DataSourceId: EntityId;
  Verbose?: boolean;
}

export interface GetDataSourceOutput extends JsonObject {
  DataSourceId?: EntityId;
  DataLocationS3?: S3Url;
  DataRearrangement?: DataRearrangement;
  CreatedByIamUser?: string;
  CreatedAt?: EpochTime;
  LastUpdatedAt?: EpochTime;
  DataSizeInBytes?: LongType;
  NumberOfFiles?: LongType;
  Name?: EntityName;
  Status?: EntityStatus;
  LogUri?: string;
  Message?: Message;
  RedshiftMetadata?: RedshiftMetadata;
  RDSMetadata?: RDSMetadata;
  RoleARN?: RoleARN;
  ComputeStatistics?: boolean;
  ComputeTime?: LongType;
  FinishedAt?: EpochTime;
  StartedAt?: EpochTime;
  DataSourceSchema?: DataSchema;
}

export interface GetEvaluationInput extends JsonObject {
  EvaluationId: EntityId;
}

export interface GetEvaluationOutput extends JsonObject {
  EvaluationId?: EntityId;
  MLModelId?: EntityId;
  EvaluationDataSourceId?: EntityId;
  InputDataLocationS3?: S3Url;
  CreatedByIamUser?: string;
  CreatedAt?: EpochTime;
  LastUpdatedAt?: EpochTime;
  Name?: EntityName;
  Status?: EntityStatus;
  PerformanceMetrics?: PerformanceMetrics;
  LogUri?: string;
  Message?: Message;
  ComputeTime?: LongType;
  FinishedAt?: EpochTime;
  StartedAt?: EpochTime;
}

export interface GetMLModelInput extends JsonObject {
  MLModelId: EntityId;
  Verbose?: boolean;
}

export interface GetMLModelOutput extends JsonObject {
  MLModelId?: EntityId;
  TrainingDataSourceId?: EntityId;
  CreatedByIamUser?: string;
  CreatedAt?: EpochTime;
  LastUpdatedAt?: EpochTime;
  Name?: EntityName;
  Status?: EntityStatus;
  SizeInBytes?: LongType;
  EndpointInfo?: RealtimeEndpointInfo;
  TrainingParameters?: TrainingParameters;
  InputDataLocationS3?: S3Url;
  MLModelType?: MLModelType;
  ScoreThreshold?: number;
  ScoreThresholdLastUpdatedAt?: EpochTime;
  LogUri?: string;
  Message?: Message;
  ComputeTime?: LongType;
  FinishedAt?: EpochTime;
  StartedAt?: EpochTime;
  Recipe?: string;
  Schema?: DataSchema;
}

export interface PredictInput extends JsonObject {
  MLModelId: EntityId;
  Record: ObservationMap;
  PredictEndpoint: VipURL;
}

export interface PredictOutput extends JsonObject {
  Prediction?: Prediction;
}

export interface UpdateBatchPredictionInput extends JsonObject {
  BatchPredictionId: EntityId;
  BatchPredictionName: EntityName;
}

export interface UpdateBatchPredictionOutput extends JsonObject {
  BatchPredictionId?: EntityId;
}

export interface UpdateDataSourceInput extends JsonObject {
  DataSourceId: EntityId;
  DataSourceName: EntityName;
}

export interface UpdateDataSourceOutput extends JsonObject {
  DataSourceId?: EntityId;
}

export interface UpdateEvaluationInput extends JsonObject {
  EvaluationId: EntityId;
  EvaluationName: EntityName;
}

export interface UpdateEvaluationOutput extends JsonObject {
  EvaluationId?: EntityId;
}

export interface UpdateMLModelInput extends JsonObject {
  MLModelId: EntityId;
  MLModelName?: EntityName;
  ScoreThreshold?: number;
}

export interface UpdateMLModelOutput extends JsonObject {
  MLModelId?: EntityId;
}

/** Every operation of the OpenAPI document, in specification order. */
export const OPERATION_IDS = [
  "AddTags",
  "CreateBatchPrediction",
  "CreateDataSourceFromRDS",
  "CreateDataSourceFromRedshift",
  "CreateDataSourceFromS3",
  "CreateEvaluation",
  "CreateMLModel",
  "CreateRealtimeEndpoint",
  "DeleteBatchPrediction",
  "DeleteDataSource",
  "DeleteEvaluation",
  "DeleteMLModel",
  "DeleteRealtimeEndpoint",
  "DeleteTags",
  "DescribeBatchPredictions",
  "DescribeDataSources",
  "DescribeEvaluations",
  "DescribeMLModels",
  "DescribeTags",
  "GetBatchPrediction",
  "GetDataSource",
  "GetEvaluation",
  "GetMLModel",
  "Predict",
  "UpdateBatchPrediction",
  "UpdateDataSource",
  "UpdateEvaluation",
  "UpdateMLModel",
] as const;

/** Identifier of one operation. */
export type OperationId = (typeof OPERATION_IDS)[number];

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: EndpointSpec[] = OPERATION_IDS.map((operationId) => ({
  method: "POST",
  path: `/#X-Amz-Target=${SERVICE_TARGET_PREFIX}.${operationId}`,
  operationId,
}));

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
 * Client for Amazon Machine Learning.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff) live in one
 * place so each endpoint method stays a thin, typed wrapper.
 */
export class MachineLearningClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: MachineLearningClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (
      config.baseUrl ?? `https://machinelearning.${region}.amazonaws.com`
    ).replace(/\/+$/, "");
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
        if (
          external?.aborted !== true &&
          RETRYABLE_STATUS.has(response.status) &&
          attempt < this.maxRetries
        ) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new MachineLearningApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed,
          errorCode(parsed)
        );
      } catch (error) {
        lastError = error;
        if (error instanceof MachineLearningApiError || external?.aborted === true) {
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

  /** Adds one or more tags to an ML object. */
  addTags(body: AddTagsInput, options?: RequestOptions): Promise<AddTagsOutput> {
    return this.invoke<AddTagsOutput>("AddTags", body, options);
  }

  /** Creates a new batch prediction for a group of observations. */
  createBatchPrediction(
    body: CreateBatchPredictionInput,
    options?: RequestOptions
  ): Promise<CreateBatchPredictionOutput> {
    return this.invoke<CreateBatchPredictionOutput>("CreateBatchPrediction", body, options);
  }

  /** Creates a data source from an Amazon RDS database. */
  createDataSourceFromRDS(
    body: CreateDataSourceFromRDSInput,
    options?: RequestOptions
  ): Promise<CreateDataSourceFromRDSOutput> {
    return this.invoke<CreateDataSourceFromRDSOutput>("CreateDataSourceFromRDS", body, options);
  }

  /** Creates a data source from an Amazon Redshift cluster. */
  createDataSourceFromRedshift(
    body: CreateDataSourceFromRedshiftInput,
    options?: RequestOptions
  ): Promise<CreateDataSourceFromRedshiftOutput> {
    return this.invoke<CreateDataSourceFromRedshiftOutput>(
      "CreateDataSourceFromRedshift",
      body,
      options
    );
  }

  /** Creates a data source from objects stored in Amazon S3. */
  createDataSourceFromS3(
    body: CreateDataSourceFromS3Input,
    options?: RequestOptions
  ): Promise<CreateDataSourceFromS3Output> {
    return this.invoke<CreateDataSourceFromS3Output>("CreateDataSourceFromS3", body, options);
  }

  /** Creates a new evaluation of a model. */
  createEvaluation(
    body: CreateEvaluationInput,
    options?: RequestOptions
  ): Promise<CreateEvaluationOutput> {
    return this.invoke<CreateEvaluationOutput>("CreateEvaluation", body, options);
  }

  /** Creates a new model from a data source and a recipe. */
  createMLModel(body: CreateMLModelInput, options?: RequestOptions): Promise<CreateMLModelOutput> {
    return this.invoke<CreateMLModelOutput>("CreateMLModel", body, options);
  }

  /** Creates a real-time endpoint for a model. */
  createRealtimeEndpoint(
    body: CreateRealtimeEndpointInput,
    options?: RequestOptions
  ): Promise<CreateRealtimeEndpointOutput> {
    return this.invoke<CreateRealtimeEndpointOutput>("CreateRealtimeEndpoint", body, options);
  }

  /** Marks a batch prediction as deleted. */
  deleteBatchPrediction(
    body: DeleteBatchPredictionInput,
    options?: RequestOptions
  ): Promise<DeleteBatchPredictionOutput> {
    return this.invoke<DeleteBatchPredictionOutput>("DeleteBatchPrediction", body, options);
  }

  /** Marks a data source as deleted. */
  deleteDataSource(
    body: DeleteDataSourceInput,
    options?: RequestOptions
  ): Promise<DeleteDataSourceOutput> {
    return this.invoke<DeleteDataSourceOutput>("DeleteDataSource", body, options);
  }

  /** Marks an evaluation as deleted. */
  deleteEvaluation(
    body: DeleteEvaluationInput,
    options?: RequestOptions
  ): Promise<DeleteEvaluationOutput> {
    return this.invoke<DeleteEvaluationOutput>("DeleteEvaluation", body, options);
  }

  /** Marks a model as deleted. */
  deleteMLModel(body: DeleteMLModelInput, options?: RequestOptions): Promise<DeleteMLModelOutput> {
    return this.invoke<DeleteMLModelOutput>("DeleteMLModel", body, options);
  }

  /** Deletes the real-time endpoint of a model. */
  deleteRealtimeEndpoint(
    body: DeleteRealtimeEndpointInput,
    options?: RequestOptions
  ): Promise<DeleteRealtimeEndpointOutput> {
    return this.invoke<DeleteRealtimeEndpointOutput>("DeleteRealtimeEndpoint", body, options);
  }

  /** Deletes the specified tags from an ML object. */
  deleteTags(body: DeleteTagsInput, options?: RequestOptions): Promise<DeleteTagsOutput> {
    return this.invoke<DeleteTagsOutput>("DeleteTags", body, options);
  }

  /** Lists the batch predictions matching the search criteria. */
  describeBatchPredictions(
    body: DescribeBatchPredictionsInput = {},
    options?: RequestOptions
  ): Promise<DescribeBatchPredictionsOutput> {
    return this.invoke<DescribeBatchPredictionsOutput>(
      "DescribeBatchPredictions",
      body,
      options,
      { Limit: body.Limit, NextToken: body.NextToken }
    );
  }

  /** Lists the data sources matching the search criteria. */
  describeDataSources(
    body: DescribeDataSourcesInput = {},
    options?: RequestOptions
  ): Promise<DescribeDataSourcesOutput> {
    return this.invoke<DescribeDataSourcesOutput>("DescribeDataSources", body, options, {
      Limit: body.Limit,
      NextToken: body.NextToken,
    });
  }

  /** Lists the evaluations matching the search criteria. */
  describeEvaluations(
    body: DescribeEvaluationsInput = {},
    options?: RequestOptions
  ): Promise<DescribeEvaluationsOutput> {
    return this.invoke<DescribeEvaluationsOutput>("DescribeEvaluations", body, options, {
      Limit: body.Limit,
      NextToken: body.NextToken,
    });
  }

  /** Lists the models matching the search criteria. */
  describeMLModels(
    body: DescribeMLModelsInput = {},
    options?: RequestOptions
  ): Promise<DescribeMLModelsOutput> {
    return this.invoke<DescribeMLModelsOutput>("DescribeMLModels", body, options, {
      Limit: body.Limit,
      NextToken: body.NextToken,
    });
  }

  /** Describes the tags of an ML object. */
  describeTags(body: DescribeTagsInput, options?: RequestOptions): Promise<DescribeTagsOutput> {
    return this.invoke<DescribeTagsOutput>("DescribeTags", body, options);
  }

  /** Returns metadata and status for a batch prediction. */
  getBatchPrediction(
    body: GetBatchPredictionInput,
    options?: RequestOptions
  ): Promise<GetBatchPredictionOutput> {
    return this.invoke<GetBatchPredictionOutput>("GetBatchPrediction", body, options);
  }

  /** Returns metadata, data file information and status of a data source. */
  getDataSource(body: GetDataSourceInput, options?: RequestOptions): Promise<GetDataSourceOutput> {
    return this.invoke<GetDataSourceOutput>("GetDataSource", body, options);
  }

  /** Returns metadata and status of an evaluation. */
  getEvaluation(body: GetEvaluationInput, options?: RequestOptions): Promise<GetEvaluationOutput> {
    return this.invoke<GetEvaluationOutput>("GetEvaluation", body, options);
  }

  /** Returns metadata, data source information and status of a model. */
  getMLModel(body: GetMLModelInput, options?: RequestOptions): Promise<GetMLModelOutput> {
    return this.invoke<GetMLModelOutput>("GetMLModel", body, options);
  }

  /** Generates a prediction for an observation using a model. */
  predict(body: PredictInput, options?: RequestOptions): Promise<PredictOutput> {
    return this.invoke<PredictOutput>("Predict", body, options);
  }

  /** Updates the name of a batch prediction. */
  updateBatchPrediction(
    body: UpdateBatchPredictionInput,
    options?: RequestOptions
  ): Promise<UpdateBatchPredictionOutput> {
    return this.invoke<UpdateBatchPredictionOutput>("UpdateBatchPrediction", body, options);
  }

  /** Updates the name of a data source. */
  updateDataSource(
    body: UpdateDataSourceInput,
    options?: RequestOptions
  ): Promise<UpdateDataSourceOutput> {
    return this.invoke<UpdateDataSourceOutput>("UpdateDataSource", body, options);
  }

  /** Updates the name of an evaluation. */
  updateEvaluation(
    body: UpdateEvaluationInput,
    options?: RequestOptions
  ): Promise<UpdateEvaluationOutput> {
    return this.invoke<UpdateEvaluationOutput>("UpdateEvaluation", body, options);
  }

  /** Updates the name and score threshold of a model. */
  updateMLModel(body: UpdateMLModelInput, options?: RequestOptions): Promise<UpdateMLModelOutput> {
    return this.invoke<UpdateMLModelOutput>("UpdateMLModel", body, options);
  }
}

/** Creates a client with the given configuration. */
export function createClient(
  config: MachineLearningClientConfig = {}
): MachineLearningClient {
  return new MachineLearningClient(config);
}
