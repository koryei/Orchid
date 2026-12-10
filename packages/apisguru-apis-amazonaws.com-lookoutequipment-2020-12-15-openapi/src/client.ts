/**
 * Zero-dependency TypeScript SDK for Amazon Lookout for Equipment (2020-12-15).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Every operation is a JSON POST whose URL path selects the
 * operation, matching the OpenAPI document at
 * `specs/valid/apisguru-apis-amazonaws.com-lookoutequipment-2020-12-15-openapi.json`.
 */
import { appendQuery, resolveSameOrigin } from "./url";
import {
  SingleFlightToken,
  assertSafeBaseUrl,
  assertSafeHeader,
  assertSafePayload,
  redactSecrets,
  redactValue,
} from "./security";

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

/** Configuration for {@link LookoutEquipmentClient}. */
export interface LookoutEquipmentClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
  /**
   * Supplies a short-lived credential (for example an STS session token).
   * Concurrent requests share a single in-flight refresh so a token can never
   * be refreshed twice in parallel.
   */
  tokenProvider?: () => string | Promise<string>;
}

/** Error thrown for every non-2xx response. */
export class LookoutEquipmentApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(redactSecrets(message));
    this.name = "LookoutEquipmentApiError";
    this.status = status;
    this.body = redactValue(body);
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://lookoutequipment.${DEFAULT_REGION}.amazonaws.com`;
export const SERVICE_TARGET_PREFIX = "AWSLookoutEquipmentFrontendService";

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** ISO-8601 timestamp string. */
export type Timestamp = string;
/** Amazon Resource Name. */
export type Arn = string;
/** Opaque pagination token. */
export type NextToken = string;
/** Maximum page size, 1 to 500. */
export type MaxResults = number;
/** Sampling rate applied after pre-processing. */
export type TargetSamplingRate =
  | "PT1S"
  | "PT5S"
  | "PT10S"
  | "PT15S"
  | "PT30S"
  | "PT1M"
  | "PT5M"
  | "PT10M"
  | "PT15M"
  | "PT30M"
  | "PT1H";
/** Frequency at which data is uploaded and inference runs. */
export type DataUploadFrequency = "PT5M" | "PT10M" | "PT15M" | "PT30M" | "PT1H";
/** Status of a dataset. */
export type DatasetStatus = "CREATED" | "INGESTION_IN_PROGRESS" | "ACTIVE" | "IMPORT_IN_PROGRESS";
/** Status of a data ingestion job. */
export type IngestionJobStatus = "IN_PROGRESS" | "SUCCESS" | "FAILED" | "IMPORT_IN_PROGRESS";
/** Status of a model. */
export type ModelStatus = "IN_PROGRESS" | "SUCCESS" | "FAILED" | "IMPORT_IN_PROGRESS";
/** Status of a model version. */
export type ModelVersionStatus =
  | "IN_PROGRESS"
  | "SUCCESS"
  | "FAILED"
  | "IMPORT_IN_PROGRESS"
  | "CANCELED";
/** How a model version was produced. */
export type ModelVersionSourceType = "TRAINING" | "RETRAINING" | "IMPORT";
/** Status of an inference scheduler. */
export type InferenceSchedulerStatus = "PENDING" | "RUNNING" | "STOPPING" | "STOPPED";
/** Status of an inference execution. */
export type InferenceExecutionStatus = "IN_PROGRESS" | "SUCCESS" | "FAILED";
/** Latest inference verdict. */
export type LatestInferenceResult = "ANOMALOUS" | "NORMAL";
/** Rating attached to a label. */
export type LabelRating = "ANOMALY" | "NO_ANOMALY" | "NEUTRAL";
/** Statistical issue verdict. */
export type StatisticalIssueStatus = "POTENTIAL_ISSUE_DETECTED" | "NO_ISSUE_DETECTED";

/** Key/value tag attached to a resource. */
export interface Tag {
  Key: string;
  Value: string;
}

/** Location of one object in Amazon S3. */
export interface S3Object {
  Bucket: string;
  Key: string;
}

/** S3 input location for data ingestion. */
export interface IngestionS3InputConfiguration {
  Bucket: string;
  Prefix?: string;
  KeyPattern?: string;
}

/** Input configuration of a data ingestion job. */
export interface IngestionInputConfiguration {
  S3InputConfiguration: IngestionS3InputConfiguration;
}

/** S3 input location for inference. */
export interface InferenceS3InputConfiguration {
  Bucket: string;
  Prefix?: string;
}

/** Timestamp and delimiter settings of inference input files. */
export interface InferenceInputNameConfiguration {
  TimestampFormat?: string;
  ComponentTimestampDelimiter?: string;
}

/** Input configuration of an inference scheduler. */
export interface InferenceInputConfiguration {
  S3InputConfiguration?: InferenceS3InputConfiguration;
  InputTimeZoneOffset?: string;
  InferenceInputNameConfiguration?: InferenceInputNameConfiguration;
}

/** S3 output location for inference results. */
export interface InferenceS3OutputConfiguration {
  Bucket: string;
  Prefix?: string;
}

/** Output configuration of an inference scheduler. */
export interface InferenceOutputConfiguration {
  S3OutputConfiguration: InferenceS3OutputConfiguration;
  KmsKeyId?: string;
}

/** S3 location holding label data. */
export interface LabelsS3InputConfiguration {
  Bucket: string;
  Prefix?: string;
}

/** Configuration of the label data used to train a model. */
export interface LabelsInputConfiguration {
  S3InputConfiguration?: LabelsS3InputConfiguration;
  LabelGroupName?: string;
}

/** Pre-processing settings applied before training. */
export interface DataPreProcessingConfiguration {
  TargetSamplingRate?: TargetSamplingRate;
}

/** JSON description of the time series data. */
export interface DatasetSchema {
  InlineDataSchema?: string;
}

