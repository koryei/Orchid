/**
 * Semantic MCP server for Amazon Lookout for Equipment (2020-12-15).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 * Inputs pass through a hostile-input guard (prototype-pollution keys, nesting
 * depth, node count, serialized size) before Zod ever sees them.
 */
import { z } from "zod";
import { assertSafeInput } from "./security";
import {
  LookoutEquipmentClient,
  type CreateDatasetRequest,
  type CreateInferenceSchedulerRequest,
  type CreateLabelGroupRequest,
  type CreateLabelRequest,
  type CreateModelRequest,
  type DeleteDatasetRequest,
  type DeleteInferenceSchedulerRequest,
  type DeleteLabelGroupRequest,
  type DeleteLabelRequest,
  type DeleteModelRequest,
  type DeleteResourcePolicyRequest,
  type DescribeDataIngestionJobRequest,
  type DescribeDatasetRequest,
  type DescribeInferenceSchedulerRequest,
  type DescribeLabelGroupRequest,
  type DescribeLabelRequest,
  type DescribeModelRequest,
  type DescribeModelVersionRequest,
  type DescribeResourcePolicyRequest,
  type ImportDatasetRequest,
  type ImportModelVersionRequest,
  type JsonObject,
  type ListDataIngestionJobsRequest,
  type ListDatasetsRequest,
  type ListInferenceEventsRequest,
  type ListInferenceExecutionsRequest,
  type ListInferenceSchedulersRequest,
  type ListLabelGroupsRequest,
  type ListLabelsRequest,
  type ListModelVersionsRequest,
  type ListModelsRequest,
  type ListSensorStatisticsRequest,
  type ListTagsForResourceRequest,
  type PutResourcePolicyRequest,
  type StartDataIngestionJobRequest,
  type StartInferenceSchedulerRequest,
  type StopInferenceSchedulerRequest,
  type TagResourceRequest,
  type UntagResourceRequest,
  type UpdateActiveModelVersionRequest,
  type UpdateInferenceSchedulerRequest,
  type UpdateLabelGroupRequest,
} from "./client";

const nameSchema = z
  .string()
  .min(1)
  .max(200)
  .regex(/^[0-9a-zA-Z_-]+$/)
  .describe("Resource name: up to 200 alphanumeric, underscore or hyphen characters.");

const arnSchema = z
  .string()
  .min(20)
  .max(2048)
  .describe("Amazon Resource Name of the target resource.");

const clientTokenSchema = z
  .string()
  .min(1)
  .max(256)
  .describe("Idempotency token; retries with the same token are deduplicated.");

const timestampSchema = z.string().datetime().describe("ISO-8601 UTC timestamp.");

const nextTokenSchema = z
  .string()
  .max(8192)
  .describe("Pagination token from a previous truncated response.");

const maxResultsSchema = z
  .number()
  .int()
  .min(1)
  .max(500)
  .describe("Maximum number of items to return, between 1 and 500.");

const paginationShape = {
  NextToken: nextTokenSchema.optional(),
  MaxResults: maxResultsSchema.optional(),
};

const tagSchema = z
  .object({
    Key: z.string().min(1).max(128).describe("Tag key."),
    Value: z.string().max(256).describe("Tag value."),
  })
  .describe("A key/value tag attached to a resource.");

const tagListSchema = z.array(tagSchema).max(200).describe("Up to 200 tags.");

const tagKeyListSchema = z
  .array(z.string().min(1).max(128))
  .max(200)
  .describe("Keys of the tags to remove.");

const faultCodesSchema = z
  .array(z.string().min(1).max(100))
  .max(50)
  .describe("Fault codes describing anomaly types.");

const s3InputConfigurationSchema = z
  .object({
    Bucket: z.string().min(3).max(63).describe("Name of the S3 bucket."),
    Prefix: z.string().max(1024).describe("Key prefix inside the bucket.").optional(),
    KeyPattern: z.string().min(1).max(2048).describe("Pattern matching input objects.").optional(),
  })
  .describe("S3 location of the input data.");

