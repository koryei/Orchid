/**
 * Domain vocabulary of the Lookout for Equipment MCP tool surface.
 *
 * One entry of {@link FIELD_SCHEMAS} is the strict Zod schema of one request
 * field; {@link TOOL_FIELDS} says which fields each operation requires and
 * which it accepts. The tool catalogue is assembled from those two tables, so
 * a schema is never typed out per endpoint.
 */
import { z } from "zod";

const name = z
  .string()
  .min(1)
  .max(200)
  .regex(/^[0-9a-zA-Z_-]+$/)
  .describe("Resource name: up to 200 alphanumeric, underscore or hyphen characters.");

const arn = z
  .string()
  .min(20)
  .max(2048)
  .describe("Amazon Resource Name of the target resource.");

const shortId = z.string().min(1).max(32).describe("Service-assigned identifier.");

const timestamp = z.string().datetime().describe("ISO-8601 UTC timestamp.");

const s3Bucket = z.string().min(3).max(63).describe("Name of the S3 bucket.");

const s3Prefix = z.string().max(1024).describe("Key prefix inside the bucket.").optional();

const tag = z
  .object({
    Key: z.string().min(1).max(128).describe("Tag key."),
    Value: z.string().max(256).describe("Tag value."),
  })
  .describe("A key/value tag attached to a resource.");

const tags = z.array(tag).max(200).describe("Up to 200 tags.");

const faultCodes = z
  .array(z.string().min(1).max(100))
  .max(50)
  .describe("Fault codes describing anomaly types.");

const labelGroupRef = z
  .object({
    S3InputConfiguration: z
      .object({ Bucket: s3Bucket, Prefix: s3Prefix })
      .optional()
      .describe("S3 location of the label data."),
    LabelGroupName: name.optional(),
  })
  .describe("Configuration of the label data used to train a model.");

const samplingRate = z
  .enum(["PT1S", "PT5S", "PT10S", "PT15S", "PT30S", "PT1M", "PT5M", "PT10M", "PT15M", "PT30M", "PT1H"])
  .describe("Sampling rate applied after pre-processing.")
  .optional();

const uploadFrequency = z
  .enum(["PT5M", "PT10M", "PT15M", "PT30M", "PT1H"])
  .describe("How often data is uploaded and inference runs.");

const inferenceInput = z
  .object({
    S3InputConfiguration: z
      .object({ Bucket: s3Bucket, Prefix: s3Prefix })
      .optional()
      .describe("S3 location of the inference input."),
    InputTimeZoneOffset: z
      .string()
      .max(6)
      .regex(/^[+-][0-9]{2}:[0-9]{2}$/)
      .describe("Offset between the customer time zone and UTC, e.g. -05:00.")
      .optional(),
    InferenceInputNameConfiguration: z
      .object({
        TimestampFormat: z.string().max(64).describe("Timestamp format of the input file names.").optional(),
        ComponentTimestampDelimiter: z.string().max(1).describe("Delimiter between file name components.").optional(),
      })
      .optional()
      .describe("File name parsing settings of the input data."),
  })
  .describe("Input configuration of an inference scheduler.");

const inferenceOutput = z
  .object({
    S3OutputConfiguration: z
      .object({ Bucket: s3Bucket, Prefix: s3Prefix })
      .describe("S3 location of the inference results."),
    KmsKeyId: z.string().min(1).max(2048).describe("KMS key used to encrypt results.").optional(),
  })
  .describe("Output configuration of an inference scheduler.");

const ingestionInput = z
  .object({
    S3InputConfiguration: z
      .object({ Bucket: s3Bucket, Prefix: s3Prefix, KeyPattern: z.string().min(1).max(2048).optional() })
      .describe("S3 location of the input data."),
  })
  .describe("Input configuration of a data ingestion job.");

const kmsKey = z.string().max(2048).describe("KMS key encrypting the stored data.").optional();

const paging = {
  NextToken: z.string().max(8192).describe("Pagination token from a previous truncated response.").optional(),
  MaxResults: z.number().int().min(1).max(500).describe("Maximum number of items to return, between 1 and 500.").optional(),
};