/** Count and percentage of a statistic. */
export interface CountPercent {
  Count: number;
  Percentage: number;
}

/** Summary of ingested files. */
export interface IngestedFilesSummary {
  TotalNumberOfFiles: number;
  IngestedNumberOfFiles: number;
  DiscardedFiles?: S3Object[];
}

/** Aggregated data quality statistics of an ingestion job. */
export interface DataQualitySummary {
  InsufficientSensorData: JsonObject;
  MissingSensorData: JsonObject;
  InvalidSensorData: JsonObject;
  UnsupportedTimestamps: JsonObject;
  DuplicateTimestamps: JsonObject;
}

/** Common fields of every operation result. */
export type OperationResult = JsonObject;

export interface CreateDatasetRequest extends JsonObject {
  DatasetName: string;
  ClientToken: string;
  DatasetSchema?: DatasetSchema;
  ServerSideKmsKeyId?: string;
  Tags?: Tag[];
}

export interface CreateDatasetResponse extends JsonObject {
  DatasetName?: string;
  DatasetArn?: Arn;
  Status?: DatasetStatus;
}

export interface CreateInferenceSchedulerRequest extends JsonObject {
  ModelName: string;
  InferenceSchedulerName: string;
  DataUploadFrequency: DataUploadFrequency;
  DataInputConfiguration: InferenceInputConfiguration;
  DataOutputConfiguration: InferenceOutputConfiguration;
  RoleArn: string;
  ClientToken: string;
  DataDelayOffsetInMinutes?: number;
  ServerSideKmsKeyId?: string;
  Tags?: Tag[];
}

export interface CreateInferenceSchedulerResponse extends JsonObject {
  InferenceSchedulerArn?: Arn;
  InferenceSchedulerName?: string;
  Status?: InferenceSchedulerStatus;
}

export interface CreateLabelRequest extends JsonObject {
  LabelGroupName: string;
  StartTime: Timestamp;
  EndTime: Timestamp;
  Rating: LabelRating;
  ClientToken: string;
  FaultCode?: string;
  Notes?: string;
  Equipment?: string;
}

export interface CreateLabelResponse extends JsonObject {
  LabelId?: string;
}

export interface CreateLabelGroupRequest extends JsonObject {
  LabelGroupName: string;
  ClientToken: string;
  FaultCodes?: string[];
  Tags?: Tag[];
}

export interface CreateLabelGroupResponse extends JsonObject {
  LabelGroupName?: string;
  LabelGroupArn?: Arn;
}

export interface CreateModelRequest extends JsonObject {
  ModelName: string;
  DatasetName: string;
  ClientToken: string;
  DatasetSchema?: DatasetSchema;
  LabelsInputConfiguration?: LabelsInputConfiguration;
  TrainingDataStartTime?: Timestamp;
  TrainingDataEndTime?: Timestamp;
  EvaluationDataStartTime?: Timestamp;
  EvaluationDataEndTime?: Timestamp;
  RoleArn?: string;
  DataPreProcessingConfiguration?: DataPreProcessingConfiguration;
  ServerSideKmsKeyId?: string;
  Tags?: Tag[];
  OffCondition?: string;
}

export interface CreateModelResponse extends JsonObject {
  ModelArn?: Arn;
  Status?: ModelStatus;
}

export interface DeleteDatasetRequest extends JsonObject {
  DatasetName: string;
}

export interface DeleteInferenceSchedulerRequest extends JsonObject {
  InferenceSchedulerName: string;
}

export interface DeleteLabelRequest extends JsonObject {
  LabelGroupName: string;
  LabelId: string;
}

export interface DeleteLabelGroupRequest extends JsonObject {
  LabelGroupName: string;
}

export interface DeleteModelRequest extends JsonObject {
  ModelName: string;
}

export interface DeleteResourcePolicyRequest extends JsonObject {
  ResourceArn: Arn;
}

export interface DescribeDataIngestionJobRequest extends JsonObject {
  JobId: string;
}

export interface DescribeDataIngestionJobResponse extends JsonObject {
  JobId?: string;
  DatasetArn?: Arn;
  IngestionInputConfiguration?: IngestionInputConfiguration;
  RoleArn?: string;
  CreatedAt?: Timestamp;
  Status?: IngestionJobStatus;
  FailedReason?: string;
  DataQualitySummary?: DataQualitySummary;
  IngestedFilesSummary?: IngestedFilesSummary;
  StatusDetail?: string;
  IngestedDataSize?: number;
  DataStartTime?: Timestamp;
  DataEndTime?: Timestamp;
  SourceDatasetArn?: Arn;
}

export interface DescribeDatasetRequest extends JsonObject {
  DatasetName: string;
}

export interface DescribeDatasetResponse extends JsonObject {
  DatasetName?: string;
  DatasetArn?: Arn;
  CreatedAt?: Timestamp;
  LastUpdatedAt?: Timestamp;
  Status?: DatasetStatus;
  Schema?: string;
  ServerSideKmsKeyId?: string;
  IngestionInputConfiguration?: IngestionInputConfiguration;
  DataQualitySummary?: DataQualitySummary;
  IngestedFilesSummary?: IngestedFilesSummary;
  RoleArn?: string;
  DataStartTime?: Timestamp;
  DataEndTime?: Timestamp;
  SourceDatasetArn?: Arn;
}

export interface DescribeInferenceSchedulerRequest extends JsonObject {
  InferenceSchedulerName: string;
}