const ingestionInputConfigurationSchema = z
  .object({
    S3InputConfiguration: s3InputConfigurationSchema,
  })
  .describe("Input configuration of a data ingestion job.");

const timeZoneOffsetPattern = /^[+-][0-9]{2}:[0-9]{2}$/;

const inferenceInputConfigurationSchema = z
  .object({
    S3InputConfiguration: z
      .object({
        Bucket: z.string().min(3).max(63).describe("Bucket holding the input data."),
        Prefix: z.string().max(1024).describe("Key prefix of the input data.").optional(),
      })
      .optional()
      .describe("S3 location of the inference input."),
    InputTimeZoneOffset: z
      .string()
      .max(6)
      .regex(timeZoneOffsetPattern)
      .describe("Offset between the customer time zone and UTC, e.g. -05:00.")
      .optional(),
    InferenceInputNameConfiguration: z
      .object({
        TimestampFormat: z
          .string()
          .max(64)
          .describe("Timestamp format of the input file names.")
          .optional(),
        ComponentTimestampDelimiter: z
          .string()
          .max(1)
          .describe("Delimiter between file name components.")
          .optional(),
      })
      .optional()
      .describe("File name parsing settings of the input data."),
  })
  .describe("Input configuration of an inference scheduler.");

const inferenceOutputConfigurationSchema = z
  .object({
    S3OutputConfiguration: z
      .object({
        Bucket: z.string().min(3).max(63).describe("Bucket receiving the results."),
        Prefix: z.string().max(1024).describe("Key prefix of the results.").optional(),
      })
      .describe("S3 location of the inference results."),
    KmsKeyId: z.string().min(1).max(2048).describe("KMS key used to encrypt results.").optional(),
  })
  .describe("Output configuration of an inference scheduler.");

const dataUploadFrequencySchema = z
  .enum(["PT5M", "PT10M", "PT15M", "PT30M", "PT1H"])
  .describe("How often data is uploaded and inference runs.");

const delayOffsetSchema = z
  .number()
  .int()
  .min(0)
  .max(60)
  .describe("Planned delay in minutes at the start of each inference segment.");

const labelRatingSchema = z
  .enum(["ANOMALY", "NO_ANOMALY", "NEUTRAL"])
  .describe("Whether the labeled event represents an anomaly.");

const labelsInputConfigurationSchema = z
  .object({
    S3InputConfiguration: z
      .object({
        Bucket: z.string().min(3).max(63).describe("Bucket holding the label data."),
        Prefix: z.string().max(1024).describe("Key prefix of the label data.").optional(),
      })
      .optional()
      .describe("S3 location of the label data."),
    LabelGroupName: nameSchema.optional(),
  })
  .describe("Configuration of the label data used to train a model.");

const dataPreProcessingConfigurationSchema = z
  .object({
    TargetSamplingRate: z
      .enum([
        "PT1S",
        "PT5S",
        "PT10S",
        "PT15S",
        "PT30S",
        "PT1M",
        "PT5M",
        "PT10M",
        "PT15M",
        "PT30M",
        "PT1H",
      ])
      .describe("Sampling rate applied after pre-processing.")
      .optional(),
  })
  .describe("Pre-processing settings applied before training.");

const datasetSchemaSchema = z
  .object({
    InlineDataSchema: z
      .string()
      .min(1)
      .max(1_000_000)
      .describe("JSON description of the time series data.")
      .optional(),
  })
  .describe("Data schema of the dataset.");

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: LookoutEquipmentClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: LookoutEquipmentClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (
    input: z.infer<S>,
    client: LookoutEquipmentClient,
    ctx: McpToolContext
  ) => Promise<unknown>;
}

let sharedClient: LookoutEquipmentClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): LookoutEquipmentClient {
  if (sharedClient === null) {
    sharedClient = new LookoutEquipmentClient();
  }
  return sharedClient;
}