/** Strict schema of every request field name used by the tool surface. */
export const FIELD_SCHEMAS: Readonly<Record<string, z.ZodTypeAny>> = {
  DatasetName: name,
  ModelName: name,
  InferenceSchedulerName: name,
  LabelGroupName: name,
  DatasetNameBeginsWith: name,
  ModelNameBeginsWith: name,
  InferenceSchedulerNameBeginsWith: name,
  LabelGroupNameBeginsWith: name,
  ClientToken: z
    .string()
    .min(1)
    .max(256)
    .describe("Idempotency token; retries with the same token are deduplicated."),
  ResourceArn: arn,
  RoleArn: arn,
  SourceDatasetArn: arn,
  SourceModelVersionArn: arn,
  JobId: shortId,
  IngestionJobId: shortId,
  LabelId: shortId,
  ModelVersion: z.number().int().min(1).describe("Version of the model."),
  MaxModelVersion: z.number().int().min(1).optional(),
  MinModelVersion: z.number().int().min(1).optional(),
  StartTime: timestamp,
  EndTime: timestamp,
  IntervalStartTime: timestamp,
  IntervalEndTime: timestamp,
  TrainingDataStartTime: timestamp.optional(),
  TrainingDataEndTime: timestamp.optional(),
  EvaluationDataStartTime: timestamp.optional(),
  EvaluationDataEndTime: timestamp.optional(),
  DataStartTimeAfter: timestamp.optional(),
  DataEndTimeBefore: timestamp.optional(),
  CreatedAtStartTime: timestamp.optional(),
  CreatedAtEndTime: timestamp.optional(),
  Rating: z.enum(["ANOMALY", "NO_ANOMALY", "NEUTRAL"]).describe("Whether the labeled event represents an anomaly."),
  FaultCode: z.string().min(1).max(100).optional(),
  FaultCodes: faultCodes.optional(),
  Notes: z.string().min(1).max(2560).optional(),
  Equipment: z.string().min(1).max(200).optional(),
  Tags: tags,
  TagKeys: z.array(z.string().min(1).max(128)).max(200).describe("Keys of the tags to remove."),
  DatasetSchema: z
    .object({ InlineDataSchema: z.string().min(1).max(1_000_000).describe("JSON description of the time series data.").optional() })
    .optional()
    .describe("Data schema of the dataset."),
  ServerSideKmsKeyId: kmsKey,
  LabelsInputConfiguration: labelGroupRef.optional(),
  DataPreProcessingConfiguration: z
    .object({ TargetSamplingRate: samplingRate })
    .describe("Pre-processing settings applied before training.")
    .optional(),
  DataUploadFrequency: uploadFrequency,
  DataDelayOffsetInMinutes: z
    .number()
    .int()
    .min(0)
    .max(60)
    .describe("Planned delay in minutes at the start of each inference segment.")
    .optional(),
  DataInputConfiguration: inferenceInput,
  DataOutputConfiguration: inferenceOutput,
  IngestionInputConfiguration: ingestionInput,
  OffCondition: z.string().min(1).max(2048).describe("Condition marking the asset as shut off.").optional(),
  ResourcePolicy: z.string().min(1).max(20000).describe("JSON-formatted resource policy."),
  PolicyRevisionId: z.string().max(50).optional(),
  Status: z.string().min(1).max(64).describe("Status filter of a list operation.").optional(),
  SourceType: z.enum(["TRAINING", "RETRAINING", "IMPORT"]).optional(),
  ...paging,
};

/** Required and optional field names of one operation. */
export interface ToolFields {
  readonly req: readonly string[];
  readonly opt: readonly string[];
}