export interface DescribeInferenceSchedulerResponse extends JsonObject {
  ModelArn?: Arn;
  ModelName?: string;
  InferenceSchedulerName?: string;
  InferenceSchedulerArn?: Arn;
  Status?: InferenceSchedulerStatus;
  DataDelayOffsetInMinutes?: number;
  DataUploadFrequency?: DataUploadFrequency;
  CreatedAt?: Timestamp;
  UpdatedAt?: Timestamp;
  DataInputConfiguration?: InferenceInputConfiguration;
  DataOutputConfiguration?: InferenceOutputConfiguration;
  RoleArn?: string;
  ServerSideKmsKeyId?: string;
  LatestInferenceResult?: LatestInferenceResult;
}

export interface DescribeLabelRequest extends JsonObject {
  LabelGroupName: string;
  LabelId: string;
}

export interface DescribeLabelResponse extends JsonObject {
  LabelGroupName?: string;
  LabelGroupArn?: Arn;
  LabelId?: string;
  StartTime?: Timestamp;
  EndTime?: Timestamp;
  Rating?: LabelRating;
  FaultCode?: string;
  Notes?: string;
  Equipment?: string;
  CreatedAt?: Timestamp;
}

export interface DescribeLabelGroupRequest extends JsonObject {
  LabelGroupName: string;
}

export interface DescribeLabelGroupResponse extends JsonObject {
  LabelGroupName?: string;
  LabelGroupArn?: Arn;
  FaultCodes?: string[];
  CreatedAt?: Timestamp;
  UpdatedAt?: Timestamp;
}

export interface DescribeModelRequest extends JsonObject {
  ModelName: string;
}

export interface DescribeModelResponse extends JsonObject {
  ModelName?: string;
  ModelArn?: Arn;
  DatasetName?: string;
  DatasetArn?: Arn;
  Schema?: string;
  LabelsInputConfiguration?: LabelsInputConfiguration;
  TrainingDataStartTime?: Timestamp;
  TrainingDataEndTime?: Timestamp;
  EvaluationDataStartTime?: Timestamp;
  EvaluationDataEndTime?: Timestamp;
  RoleArn?: string;
  DataPreProcessingConfiguration?: DataPreProcessingConfiguration;
  Status?: ModelStatus;
  TrainingExecutionStartTime?: Timestamp;
  TrainingExecutionEndTime?: Timestamp;
  FailedReason?: string;
  ModelMetrics?: string;
  LastUpdatedTime?: Timestamp;
  CreatedAt?: Timestamp;
  ServerSideKmsKeyId?: string;
  OffCondition?: string;
  SourceModelVersionArn?: Arn;
  ImportJobStartTime?: Timestamp;
  ImportJobEndTime?: Timestamp;
  ActiveModelVersion?: number;
  ActiveModelVersionArn?: Arn;
  ModelVersionActivatedAt?: Timestamp;
  PreviousActiveModelVersion?: number;
  PreviousActiveModelVersionArn?: Arn;
  PreviousModelVersionActivatedAt?: Timestamp;
}

export interface DescribeModelVersionRequest extends JsonObject {
  ModelName: string;
  ModelVersion: number;
}

export interface DescribeModelVersionResponse extends JsonObject {
  ModelName?: string;
  ModelArn?: Arn;
  ModelVersion?: number;
  ModelVersionArn?: Arn;
  Status?: ModelVersionStatus;
  SourceType?: ModelVersionSourceType;
  DatasetName?: string;
  DatasetArn?: Arn;
  Schema?: string;
  LabelsInputConfiguration?: LabelsInputConfiguration;
  TrainingDataStartTime?: Timestamp;
  TrainingDataEndTime?: Timestamp;
  EvaluationDataStartTime?: Timestamp;
  EvaluationDataEndTime?: Timestamp;
  RoleArn?: string;
  DataPreProcessingConfiguration?: DataPreProcessingConfiguration;
  TrainingExecutionStartTime?: Timestamp;
  TrainingExecutionEndTime?: Timestamp;
  FailedReason?: string;
  ModelMetrics?: string;
  LastUpdatedTime?: Timestamp;
  CreatedAt?: Timestamp;
  ServerSideKmsKeyId?: string;
  OffCondition?: string;
  SourceModelVersionArn?: Arn;
  ImportJobStartTime?: Timestamp;
  ImportJobEndTime?: Timestamp;
  ImportedDataSizeInBytes?: number;
}

export interface DescribeResourcePolicyRequest extends JsonObject {
  ResourceArn: Arn;
}

export interface DescribeResourcePolicyResponse extends JsonObject {
  PolicyRevisionId?: string;
  ResourcePolicy?: string;
  CreationTime?: Timestamp;
  LastModifiedTime?: Timestamp;
}

export interface ImportDatasetRequest extends JsonObject {
  SourceDatasetArn: Arn;
  ClientToken: string;
  DatasetName?: string;
  ServerSideKmsKeyId?: string;
  Tags?: Tag[];
}

export interface ImportDatasetResponse extends JsonObject {
  DatasetName?: string;
  DatasetArn?: Arn;
  Status?: DatasetStatus;
  JobId?: string;
}

export interface ImportModelVersionRequest extends JsonObject {
  SourceModelVersionArn: Arn;
  DatasetName: string;
  ClientToken: string;
  ModelName?: string;
  LabelsInputConfiguration?: LabelsInputConfiguration;
  RoleArn?: string;
  ServerSideKmsKeyId?: string;
  Tags?: Tag[];
}

export interface ImportModelVersionResponse extends JsonObject {
  ModelName?: string;
  ModelArn?: Arn;
  ModelVersionArn?: Arn;
  ModelVersion?: number;
  Status?: ModelVersionStatus;
}

/** Pagination fields shared by every list operation. */
export interface PaginationRequest {
  NextToken?: NextToken;
  MaxResults?: MaxResults;
}

export interface ListDataIngestionJobsRequest extends JsonObject, PaginationRequest {
  DatasetName?: string;
  Status?: IngestionJobStatus;
}

export interface ListDataIngestionJobsResponse extends JsonObject {
  NextToken?: NextToken;
  DataIngestionJobSummaries?: JsonObject[];
}