function defineTool<S extends z.ZodTypeAny>(spec: ToolSpec<S>): McpTool {
  return {
    name: spec.name,
    description: spec.description,
    method: spec.method,
    path: spec.path,
    inputSchema: spec.inputSchema,
    handler: (input: unknown, client?: LookoutEquipmentClient): Promise<unknown> => {
      assertSafeInput(input);
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      const active = client ?? getSharedClient();
      return spec.handler(parsed, active, { client: active });
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "CreateDataset",
    description: "Creates a container for a collection of data being ingested for analysis.",
    method: "POST",
    path: "/#X-Amz-Target=AWSLookoutEquipmentFrontendService.CreateDataset",
    inputSchema: z.object({
      DatasetName: nameSchema,
      ClientToken: clientTokenSchema,
      DatasetSchema: datasetSchemaSchema.optional(),
      ServerSideKmsKeyId: z
        .string()
        .max(2048)
        .describe("KMS key encrypting the dataset data.")
        .optional(),
      Tags: tagListSchema.optional(),
    }),
    handler: (input, client) => client.createDataset(input as CreateDatasetRequest),
  }),
  defineTool({
    name: "CreateInferenceScheduler",
    description: "Creates a scheduled inference plan that analyzes new measurement data.",
    method: "POST",
    path: "/#X-Amz-Target=AWSLookoutEquipmentFrontendService.CreateInferenceScheduler",
    inputSchema: z.object({
      ModelName: nameSchema,
      InferenceSchedulerName: nameSchema,
      DataUploadFrequency: dataUploadFrequencySchema,
      DataInputConfiguration: inferenceInputConfigurationSchema,
      DataOutputConfiguration: inferenceOutputConfigurationSchema,
      RoleArn: arnSchema,
      ClientToken: clientTokenSchema,
      DataDelayOffsetInMinutes: delayOffsetSchema.optional(),
      ServerSideKmsKeyId: z.string().max(2048).optional(),
      Tags: tagListSchema.optional(),
    }),
    handler: (input, client) =>
      client.createInferenceScheduler(input as CreateInferenceSchedulerRequest),
  }),
  defineTool({
    name: "CreateLabel",
    description: "Creates a label for an event.",
    method: "POST",
    path: "/#X-Amz-Target=AWSLookoutEquipmentFrontendService.CreateLabel",
    inputSchema: z.object({
      LabelGroupName: nameSchema,
      StartTime: timestampSchema,
      EndTime: timestampSchema,
      Rating: labelRatingSchema,
      ClientToken: clientTokenSchema,
      FaultCode: z.string().min(1).max(100).optional(),
      Notes: z.string().min(1).max(2560).optional(),
      Equipment: z.string().min(1).max(200).optional(),
    }),
    handler: (input, client) => client.createLabel(input as CreateLabelRequest),
  }),
  defineTool({
    name: "CreateLabelGroup",
    description: "Creates a group of labels.",
    method: "POST",
    path: "/#X-Amz-Target=AWSLookoutEquipmentFrontendService.CreateLabelGroup",
    inputSchema: z.object({
      LabelGroupName: nameSchema,
      ClientToken: clientTokenSchema,
      FaultCodes: faultCodesSchema.optional(),
      Tags: tagListSchema.optional(),
    }),
    handler: (input, client) => client.createLabelGroup(input as CreateLabelGroupRequest),
  }),
  defineTool({
    name: "CreateModel",
    description: "Creates an ML model for data inference from a dataset.",
    method: "POST",
    path: "/#X-Amz-Target=AWSLookoutEquipmentFrontendService.CreateModel",
    inputSchema: z.object({
      ModelName: nameSchema,
      DatasetName: nameSchema,
      ClientToken: clientTokenSchema,
      DatasetSchema: datasetSchemaSchema.optional(),
      LabelsInputConfiguration: labelsInputConfigurationSchema.optional(),
      TrainingDataStartTime: timestampSchema.optional(),
      TrainingDataEndTime: timestampSchema.optional(),
      EvaluationDataStartTime: timestampSchema.optional(),
      EvaluationDataEndTime: timestampSchema.optional(),
      RoleArn: arnSchema.optional(),
      DataPreProcessingConfiguration: dataPreProcessingConfigurationSchema.optional(),
      ServerSideKmsKeyId: z.string().max(2048).optional(),
      Tags: tagListSchema.optional(),
      OffCondition: z
        .string()
        .min(1)
        .max(2048)
        .describe("Condition marking the asset as shut off.")
        .optional(),
    }),
    handler: (input, client) => client.createModel(input as CreateModelRequest),
  }),
  defineTool({
    name: "DeleteDataset",
    description: "Deletes a dataset and its associated artifacts.",
    method: "POST",
    path: "/#X-Amz-Target=AWSLookoutEquipmentFrontendService.DeleteDataset",
    inputSchema: z.object({ DatasetName: nameSchema }),
    handler: (input, client) => client.deleteDataset(input as DeleteDatasetRequest),
  }),
  defineTool({
    name: "DeleteInferenceScheduler",
    description: "Deletes an inference scheduler that has been set up.",
    method: "POST",
    path: "/#X-Amz-Target=AWSLookoutEquipmentFrontendService.DeleteInferenceScheduler",
    inputSchema: z.object({ InferenceSchedulerName: nameSchema }),
    handler: (input, client) =>
      client.deleteInferenceScheduler(input as DeleteInferenceSchedulerRequest),
  }),
  defineTool({
    name: "DeleteLabel",
    description: "Deletes a label.",
    method: "POST",
    path: "/#X-Amz-Target=AWSLookoutEquipmentFrontendService.DeleteLabel",
    inputSchema: z.object({
      LabelGroupName: nameSchema,
      LabelId: z.string().max(32).describe("ID of the label to delete."),
    }),
    handler: (input, client) => client.deleteLabel(input as DeleteLabelRequest),
  }),
  defineTool({
    name: "DeleteLabelGroup",
    description: "Deletes a group of labels.",
    method: "POST",
    path: "/#X-Amz-Target=AWSLookoutEquipmentFrontendService.DeleteLabelGroup",
    inputSchema: z.object({ LabelGroupName: nameSchema }),
    handler: (input, client) => client.deleteLabelGroup(input as DeleteLabelGroupRequest),
  }),
  defineTool({
    name: "DeleteModel",
    description: "Deletes an ML model currently available for Amazon Lookout for Equipment.",
    method: "POST",
    path: "/#X-Amz-Target=AWSLookoutEquipmentFrontendService.DeleteModel",
    inputSchema: z.object({ ModelName: nameSchema }),
    handler: (input, client) => client.deleteModel(input as DeleteModelRequest),
  }),
  defineTool({
    name: "DeleteResourcePolicy",
    description: "Deletes the resource policy attached to the resource.",
    method: "POST",
    path: "/#X-Amz-Target=AWSLookoutEquipmentFrontendService.DeleteResourcePolicy",
    inputSchema: z.object({ ResourceArn: arnSchema }),
    handler: (input, client) => client.deleteResourcePolicy(input as DeleteResourcePolicyRequest),
  }),
  defineTool({
    name: "DescribeDataIngestionJob",
    description: "Provides information on a specific data ingestion job.",
    method: "POST",
    path: "/#X-Amz-Target=AWSLookoutEquipmentFrontendService.DescribeDataIngestionJob",
    inputSchema: z.object({
      JobId: z.string().max(32).describe("ID of the data ingestion job."),
    }),
    handler: (input, client) =>
      client.describeDataIngestionJob(input as DescribeDataIngestionJobRequest),
  }),
  defineTool({
    name: "DescribeDataset",
    description: "Provides a JSON description of the data in each time series dataset.",
    method: "POST",
    path: "/#X-Amz-Target=AWSLookoutEquipmentFrontendService.DescribeDataset",
    inputSchema: z.object({ DatasetName: nameSchema }),
    handler: (input, client) => client.describeDataset(input as DescribeDatasetRequest),
  }),
  defineTool({
    name: "DescribeInferenceScheduler",
    description: "Specifies information about the inference scheduler being used.",
    method: "POST",
    path: "/#X-Amz-Target=AWSLookoutEquipmentFrontendService.DescribeInferenceScheduler",
    inputSchema: z.object({ InferenceSchedulerName: nameSchema }),
    handler: (input, client) =>
      client.describeInferenceScheduler(input as DescribeInferenceSchedulerRequest),
  }),
  defineTool({
    name: "DescribeLabel",
    description: "Returns the name of the label.",
    method: "POST",
    path: "/#X-Amz-Target=AWSLookoutEquipmentFrontendService.DescribeLabel",
    inputSchema: z.object({
      LabelGroupName: nameSchema,
      LabelId: z.string().max(32).describe("ID of the label."),
    }),
    handler: (input, client) => client.describeLabel(input as DescribeLabelRequest),
  }),
  defineTool({
    name: "DescribeLabelGroup",
    description: "Returns information about the label group.",
    method: "POST",
    path: "/#X-Amz-Target=AWSLookoutEquipmentFrontendService.DescribeLabelGroup",
    inputSchema: z.object({ LabelGroupName: nameSchema }),
    handler: (input, client) => client.describeLabelGroup(input as DescribeLabelGroupRequest),
  }),
  defineTool({
    name: "DescribeModel",
    description: "Provides overall information about a specific ML model.",
    method: "POST",
    path: "/#X-Amz-Target=AWSLookoutEquipmentFrontendService.DescribeModel",
    inputSchema: z.object({ ModelName: nameSchema }),
    handler: (input, client) => client.describeModel(input as DescribeModelRequest),
  }),
  defineTool({
    name: "DescribeModelVersion",
    description: "Retrieves information about a specific machine learning model version.",
    method: "POST",
    path: "/#X-Amz-Target=AWSLookoutEquipmentFrontendService.DescribeModelVersion",
    inputSchema: z.object({
      ModelName: nameSchema,
      ModelVersion: z.number().int().min(1).describe("Version of the model."),
    }),
    handler: (input, client) => client.describeModelVersion(input as DescribeModelVersionRequest),
  }),
  defineTool({
    name: "DescribeResourcePolicy",
    description: "Provides the details of a resource policy attached to a resource.",
    method: "POST",
    path: "/#X-Amz-Target=AWSLookoutEquipmentFrontendService.DescribeResourcePolicy",
    inputSchema: z.object({ ResourceArn: arnSchema }),
    handler: (input, client) =>
      client.describeResourcePolicy(input as DescribeResourcePolicyRequest),
  }),
  defineTool({
    name: "ImportDataset",
    description: "Imports a dataset from a source dataset ARN.",
    method: "POST",
    path: "/#X-Amz-Target=AWSLookoutEquipmentFrontendService.ImportDataset",
    inputSchema: z.object({
      SourceDatasetArn: arnSchema,
      ClientToken: clientTokenSchema,
      DatasetName: nameSchema.optional(),
      ServerSideKmsKeyId: z.string().max(2048).optional(),
      Tags: tagListSchema.optional(),
    }),
    handler: (input, client) => client.importDataset(input as ImportDatasetRequest),
  }),
  defineTool({
    name: "ImportModelVersion",
    description: "Imports a model that has been trained successfully.",
    method: "POST",
    path: "/#X-Amz-Target=AWSLookoutEquipmentFrontendService.ImportModelVersion",
    inputSchema: z.object({
      SourceModelVersionArn: arnSchema,
      DatasetName: nameSchema,
      ClientToken: clientTokenSchema,
      ModelName: nameSchema.optional(),
      LabelsInputConfiguration: labelsInputConfigurationSchema.optional(),
      RoleArn: arnSchema.optional(),
      ServerSideKmsKeyId: z.string().max(2048).optional(),
      Tags: tagListSchema.optional(),
    }),
    handler: (input, client) => client.importModelVersion(input as ImportModelVersionRequest),
  }),
  defineTool({
    name: "ListDataIngestionJobs",
    description: "Provides a list of all data ingestion jobs.",
    method: "POST",
    path: "/#X-Amz-Target=AWSLookoutEquipmentFrontendService.ListDataIngestionJobs",
    inputSchema: z.object({
      DatasetName: nameSchema.optional(),
      ...paginationShape,
    }),
    handler: (input, client) => client.listDataIngestionJobs(input as ListDataIngestionJobsRequest),
  }),
  defineTool({
    name: "ListDatasets",
    description: "Lists all datasets currently available in your account.",
    method: "POST",
    path: "/#X-Amz-Target=AWSLookoutEquipmentFrontendService.ListDatasets",
    inputSchema: z.object({
      DatasetNameBeginsWith: nameSchema.optional(),
      ...paginationShape,
    }),
    handler: (input, client) => client.listDatasets(input as ListDatasetsRequest),
  }),
  defineTool({
    name: "ListInferenceEvents",
    description: "Lists all inference events that have been found for the specified scheduler.",
    method: "POST",
    path: "/#X-Amz-Target=AWSLookoutEquipmentFrontendService.ListInferenceEvents",
    inputSchema: z.object({
      InferenceSchedulerName: nameSchema,
      IntervalStartTime: timestampSchema,
      IntervalEndTime: timestampSchema,
      ...paginationShape,
    }),
    handler: (input, client) => client.listInferenceEvents(input as ListInferenceEventsRequest),
  }),
  defineTool({
    name: "ListInferenceExecutions",
    description: "Lists all inference executions performed by the specified scheduler.",
    method: "POST",
    path: "/#X-Amz-Target=AWSLookoutEquipmentFrontendService.ListInferenceExecutions",
    inputSchema: z.object({
      InferenceSchedulerName: nameSchema,
      DataStartTimeAfter: timestampSchema.optional(),
      DataEndTimeBefore: timestampSchema.optional(),
      Status: z
        .enum(["IN_PROGRESS", "SUCCESS", "FAILED"])
        .describe("Status of the inference execution.")
        .optional(),
      ...paginationShape,
    }),
    handler: (input, client) =>
      client.listInferenceExecutions(input as ListInferenceExecutionsRequest),
  }),
  defineTool({
    name: "ListInferenceSchedulers",
    description: "Retrieves a list of all inference schedulers currently available.",
    method: "POST",
    path: "/#X-Amz-Target=AWSLookoutEquipmentFrontendService.ListInferenceSchedulers",
    inputSchema: z.object({
      InferenceSchedulerNameBeginsWith: nameSchema.optional(),
      ModelName: nameSchema.optional(),
      Status: z
        .enum(["PENDING", "RUNNING", "STOPPING", "STOPPED"])
        .describe("Status of the inference schedulers.")
        .optional(),
      ...paginationShape,
    }),
    handler: (input, client) =>
      client.listInferenceSchedulers(input as ListInferenceSchedulersRequest),
  }),
  defineTool({
    name: "ListLabelGroups",
    description: "Returns a list of the label groups.",
    method: "POST",
    path: "/#X-Amz-Target=AWSLookoutEquipmentFrontendService.ListLabelGroups",
    inputSchema: z.object({
      LabelGroupNameBeginsWith: nameSchema.optional(),
      ...paginationShape,
    }),
    handler: (input, client) => client.listLabelGroups(input as ListLabelGroupsRequest),
  }),
  defineTool({
    name: "ListLabels",
    description: "Provides a list of labels in a label group.",
    method: "POST",
    path: "/#X-Amz-Target=AWSLookoutEquipmentFrontendService.ListLabels",
    inputSchema: z.object({
      LabelGroupName: nameSchema,
      IntervalStartTime: timestampSchema.optional(),
      IntervalEndTime: timestampSchema.optional(),
      FaultCode: z.string().min(1).max(100).optional(),
      Equipment: z.string().min(1).max(200).optional(),
      ...paginationShape,
    }),
    handler: (input, client) => client.listLabels(input as ListLabelsRequest),
  }),
  defineTool({
    name: "ListModelVersions",
    description: "Generates a list of all model versions for a given model.",
    method: "POST",
    path: "/#X-Amz-Target=AWSLookoutEquipmentFrontendService.ListModelVersions",
    inputSchema: z.object({
      ModelName: nameSchema,
      Status: z
        .enum(["IN_PROGRESS", "SUCCESS", "FAILED", "IMPORT_IN_PROGRESS", "CANCELED"])
        .optional(),
      SourceType: z.enum(["TRAINING", "RETRAINING", "IMPORT"]).optional(),
      CreatedAtEndTime: timestampSchema.optional(),
      CreatedAtStartTime: timestampSchema.optional(),
      MaxModelVersion: z.number().int().min(1).optional(),
      MinModelVersion: z.number().int().min(1).optional(),
      ...paginationShape,
    }),
    handler: (input, client) => client.listModelVersions(input as ListModelVersionsRequest),
  }),
  defineTool({
    name: "ListModels",
    description: "Generates a list of all models in the account.",
    method: "POST",
    path: "/#X-Amz-Target=AWSLookoutEquipmentFrontendService.ListModels",
    inputSchema: z.object({
      Status: z.enum(["IN_PROGRESS", "SUCCESS", "FAILED", "IMPORT_IN_PROGRESS"]).optional(),
      ModelNameBeginsWith: nameSchema.optional(),
      DatasetNameBeginsWith: nameSchema.optional(),
      ...paginationShape,
    }),
    handler: (input, client) => client.listModels(input as ListModelsRequest),
  }),
  defineTool({
    name: "ListSensorStatistics",
    description: "Lists statistics about the data collected for each ingested sensor.",
    method: "POST",
    path: "/#X-Amz-Target=AWSLookoutEquipmentFrontendService.ListSensorStatistics",
    inputSchema: z.object({
      DatasetName: nameSchema,
      IngestionJobId: z.string().max(32).optional(),
      ...paginationShape,
    }),
    handler: (input, client) => client.listSensorStatistics(input as ListSensorStatisticsRequest),
  }),
  defineTool({
    name: "ListTagsForResource",
    description: "Lists all the tags for a specified resource.",
    method: "POST",
    path: "/#X-Amz-Target=AWSLookoutEquipmentFrontendService.ListTagsForResource",
    inputSchema: z.object({ ResourceArn: arnSchema }),
    handler: (input, client) => client.listTagsForResource(input as ListTagsForResourceRequest),
  }),
  defineTool({
    name: "PutResourcePolicy",
    description: "Creates a resource control policy for a given resource.",
    method: "POST",
    path: "/#X-Amz-Target=AWSLookoutEquipmentFrontendService.PutResourcePolicy",
    inputSchema: z.object({
      ResourceArn: arnSchema,
      ResourcePolicy: z
        .string()
        .min(1)
        .max(20000)
        .describe("JSON-formatted resource policy."),
      ClientToken: clientTokenSchema,
      PolicyRevisionId: z.string().max(50).optional(),
    }),
    handler: (input, client) => client.putResourcePolicy(input as PutResourcePolicyRequest),
  }),
  defineTool({
    name: "StartDataIngestionJob",
    description: "Starts a data ingestion job and returns its status.",
    method: "POST",
    path: "/#X-Amz-Target=AWSLookoutEquipmentFrontendService.StartDataIngestionJob",
    inputSchema: z.object({
      DatasetName: nameSchema,
      IngestionInputConfiguration: ingestionInputConfigurationSchema,
      RoleArn: arnSchema,
      ClientToken: clientTokenSchema,
    }),
    handler: (input, client) => client.startDataIngestionJob(input as StartDataIngestionJobRequest),
  }),
  defineTool({
    name: "StartInferenceScheduler",
    description: "Starts an inference scheduler.",
    method: "POST",
    path: "/#X-Amz-Target=AWSLookoutEquipmentFrontendService.StartInferenceScheduler",
    inputSchema: z.object({ InferenceSchedulerName: nameSchema }),
    handler: (input, client) =>
      client.startInferenceScheduler(input as StartInferenceSchedulerRequest),
  }),
  defineTool({
    name: "StopInferenceScheduler",
    description: "Stops an inference scheduler.",
    method: "POST",
    path: "/#X-Amz-Target=AWSLookoutEquipmentFrontendService.StopInferenceScheduler",
    inputSchema: z.object({ InferenceSchedulerName: nameSchema }),
    handler: (input, client) =>
      client.stopInferenceScheduler(input as StopInferenceSchedulerRequest),
  }),
  defineTool({
    name: "TagResource",
    description: "Associates a given tag to a resource in your account.",
    method: "POST",
    path: "/#X-Amz-Target=AWSLookoutEquipmentFrontendService.TagResource",
    inputSchema: z.object({ ResourceArn: arnSchema, Tags: tagListSchema }),
    handler: (input, client) => client.tagResource(input as TagResourceRequest),
  }),
  defineTool({
    name: "UntagResource",
    description: "Removes a specific tag from a given resource.",
    method: "POST",
    path: "/#X-Amz-Target=AWSLookoutEquipmentFrontendService.UntagResource",
    inputSchema: z.object({ ResourceArn: arnSchema, TagKeys: tagKeyListSchema }),
    handler: (input, client) => client.untagResource(input as UntagResourceRequest),
  }),
  defineTool({
    name: "UpdateActiveModelVersion",
    description: "Sets the active model version for a given machine learning model.",
    method: "POST",
    path: "/#X-Amz-Target=AWSLookoutEquipmentFrontendService.UpdateActiveModelVersion",
    inputSchema: z.object({
      ModelName: nameSchema,
      ModelVersion: z.number().int().min(1).describe("Version to activate."),
    }),
    handler: (input, client) =>
      client.updateActiveModelVersion(input as UpdateActiveModelVersionRequest),
  }),
  defineTool({
    name: "UpdateInferenceScheduler",
    description: "Updates an inference scheduler.",
    method: "POST",
    path: "/#X-Amz-Target=AWSLookoutEquipmentFrontendService.UpdateInferenceScheduler",
    inputSchema: z.object({
      InferenceSchedulerName: nameSchema,
      DataDelayOffsetInMinutes: delayOffsetSchema.optional(),
      DataUploadFrequency: dataUploadFrequencySchema.optional(),
      DataInputConfiguration: inferenceInputConfigurationSchema.optional(),
      DataOutputConfiguration: inferenceOutputConfigurationSchema.optional(),
      RoleArn: arnSchema.optional(),
    }),
    handler: (input, client) =>
      client.updateInferenceScheduler(input as UpdateInferenceSchedulerRequest),
  }),
  defineTool({
    name: "UpdateLabelGroup",
    description: "Updates the label group.",
    method: "POST",
    path: "/#X-Amz-Target=AWSLookoutEquipmentFrontendService.UpdateLabelGroup",
    inputSchema: z.object({ LabelGroupName: nameSchema, FaultCodes: faultCodesSchema.optional() }),
    handler: (input, client) => client.updateLabelGroup(input as UpdateLabelGroupRequest),
  }),
];

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export async function callTool(
  name: string,
  input: JsonObject,
  client?: LookoutEquipmentClient
): Promise<unknown> {
  const tool = findTool(name);
  if (tool === undefined) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(input, client);
}

/** Lists the tools in MCP `tools/list` shape. */
export function listTools(): Array<{ name: string; description: string; inputSchema: z.ZodTypeAny }> {
  return MCP_TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
  }));
}