/** Field layout of every operation, keyed by operation id. */
export const TOOL_FIELDS: Readonly<Record<string, ToolFields>> = {
  CreateDataset: { req: ["DatasetName", "ClientToken"], opt: ["DatasetSchema", "ServerSideKmsKeyId", "Tags"] },
  CreateInferenceScheduler: {
    req: ["ModelName", "InferenceSchedulerName", "DataUploadFrequency", "DataInputConfiguration", "DataOutputConfiguration", "RoleArn", "ClientToken"],
    opt: ["DataDelayOffsetInMinutes", "ServerSideKmsKeyId", "Tags"],
  },
  CreateLabel: {
    req: ["LabelGroupName", "StartTime", "EndTime", "Rating", "ClientToken"],
    opt: ["FaultCode", "Notes", "Equipment"],
  },
  CreateLabelGroup: { req: ["LabelGroupName", "ClientToken"], opt: ["FaultCodes", "Tags"] },
  CreateModel: {
    req: ["ModelName", "DatasetName", "ClientToken"],
    opt: [
      "DatasetSchema",
      "LabelsInputConfiguration",
      "TrainingDataStartTime",
      "TrainingDataEndTime",
      "EvaluationDataStartTime",
      "EvaluationDataEndTime",
      "RoleArn",
      "DataPreProcessingConfiguration",
      "ServerSideKmsKeyId",
      "Tags",
      "OffCondition",
    ],
  },
  DeleteDataset: { req: ["DatasetName"], opt: [] },
  DeleteInferenceScheduler: { req: ["InferenceSchedulerName"], opt: [] },
  DeleteLabel: { req: ["LabelGroupName", "LabelId"], opt: [] },
  DeleteLabelGroup: { req: ["LabelGroupName"], opt: [] },
  DeleteModel: { req: ["ModelName"], opt: [] },
  DeleteResourcePolicy: { req: ["ResourceArn"], opt: [] },
  DescribeDataIngestionJob: { req: ["JobId"], opt: [] },
  DescribeDataset: { req: ["DatasetName"], opt: [] },
  DescribeInferenceScheduler: { req: ["InferenceSchedulerName"], opt: [] },
  DescribeLabel: { req: ["LabelGroupName", "LabelId"], opt: [] },
  DescribeLabelGroup: { req: ["LabelGroupName"], opt: [] },
  DescribeModel: { req: ["ModelName"], opt: [] },
  DescribeModelVersion: { req: ["ModelName", "ModelVersion"], opt: [] },
  DescribeResourcePolicy: { req: ["ResourceArn"], opt: [] },
  ImportDataset: { req: ["SourceDatasetArn", "ClientToken"], opt: ["DatasetName", "ServerSideKmsKeyId", "Tags"] },
  ImportModelVersion: {
    req: ["SourceModelVersionArn", "DatasetName", "ClientToken"],
    opt: ["ModelName", "LabelsInputConfiguration", "RoleArn", "ServerSideKmsKeyId", "Tags"],
  },
  ListDataIngestionJobs: { req: [], opt: ["DatasetName", "NextToken", "MaxResults"] },
  ListDatasets: { req: [], opt: ["DatasetNameBeginsWith", "NextToken", "MaxResults"] },
  ListInferenceEvents: { req: ["InferenceSchedulerName", "IntervalStartTime", "IntervalEndTime"], opt: ["NextToken", "MaxResults"] },
  ListInferenceExecutions: {
    req: ["InferenceSchedulerName"],
    opt: ["DataStartTimeAfter", "DataEndTimeBefore", "Status", "NextToken", "MaxResults"],
  },
  ListInferenceSchedulers: {
    req: [],
    opt: ["InferenceSchedulerNameBeginsWith", "ModelName", "Status", "NextToken", "MaxResults"],
  },
  ListLabelGroups: { req: [], opt: ["LabelGroupNameBeginsWith", "NextToken", "MaxResults"] },
  ListLabels: {
    req: ["LabelGroupName"],
    opt: ["IntervalStartTime", "IntervalEndTime", "FaultCode", "Equipment", "NextToken", "MaxResults"],
  },
  ListModelVersions: {
    req: ["ModelName"],
    opt: [
      "Status",
      "SourceType",
      "CreatedAtEndTime",
      "CreatedAtStartTime",
      "MaxModelVersion",
      "MinModelVersion",
      "NextToken",
      "MaxResults",
    ],
  },
  ListModels: { req: [], opt: ["Status", "ModelNameBeginsWith", "DatasetNameBeginsWith", "NextToken", "MaxResults"] },
  ListSensorStatistics: { req: ["DatasetName"], opt: ["IngestionJobId", "NextToken", "MaxResults"] },
  ListTagsForResource: { req: ["ResourceArn"], opt: [] },
  PutResourcePolicy: { req: ["ResourceArn", "ResourcePolicy", "ClientToken"], opt: ["PolicyRevisionId"] },
  StartDataIngestionJob: {
    req: ["DatasetName", "IngestionInputConfiguration", "RoleArn", "ClientToken"],
    opt: [],
  },
  StartInferenceScheduler: { req: ["InferenceSchedulerName"], opt: [] },
  StopInferenceScheduler: { req: ["InferenceSchedulerName"], opt: [] },
  TagResource: { req: ["ResourceArn", "Tags"], opt: [] },
  UntagResource: { req: ["ResourceArn", "TagKeys"], opt: [] },
  UpdateActiveModelVersion: { req: ["ModelName", "ModelVersion"], opt: [] },
  UpdateInferenceScheduler: {
    req: ["InferenceSchedulerName"],
    opt: ["DataDelayOffsetInMinutes", "DataUploadFrequency", "DataInputConfiguration", "DataOutputConfiguration", "RoleArn"],
  },
  UpdateLabelGroup: { req: ["LabelGroupName"], opt: ["FaultCodes"] },
};