export interface ListDatasetsRequest extends JsonObject, PaginationRequest {
  DatasetNameBeginsWith?: string;
}

export interface ListDatasetsResponse extends JsonObject {
  NextToken?: NextToken;
  DatasetSummaries?: JsonObject[];
}

export interface ListInferenceEventsRequest extends JsonObject, PaginationRequest {
  InferenceSchedulerName: string;
  IntervalStartTime: Timestamp;
  IntervalEndTime: Timestamp;
}

export interface ListInferenceEventsResponse extends JsonObject {
  NextToken?: NextToken;
  InferenceEventSummaries?: JsonObject[];
}

export interface ListInferenceExecutionsRequest extends JsonObject, PaginationRequest {
  InferenceSchedulerName: string;
  DataStartTimeAfter?: Timestamp;
  DataEndTimeBefore?: Timestamp;
  Status?: InferenceExecutionStatus;
}

export interface ListInferenceExecutionsResponse extends JsonObject {
  NextToken?: NextToken;
  InferenceExecutionSummaries?: JsonObject[];
}

export interface ListInferenceSchedulersRequest extends JsonObject, PaginationRequest {
  InferenceSchedulerNameBeginsWith?: string;
  ModelName?: string;
  Status?: InferenceSchedulerStatus;
}

export interface ListInferenceSchedulersResponse extends JsonObject {
  NextToken?: NextToken;
  InferenceSchedulerSummaries?: JsonObject[];
}

export interface ListLabelGroupsRequest extends JsonObject, PaginationRequest {
  LabelGroupNameBeginsWith?: string;
}

export interface ListLabelGroupsResponse extends JsonObject {
  NextToken?: NextToken;
  LabelGroupSummaries?: JsonObject[];
}

export interface ListLabelsRequest extends JsonObject, PaginationRequest {
  LabelGroupName: string;
  IntervalStartTime?: Timestamp;
  IntervalEndTime?: Timestamp;
  FaultCode?: string;
  Equipment?: string;
}

export interface ListLabelsResponse extends JsonObject {
  NextToken?: NextToken;
  LabelSummaries?: JsonObject[];
}

export interface ListModelVersionsRequest extends JsonObject, PaginationRequest {
  ModelName: string;
  Status?: ModelVersionStatus;
  SourceType?: ModelVersionSourceType;
  CreatedAtEndTime?: Timestamp;
  CreatedAtStartTime?: Timestamp;
  MaxModelVersion?: number;
  MinModelVersion?: number;
}

export interface ListModelVersionsResponse extends JsonObject {
  NextToken?: NextToken;
  ModelVersionSummaries?: JsonObject[];
}

export interface ListModelsRequest extends JsonObject, PaginationRequest {
  Status?: ModelStatus;
  ModelNameBeginsWith?: string;
  DatasetNameBeginsWith?: string;
}

export interface ListModelsResponse extends JsonObject {
  NextToken?: NextToken;
  ModelSummaries?: JsonObject[];
}

export interface ListSensorStatisticsRequest extends JsonObject, PaginationRequest {
  DatasetName: string;
  IngestionJobId?: string;
}

export interface ListSensorStatisticsResponse extends JsonObject {
  SensorStatisticsSummaries?: JsonObject[];
  NextToken?: NextToken;
}

export interface ListTagsForResourceRequest extends JsonObject {
  ResourceArn: Arn;
}

export interface ListTagsForResourceResponse extends JsonObject {
  Tags?: Tag[];
}

export interface PutResourcePolicyRequest extends JsonObject {
  ResourceArn: Arn;
  ResourcePolicy: string;
  ClientToken: string;
  PolicyRevisionId?: string;
}

export interface PutResourcePolicyResponse extends JsonObject {
  ResourceArn?: Arn;
  PolicyRevisionId?: string;
}

export interface StartDataIngestionJobRequest extends JsonObject {
  DatasetName: string;
  IngestionInputConfiguration: IngestionInputConfiguration;
  RoleArn: string;
  ClientToken: string;
}

export interface StartDataIngestionJobResponse extends JsonObject {
  JobId?: string;
  Status?: IngestionJobStatus;
}

export interface StartInferenceSchedulerRequest extends JsonObject {
  InferenceSchedulerName: string;
}

export interface StartInferenceSchedulerResponse extends JsonObject {
  ModelArn?: Arn;
  ModelName?: string;
  InferenceSchedulerName?: string;
  InferenceSchedulerArn?: Arn;
  Status?: InferenceSchedulerStatus;
}

export interface StopInferenceSchedulerRequest extends JsonObject {
  InferenceSchedulerName: string;
}

export interface StopInferenceSchedulerResponse extends JsonObject {
  ModelArn?: Arn;
  ModelName?: string;
  InferenceSchedulerName?: string;
  InferenceSchedulerArn?: Arn;
  Status?: InferenceSchedulerStatus;
}

export interface TagResourceRequest extends JsonObject {
  ResourceArn: Arn;
  Tags: Tag[];
}

export interface TagResourceResponse extends JsonObject {
  [key: string]: unknown;
}

export interface UntagResourceRequest extends JsonObject {
  ResourceArn: Arn;
  TagKeys: string[];
}

export interface UntagResourceResponse extends JsonObject {
  [key: string]: unknown;
}

export interface UpdateActiveModelVersionRequest extends JsonObject {
  ModelName: string;
  ModelVersion: number;
}

export interface UpdateActiveModelVersionResponse extends JsonObject {
  ModelName?: string;
  ModelArn?: Arn;
  CurrentActiveVersion?: number;
  PreviousActiveVersion?: number;
  CurrentActiveVersionArn?: Arn;
  PreviousActiveVersionArn?: Arn;
}

export interface UpdateInferenceSchedulerRequest extends JsonObject {
  InferenceSchedulerName: string;
  DataDelayOffsetInMinutes?: number;
  DataUploadFrequency?: DataUploadFrequency;
  DataInputConfiguration?: InferenceInputConfiguration;
  DataOutputConfiguration?: InferenceOutputConfiguration;
  RoleArn?: string;
}

export interface UpdateLabelGroupRequest extends JsonObject {
  LabelGroupName: string;
  FaultCodes?: string[];
}

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS = [
  {
    method: "POST",
    path: "/#X-Amz-Target=AWSLookoutEquipmentFrontendService.CreateDataset",
    operationId: "CreateDataset",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=AWSLookoutEquipmentFrontendService.CreateInferenceScheduler",
    operationId: "CreateInferenceScheduler",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=AWSLookoutEquipmentFrontendService.CreateLabel",
    operationId: "CreateLabel",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=AWSLookoutEquipmentFrontendService.CreateLabelGroup",
    operationId: "CreateLabelGroup",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=AWSLookoutEquipmentFrontendService.CreateModel",
    operationId: "CreateModel",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=AWSLookoutEquipmentFrontendService.DeleteDataset",
    operationId: "DeleteDataset",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=AWSLookoutEquipmentFrontendService.DeleteInferenceScheduler",
    operationId: "DeleteInferenceScheduler",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=AWSLookoutEquipmentFrontendService.DeleteLabel",
    operationId: "DeleteLabel",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=AWSLookoutEquipmentFrontendService.DeleteLabelGroup",
    operationId: "DeleteLabelGroup",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=AWSLookoutEquipmentFrontendService.DeleteModel",
    operationId: "DeleteModel",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=AWSLookoutEquipmentFrontendService.DeleteResourcePolicy",
    operationId: "DeleteResourcePolicy",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=AWSLookoutEquipmentFrontendService.DescribeDataIngestionJob",
    operationId: "DescribeDataIngestionJob",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=AWSLookoutEquipmentFrontendService.DescribeDataset",
    operationId: "DescribeDataset",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=AWSLookoutEquipmentFrontendService.DescribeInferenceScheduler",
    operationId: "DescribeInferenceScheduler",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=AWSLookoutEquipmentFrontendService.DescribeLabel",
    operationId: "DescribeLabel",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=AWSLookoutEquipmentFrontendService.DescribeLabelGroup",
    operationId: "DescribeLabelGroup",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=AWSLookoutEquipmentFrontendService.DescribeModel",
    operationId: "DescribeModel",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=AWSLookoutEquipmentFrontendService.DescribeModelVersion",
    operationId: "DescribeModelVersion",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=AWSLookoutEquipmentFrontendService.DescribeResourcePolicy",
    operationId: "DescribeResourcePolicy",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=AWSLookoutEquipmentFrontendService.ImportDataset",
    operationId: "ImportDataset",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=AWSLookoutEquipmentFrontendService.ImportModelVersion",
    operationId: "ImportModelVersion",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=AWSLookoutEquipmentFrontendService.ListDataIngestionJobs",
    operationId: "ListDataIngestionJobs",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=AWSLookoutEquipmentFrontendService.ListDatasets",
    operationId: "ListDatasets",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=AWSLookoutEquipmentFrontendService.ListInferenceEvents",
    operationId: "ListInferenceEvents",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=AWSLookoutEquipmentFrontendService.ListInferenceExecutions",
    operationId: "ListInferenceExecutions",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=AWSLookoutEquipmentFrontendService.ListInferenceSchedulers",
    operationId: "ListInferenceSchedulers",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=AWSLookoutEquipmentFrontendService.ListLabelGroups",
    operationId: "ListLabelGroups",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=AWSLookoutEquipmentFrontendService.ListLabels",
    operationId: "ListLabels",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=AWSLookoutEquipmentFrontendService.ListModelVersions",
    operationId: "ListModelVersions",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=AWSLookoutEquipmentFrontendService.ListModels",
    operationId: "ListModels",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=AWSLookoutEquipmentFrontendService.ListSensorStatistics",
    operationId: "ListSensorStatistics",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=AWSLookoutEquipmentFrontendService.ListTagsForResource",
    operationId: "ListTagsForResource",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=AWSLookoutEquipmentFrontendService.PutResourcePolicy",
    operationId: "PutResourcePolicy",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=AWSLookoutEquipmentFrontendService.StartDataIngestionJob",
    operationId: "StartDataIngestionJob",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=AWSLookoutEquipmentFrontendService.StartInferenceScheduler",
    operationId: "StartInferenceScheduler",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=AWSLookoutEquipmentFrontendService.StopInferenceScheduler",
    operationId: "StopInferenceScheduler",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=AWSLookoutEquipmentFrontendService.TagResource",
    operationId: "TagResource",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=AWSLookoutEquipmentFrontendService.UntagResource",
    operationId: "UntagResource",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=AWSLookoutEquipmentFrontendService.UpdateActiveModelVersion",
    operationId: "UpdateActiveModelVersion",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=AWSLookoutEquipmentFrontendService.UpdateInferenceScheduler",
    operationId: "UpdateInferenceScheduler",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=AWSLookoutEquipmentFrontendService.UpdateLabelGroup",
    operationId: "UpdateLabelGroup",
  },
] as const;

export type SdkEndpoint = (typeof SDK_ENDPOINTS)[number];

/** Path of one operation, e.g. `/#X-Amz-Target=...DescribeDataset`. */
export function operationPath(operationId: string): string {
  return `/#X-Amz-Target=${SERVICE_TARGET_PREFIX}.${operationId}`;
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
 * Client for the Amazon Lookout for Equipment API.
 *
 * Transport concerns (origin locking, header validation, timeouts, abort
 * signals, retry with backoff) live in one place so each endpoint method stays
 * a thin, typed wrapper.
 */
export class LookoutEquipmentClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: ReadonlyArray<readonly [string, string]>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;
  private readonly token: SingleFlightToken | null;

  constructor(config: LookoutEquipmentClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    const rawBase = (config.baseUrl ?? `https://lookoutequipment.${region}.amazonaws.com`).replace(
      /\/+$/,
      ""
    );
    this.baseUrl = assertSafeBaseUrl(rawBase).origin;
    const headers: Array<readonly [string, string]> = [
      ["Content-Type", "application/json"],
      ["Accept", "application/json"],
    ];
    for (const [name, value] of Object.entries(config.headers ?? {})) {
      assertSafeHeader(name, value);
      headers.push([name, value]);
    }
    this.defaultHeaders = headers;
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
    this.token =
      config.tokenProvider === undefined ? null : new SingleFlightToken(config.tokenProvider);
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
    assertSafePayload(body);
    const url = this.buildUrl(path);
    const payload = JSON.stringify(body);
    const external = options?.signal ?? this.signal;
    const extraHeaders = Object.entries(options?.headers ?? {});
    for (const [name, value] of extraHeaders) {
      assertSafeHeader(name, value);
    }

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers();
        for (const [name, value] of this.defaultHeaders) {
          headers.set(name, value);
        }
        headers.set("X-Amz-Target", `${SERVICE_TARGET_PREFIX}.${operationId}`);
        if (this.token !== null) {
          headers.set("X-Amz-Security-Token", await this.token.get());
        }
        for (const [name, value] of extraHeaders) {
          headers.set(name, value);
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
        throw new LookoutEquipmentApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed
        );
      } catch (error) {
        if (error instanceof LookoutEquipmentApiError) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, null));
          continue;
        }
        if (error instanceof Error) {
          throw new Error(redactSecrets(`${operationId} request failed: ${error.message}`));
        }
        throw new Error(`${operationId} request failed`);
      } finally {
        clearTimeout(timer);
        external?.removeEventListener("abort", onAbort);
      }
    }
    throw new LookoutEquipmentApiError(`Request failed for ${operationId}`, 0, undefined);
  }

  /** Creates a container for a collection of data being ingested for analysis. */
  createDataset(
    body: CreateDatasetRequest,
    options?: RequestOptions
  ): Promise<CreateDatasetResponse> {
    return this.request<CreateDatasetResponse>("CreateDataset", operationPath("CreateDataset"), body, options);
  }

  /** Creates a scheduled inference plan that analyzes new measurement data. */
  createInferenceScheduler(
    body: CreateInferenceSchedulerRequest,
    options?: RequestOptions
  ): Promise<CreateInferenceSchedulerResponse> {
    return this.request<CreateInferenceSchedulerResponse>(
      "CreateInferenceScheduler",
      operationPath("CreateInferenceScheduler"),
      body,
      options
    );
  }

  /** Creates a label for an event. */
  createLabel(body: CreateLabelRequest, options?: RequestOptions): Promise<CreateLabelResponse> {
    return this.request<CreateLabelResponse>("CreateLabel", operationPath("CreateLabel"), body, options);
  }

  /** Creates a group of labels. */
  createLabelGroup(
    body: CreateLabelGroupRequest,
    options?: RequestOptions
  ): Promise<CreateLabelGroupResponse> {
    return this.request<CreateLabelGroupResponse>(
      "CreateLabelGroup",
      operationPath("CreateLabelGroup"),
      body,
      options
    );
  }

  /** Creates an ML model for data inference. */
  createModel(body: CreateModelRequest, options?: RequestOptions): Promise<CreateModelResponse> {
    return this.request<CreateModelResponse>("CreateModel", operationPath("CreateModel"), body, options);
  }

  /** Deletes a dataset and its associated artifacts. */
  deleteDataset(
    body: DeleteDatasetRequest,
    options?: RequestOptions
  ): Promise<OperationResult> {
    return this.request<OperationResult>("DeleteDataset", operationPath("DeleteDataset"), body, options);
  }

  /** Deletes an inference scheduler that has been set up. */
  deleteInferenceScheduler(
    body: DeleteInferenceSchedulerRequest,
    options?: RequestOptions
  ): Promise<OperationResult> {
    return this.request<OperationResult>(
      "DeleteInferenceScheduler",
      operationPath("DeleteInferenceScheduler"),
      body,
      options
    );
  }

  /** Deletes a label. */
  deleteLabel(body: DeleteLabelRequest, options?: RequestOptions): Promise<OperationResult> {
    return this.request<OperationResult>("DeleteLabel", operationPath("DeleteLabel"), body, options);
  }

  /** Deletes a group of labels. */
  deleteLabelGroup(
    body: DeleteLabelGroupRequest,
    options?: RequestOptions
  ): Promise<OperationResult> {
    return this.request<OperationResult>(
      "DeleteLabelGroup",
      operationPath("DeleteLabelGroup"),
      body,
      options
    );
  }

  /** Deletes an ML model currently available for the service. */
  deleteModel(body: DeleteModelRequest, options?: RequestOptions): Promise<OperationResult> {
    return this.request<OperationResult>("DeleteModel", operationPath("DeleteModel"), body, options);
  }

  /** Deletes the resource policy attached to the resource. */
  deleteResourcePolicy(
    body: DeleteResourcePolicyRequest,
    options?: RequestOptions
  ): Promise<OperationResult> {
    return this.request<OperationResult>(
      "DeleteResourcePolicy",
      operationPath("DeleteResourcePolicy"),
      body,
      options
    );
  }

  /** Provides information on a specific data ingestion job. */
  describeDataIngestionJob(
    body: DescribeDataIngestionJobRequest,
    options?: RequestOptions
  ): Promise<DescribeDataIngestionJobResponse> {
    return this.request<DescribeDataIngestionJobResponse>(
      "DescribeDataIngestionJob",
      operationPath("DescribeDataIngestionJob"),
      body,
      options
    );
  }

  /** Provides a JSON description of the data in each time series dataset. */
  describeDataset(
    body: DescribeDatasetRequest,
    options?: RequestOptions
  ): Promise<DescribeDatasetResponse> {
    return this.request<DescribeDatasetResponse>(
      "DescribeDataset",
      operationPath("DescribeDataset"),
      body,
      options
    );
  }

  /** Specifies information about the inference scheduler being used. */
  describeInferenceScheduler(
    body: DescribeInferenceSchedulerRequest,
    options?: RequestOptions
  ): Promise<DescribeInferenceSchedulerResponse> {
    return this.request<DescribeInferenceSchedulerResponse>(
      "DescribeInferenceScheduler",
      operationPath("DescribeInferenceScheduler"),
      body,
      options
    );
  }

  /** Returns the name of the label. */
  describeLabel(
    body: DescribeLabelRequest,
    options?: RequestOptions
  ): Promise<DescribeLabelResponse> {
    return this.request<DescribeLabelResponse>(
      "DescribeLabel",
      operationPath("DescribeLabel"),
      body,
      options
    );
  }

  /** Returns information about the label group. */
  describeLabelGroup(
    body: DescribeLabelGroupRequest,
    options?: RequestOptions
  ): Promise<DescribeLabelGroupResponse> {
    return this.request<DescribeLabelGroupResponse>(
      "DescribeLabelGroup",
      operationPath("DescribeLabelGroup"),
      body,
      options
    );
  }

  /** Provides overall information about a specific ML model. */
  describeModel(
    body: DescribeModelRequest,
    options?: RequestOptions
  ): Promise<DescribeModelResponse> {
    return this.request<DescribeModelResponse>(
      "DescribeModel",
      operationPath("DescribeModel"),
      body,
      options
    );
  }

  /** Retrieves information about a specific machine learning model version. */
  describeModelVersion(
    body: DescribeModelVersionRequest,
    options?: RequestOptions
  ): Promise<DescribeModelVersionResponse> {
    return this.request<DescribeModelVersionResponse>(
      "DescribeModelVersion",
      operationPath("DescribeModelVersion"),
      body,
      options
    );
  }

  /** Provides the details of a resource policy attached to a resource. */
  describeResourcePolicy(
    body: DescribeResourcePolicyRequest,
    options?: RequestOptions
  ): Promise<DescribeResourcePolicyResponse> {
    return this.request<DescribeResourcePolicyResponse>(
      "DescribeResourcePolicy",
      operationPath("DescribeResourcePolicy"),
      body,
      options
    );
  }

  /** Imports a dataset. */
  importDataset(
    body: ImportDatasetRequest,
    options?: RequestOptions
  ): Promise<ImportDatasetResponse> {
    return this.request<ImportDatasetResponse>(
      "ImportDataset",
      operationPath("ImportDataset"),
      body,
      options
    );
  }

  /** Imports a model that has been trained successfully. */
  importModelVersion(
    body: ImportModelVersionRequest,
    options?: RequestOptions
  ): Promise<ImportModelVersionResponse> {
    return this.request<ImportModelVersionResponse>(
      "ImportModelVersion",
      operationPath("ImportModelVersion"),
      body,
      options
    );
  }

  /** Provides a list of all data ingestion jobs. */
  listDataIngestionJobs(
    body: ListDataIngestionJobsRequest = {},
    options?: RequestOptions
  ): Promise<ListDataIngestionJobsResponse> {
    const path = appendQuery(operationPath("ListDataIngestionJobs"), {
      MaxResults: body.MaxResults,
      NextToken: body.NextToken,
    });
    return this.request<ListDataIngestionJobsResponse>(
      "ListDataIngestionJobs",
      path,
      body,
      options
    );
  }

  /** Lists all datasets currently available in your account. */
  listDatasets(
    body: ListDatasetsRequest = {},
    options?: RequestOptions
  ): Promise<ListDatasetsResponse> {
    const path = appendQuery(operationPath("ListDatasets"), {
      MaxResults: body.MaxResults,
      NextToken: body.NextToken,
    });
    return this.request<ListDatasetsResponse>("ListDatasets", path, body, options);
  }

  /** Lists all inference events found for the specified inference scheduler. */
  listInferenceEvents(
    body: ListInferenceEventsRequest,
    options?: RequestOptions
  ): Promise<ListInferenceEventsResponse> {
    const path = appendQuery(operationPath("ListInferenceEvents"), {
      MaxResults: body.MaxResults,
      NextToken: body.NextToken,
    });
    return this.request<ListInferenceEventsResponse>("ListInferenceEvents", path, body, options);
  }

  /** Lists all inference executions performed by the specified scheduler. */
  listInferenceExecutions(
    body: ListInferenceExecutionsRequest,
    options?: RequestOptions
  ): Promise<ListInferenceExecutionsResponse> {
    const path = appendQuery(operationPath("ListInferenceExecutions"), {
      MaxResults: body.MaxResults,
      NextToken: body.NextToken,
    });
    return this.request<ListInferenceExecutionsResponse>(
      "ListInferenceExecutions",
      path,
      body,
      options
    );
  }

  /** Retrieves a list of all inference schedulers currently available. */
  listInferenceSchedulers(
    body: ListInferenceSchedulersRequest = {},
    options?: RequestOptions
  ): Promise<ListInferenceSchedulersResponse> {
    const path = appendQuery(operationPath("ListInferenceSchedulers"), {
      MaxResults: body.MaxResults,
      NextToken: body.NextToken,
    });
    return this.request<ListInferenceSchedulersResponse>(
      "ListInferenceSchedulers",
      path,
      body,
      options
    );
  }

  /** Returns a list of the label groups. */
  listLabelGroups(
    body: ListLabelGroupsRequest = {},
    options?: RequestOptions
  ): Promise<ListLabelGroupsResponse> {
    const path = appendQuery(operationPath("ListLabelGroups"), {
      MaxResults: body.MaxResults,
      NextToken: body.NextToken,
    });
    return this.request<ListLabelGroupsResponse>("ListLabelGroups", path, body, options);
  }

  /** Provides a list of labels. */
  listLabels(
    body: ListLabelsRequest,
    options?: RequestOptions
  ): Promise<ListLabelsResponse> {
    const path = appendQuery(operationPath("ListLabels"), {
      MaxResults: body.MaxResults,
      NextToken: body.NextToken,
    });
    return this.request<ListLabelsResponse>("ListLabels", path, body, options);
  }

  /** Generates a list of all model versions for a given model. */
  listModelVersions(
    body: ListModelVersionsRequest,
    options?: RequestOptions
  ): Promise<ListModelVersionsResponse> {
    const path = appendQuery(operationPath("ListModelVersions"), {
      MaxResults: body.MaxResults,
      NextToken: body.NextToken,
    });
    return this.request<ListModelVersionsResponse>("ListModelVersions", path, body, options);
  }

  /** Generates a list of all models in the account. */
  listModels(body: ListModelsRequest = {}, options?: RequestOptions): Promise<ListModelsResponse> {
    const path = appendQuery(operationPath("ListModels"), {
      MaxResults: body.MaxResults,
      NextToken: body.NextToken,
    });
    return this.request<ListModelsResponse>("ListModels", path, body, options);
  }

  /** Lists statistics about the data collected for each ingested sensor. */
  listSensorStatistics(
    body: ListSensorStatisticsRequest,
    options?: RequestOptions
  ): Promise<ListSensorStatisticsResponse> {
    const path = appendQuery(operationPath("ListSensorStatistics"), {
      MaxResults: body.MaxResults,
      NextToken: body.NextToken,
    });
    return this.request<ListSensorStatisticsResponse>(
      "ListSensorStatistics",
      path,
      body,
      options
    );
  }

  /** Lists all the tags for a specified resource. */
  listTagsForResource(
    body: ListTagsForResourceRequest,
    options?: RequestOptions
  ): Promise<ListTagsForResourceResponse> {
    return this.request<ListTagsForResourceResponse>(
      "ListTagsForResource",
      operationPath("ListTagsForResource"),
      body,
      options
    );
  }

  /** Creates a resource control policy for a given resource. */
  putResourcePolicy(
    body: PutResourcePolicyRequest,
    options?: RequestOptions
  ): Promise<PutResourcePolicyResponse> {
    return this.request<PutResourcePolicyResponse>(
      "PutResourcePolicy",
      operationPath("PutResourcePolicy"),
      body,
      options
    );
  }

  /** Starts a data ingestion job. */
  startDataIngestionJob(
    body: StartDataIngestionJobRequest,
    options?: RequestOptions
  ): Promise<StartDataIngestionJobResponse> {
    return this.request<StartDataIngestionJobResponse>(
      "StartDataIngestionJob",
      operationPath("StartDataIngestionJob"),
      body,
      options
    );
  }

  /** Starts an inference scheduler. */
  startInferenceScheduler(
    body: StartInferenceSchedulerRequest,
    options?: RequestOptions
  ): Promise<StartInferenceSchedulerResponse> {
    return this.request<StartInferenceSchedulerResponse>(
      "StartInferenceScheduler",
      operationPath("StartInferenceScheduler"),
      body,
      options
    );
  }

  /** Stops an inference scheduler. */
  stopInferenceScheduler(
    body: StopInferenceSchedulerRequest,
    options?: RequestOptions
  ): Promise<StopInferenceSchedulerResponse> {
    return this.request<StopInferenceSchedulerResponse>(
      "StopInferenceScheduler",
      operationPath("StopInferenceScheduler"),
      body,
      options
    );
  }

  /** Associates a given tag to a resource in your account. */
  tagResource(body: TagResourceRequest, options?: RequestOptions): Promise<TagResourceResponse> {
    return this.request<TagResourceResponse>(
      "TagResource",
      operationPath("TagResource"),
      body,
      options
    );
  }

  /** Removes a specific tag from a given resource. */
  untagResource(
    body: UntagResourceRequest,
    options?: RequestOptions
  ): Promise<UntagResourceResponse> {
    return this.request<UntagResourceResponse>(
      "UntagResource",
      operationPath("UntagResource"),
      body,
      options
    );
  }

  /** Sets the active model version for a given machine learning model. */
  updateActiveModelVersion(
    body: UpdateActiveModelVersionRequest,
    options?: RequestOptions
  ): Promise<UpdateActiveModelVersionResponse> {
    return this.request<UpdateActiveModelVersionResponse>(
      "UpdateActiveModelVersion",
      operationPath("UpdateActiveModelVersion"),
      body,
      options
    );
  }

  /** Updates an inference scheduler. */
  updateInferenceScheduler(
    body: UpdateInferenceSchedulerRequest,
    options?: RequestOptions
  ): Promise<OperationResult> {
    return this.request<OperationResult>(
      "UpdateInferenceScheduler",
      operationPath("UpdateInferenceScheduler"),
      body,
      options
    );
  }

  /** Updates the label group. */
  updateLabelGroup(
    body: UpdateLabelGroupRequest,
    options?: RequestOptions
  ): Promise<OperationResult> {
    return this.request<OperationResult>(
      "UpdateLabelGroup",
      operationPath("UpdateLabelGroup"),
      body,
      options
    );
  }
}

/** Creates a client with the given configuration. */
export function createClient(
  config: LookoutEquipmentClientConfig = {}
): LookoutEquipmentClient {
  return new LookoutEquipmentClient(config);
}
