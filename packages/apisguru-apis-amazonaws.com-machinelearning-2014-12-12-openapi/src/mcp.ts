/**
 * Semantic MCP server for Amazon Machine Learning (2014-12-12).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  MachineLearningClient,
  SERVICE_TARGET_PREFIX,
  type AddTagsInput,
  type CreateBatchPredictionInput,
  type CreateDataSourceFromRDSInput,
  type CreateDataSourceFromRedshiftInput,
  type CreateDataSourceFromS3Input,
  type CreateEvaluationInput,
  type CreateMLModelInput,
  type CreateRealtimeEndpointInput,
  type DeleteBatchPredictionInput,
  type DeleteDataSourceInput,
  type DeleteEvaluationInput,
  type DeleteMLModelInput,
  type DeleteRealtimeEndpointInput,
  type DeleteTagsInput,
  type DescribeBatchPredictionsInput,
  type DescribeDataSourcesInput,
  type DescribeEvaluationsInput,
  type DescribeMLModelsInput,
  type DescribeTagsInput,
  type GetBatchPredictionInput,
  type GetDataSourceInput,
  type GetEvaluationInput,
  type GetMLModelInput,
  type JsonObject,
  type PredictInput,
  type UpdateBatchPredictionInput,
  type UpdateDataSourceInput,
  type UpdateEvaluationInput,
  type UpdateMLModelInput,
} from "./client";
import { assertNoPrototypePollution } from "./security";

/** Identifier of an Amazon ML entity. */
const entityIdSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[a-zA-Z0-9_.-]+$/)
  .describe("Entity ID assigned to an Amazon ML resource, e.g. exampleModelId.");

/** Name or description of an Amazon ML resource. */
const entityNameSchema = z
  .string()
  .max(1024)
  .describe("Human readable name or description of an Amazon ML resource.");

/** Amazon S3 location such as `s3://bucket/prefix`. */
const s3UrlSchema = z
  .string()
  .max(2048)
  .regex(/^s3:\/\/([^/]+)(\/.*)?$/)
  .describe("Amazon S3 URL of a data file, bucket or directory.");

/** Amazon Resource Name of an IAM role assumed by Amazon ML. */
const roleArnSchema = z
  .string()
  .min(1)
  .max(110)
  .describe("ARN of the AWS IAM role assumed by Amazon ML, e.g. arn:aws:iam::123456789012:role/ml.");

/** Type of the ML object being tagged. */
const taggableResourceTypeSchema = z
  .enum(["BatchPrediction", "DataSource", "Evaluation", "MLModel"])
  .describe("Type of the ML object the tags belong to.");

/** Tag key accepted by Amazon ML. */
const tagKeySchema = z
  .string()
  .min(1)
  .max(128)
  .regex(/^([\p{L}\p{Z}\p{N}_.:/=+\-@]*)$/u)
  .describe("Unique tag key; unicode letters, digits, spaces and _.:/=+-@ are allowed.");

/** Tag value accepted by Amazon ML. */
const tagValueSchema = z
  .string()
  .max(256)
  .regex(/^([\p{L}\p{Z}\p{N}_.:/=+\-@]*)$/u)
  .describe("Optional tag value; unicode letters, digits, spaces and _.:/=+-@ are allowed.");

const tagSchema = z
  .object({ Key: tagKeySchema, Value: tagValueSchema.optional() })
  .describe("A custom key-value pair associated with an ML object.");

const tagListSchema = z
  .array(tagSchema)
  .max(100)
  .describe("One or more tags, at most 100 per ML object.");

const tagKeyListSchema = z
  .array(tagKeySchema)
  .max(100)
  .describe("Keys of the tags to delete.");

const pageLimitSchema = z
  .number()
  .int()
  .min(1)
  .max(100)
  .describe("Number of items to return in one page, 1 through 100.");

const nextTokenSchema = z
  .string()
  .max(1024)
  .describe("Pagination token returned by a previous describe call.");

const comparatorValueSchema = z
  .string()
  .max(1024)
  .describe("Reference value used by the matching filter operator.");

const sortOrderSchema = z
  .enum(["asc", "dsc"])
  .describe("Sort order of the results: asc for A-Z, dsc for Z-A.");

const entityStatusSchema = z
  .enum(["PENDING", "INPROGRESS", "FAILED", "COMPLETED", "DELETED"])
  .describe("Lifecycle status of an Amazon ML entity.");

const mlModelTypeSchema = z
  .enum(["REGRESSION", "BINARY", "MULTICLASS"])
  .describe("Category of supervised learning addressed by the model.");

const scoreThresholdSchema = z
  .number()
  .describe("Boundary between a positive and a negative binary prediction.");

const epochTimeSchema = z.string().describe("Timestamp expressed in epoch time.");

const verboseSchema = z
  .boolean()
  .describe("Return the exhaustive (verbose) representation when true.");

const dataRearrangementSchema = z
  .string()
  .max(4096)
  .describe('JSON string such as {"splitting":{"percentBegin":0,"percentEnd":70}}.');

const dataSchemaSchema = z
  .string()
  .max(131071)
  .describe("JSON string describing the observation data schema.");

const rdsDatabaseSchema = z
  .object({
    InstanceIdentifier: z
      .string()
      .min(1)
      .max(63)
      .regex(/^[a-z0-9-]+$/)
      .describe("Identifier of the Amazon RDS DB instance."),
    DatabaseName: z.string().min(1).max(64).describe("Name of the database hosted on RDS."),
  })
  .describe("Database details of an Amazon RDS instance.");

const rdsDatabaseCredentialsSchema = z
  .object({
    Username: z.string().min(1).max(128).describe("User able to run the SQL query."),
    Password: z.string().min(8).max(128).describe("Password of that user."),
  })
  .describe("Credentials used to connect to an Amazon RDS instance.");

const rdsDataSpecSchema = z
  .object({
    DatabaseInformation: rdsDatabaseSchema,
    SelectSqlQuery: z
      .string()
      .min(1)
      .max(16777216)
      .describe("SQL query retrieving the observation data."),
    DatabaseCredentials: rdsDatabaseCredentialsSchema,
    S3StagingLocation: s3UrlSchema.describe("Amazon S3 location used to stage the RDS data."),
    DataRearrangement: dataRearrangementSchema.optional(),
    DataSchema: dataSchemaSchema.optional(),
    DataSchemaUri: s3UrlSchema.optional(),
    ResourceRole: z
      .string()
      .min(1)
      .max(64)
      .describe("DataPipelineDefaultResourceRole assumed by the EC2 instance."),
    ServiceRole: z
      .string()
      .min(1)
      .max(64)
      .describe("DataPipelineDefaultRole assumed by AWS Data Pipeline."),
    SubnetId: z.string().min(1).max(255).describe("Subnet used to reach a VPC-based RDS instance."),
    SecurityGroupIds: z
      .array(z.string().min(1).max(255))
      .describe("Security groups granting access to the RDS instance."),
  })
  .describe("Data specification of an Amazon RDS DataSource.");

const redshiftDatabaseSchema = z
  .object({
    DatabaseName: z
      .string()
      .min(1)
      .max(64)
      .regex(/^[a-z0-9]+$/)
      .describe("Name of the database hosted on the Amazon Redshift cluster."),
    ClusterIdentifier: z
      .string()
      .min(1)
      .max(63)
      .regex(/^[a-z0-9-]+$/)
      .describe("Identifier of the Amazon Redshift cluster."),
  })
  .describe("Database details required to connect to Amazon Redshift.");

const redshiftDatabaseCredentialsSchema = z
  .object({
    Username: z.string().min(1).max(128).describe("Redshift user able to run the SQL query."),
    Password: z.string().min(8).max(64).describe("Password of that Redshift user."),
  })
  .describe("Credentials used to connect to an Amazon Redshift cluster.");

const redshiftDataSpecSchema = z
  .object({
    DatabaseInformation: redshiftDatabaseSchema,
    SelectSqlQuery: z
      .string()
      .min(1)
      .max(16777216)
      .describe("SQL query executed on the Amazon Redshift cluster."),
    DatabaseCredentials: redshiftDatabaseCredentialsSchema,
    S3StagingLocation: s3UrlSchema.describe("Amazon S3 location staging the query result set."),
    DataRearrangement: dataRearrangementSchema.optional(),
    DataSchema: dataSchemaSchema.optional(),
    DataSchemaUri: s3UrlSchema.optional(),
  })
  .describe("Data specification of an Amazon Redshift DataSource.");

const s3DataSpecSchema = z
  .object({
    DataLocationS3: s3UrlSchema.describe("Amazon S3 location of the observation data."),
    DataRearrangement: dataRearrangementSchema.optional(),
    DataSchema: dataSchemaSchema.optional(),
    DataSchemaLocationS3: s3UrlSchema.optional(),
  })
  .describe("Data specification of an Amazon S3 DataSource.");

/** Maximum number of entries accepted in a free-form string map. */
const MAX_MAP_ENTRIES = 1000;

const trainingParametersSchema = z
  .record(z.string().max(256))
  .refine((value) => Object.keys(value).length <= MAX_MAP_ENTRIES, {
    message: "Too many training parameters",
  })
  .describe("Training parameters such as sgd.maxPasses or sgd.shuffleType.");

const observationRecordSchema = z
  .record(z.string().max(1024))
  .refine((value) => Object.keys(value).length <= MAX_MAP_ENTRIES, {
    message: "Too many observation variables",
  })
  .describe("Observation to predict: a map of variable name to value.");

const batchPredictionFilterSchema = z
  .enum(["CreatedAt", "LastUpdatedAt", "Status", "Name", "IAMUser", "MLModelId", "DataSourceId", "DataURI"])
  .describe("Variable used to filter the list of batch predictions.");

const dataSourceFilterSchema = z
  .enum(["CreatedAt", "LastUpdatedAt", "Status", "Name", "DataLocationS3", "IAMUser"])
  .describe("Variable used to filter the list of data sources.");

const evaluationFilterSchema = z
  .enum(["CreatedAt", "LastUpdatedAt", "Status", "Name", "IAMUser", "MLModelId", "DataSourceId", "DataURI"])
  .describe("Variable used to filter the list of evaluations.");

const mlModelFilterSchema = z
  .enum([
    "CreatedAt",
    "LastUpdatedAt",
    "Status",
    "Name",
    "IAMUser",
    "TrainingDataSourceId",
    "RealtimeEndpointStatus",
    "MLModelType",
    "Algorithm",
    "TrainingDataURI",
  ])
  .describe("Variable used to filter the list of models.");

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: MachineLearningClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: MachineLearningClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (input: z.infer<S>, client: MachineLearningClient) => Promise<unknown>;
}

let sharedClient: MachineLearningClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): MachineLearningClient {
  if (sharedClient === null) {
    sharedClient = new MachineLearningClient();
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
    handler: (input: unknown, client?: MachineLearningClient): Promise<unknown> => {
      assertNoPrototypePollution(input);
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      const active = client ?? getSharedClient();
      return spec.handler(parsed, active);
    },
  };
}

function targetPath(name: string): string {
  return `/#X-Amz-Target=${SERVICE_TARGET_PREFIX}.${name}`;
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "AddTags",
    description: "Adds one or more tags to an ML object, up to a limit of ten.",
    method: "POST",
    path: targetPath("AddTags"),
    inputSchema: z.object({
      Tags: tagListSchema,
      ResourceId: entityIdSchema.describe("ID of the ML object to tag."),
      ResourceType: taggableResourceTypeSchema,
    }),
    handler: (input, client) => {
      const body: AddTagsInput = { Tags: input.Tags, ResourceId: input.ResourceId, ResourceType: input.ResourceType };
      return client.addTags(body);
    },
  }),
  defineTool({
    name: "CreateBatchPrediction",
    description: "Generates predictions for a group of observations referenced by a data source.",
    method: "POST",
    path: targetPath("CreateBatchPrediction"),
    inputSchema: z.object({
      BatchPredictionId: entityIdSchema.describe("User-supplied ID of the batch prediction."),
      BatchPredictionName: entityNameSchema.optional(),
      MLModelId: entityIdSchema.describe("ID of the model that generates the predictions."),
      BatchPredictionDataSourceId: entityIdSchema.describe("ID of the data source to predict."),
      OutputUri: s3UrlSchema.describe("Amazon S3 location receiving the prediction results."),
    }),
    handler: (input, client): Promise<unknown> => client.createBatchPrediction(input as CreateBatchPredictionInput),
  }),
  defineTool({
    name: "CreateDataSourceFromRDS",
    description: "Creates a DataSource object from an Amazon Relational Database Service database.",
    method: "POST",
    path: targetPath("CreateDataSourceFromRDS"),
    inputSchema: z.object({
      DataSourceId: entityIdSchema.describe("User-supplied ID of the data source."),
      DataSourceName: entityNameSchema.optional(),
      RDSData: rdsDataSpecSchema,
      RoleARN: roleArnSchema,
      ComputeStatistics: z
        .boolean()
        .optional()
        .describe("Compute statistics from the observation data; required for training."),
    }),
    handler: (input, client): Promise<unknown> =>
      client.createDataSourceFromRDS(input as CreateDataSourceFromRDSInput),
  }),
  defineTool({
    name: "CreateDataSourceFromRedshift",
    description: "Creates a DataSource object from a database hosted on an Amazon Redshift cluster.",
    method: "POST",
    path: targetPath("CreateDataSourceFromRedshift"),
    inputSchema: z.object({
      DataSourceId: entityIdSchema.describe("User-supplied ID of the data source."),
      DataSourceName: entityNameSchema.optional(),
      DataSpec: redshiftDataSpecSchema,
      RoleARN: roleArnSchema,
      ComputeStatistics: z
        .boolean()
        .optional()
        .describe("Compute statistics from the observation data; required for training."),
    }),
    handler: (input, client): Promise<unknown> =>
      client.createDataSourceFromRedshift(input as CreateDataSourceFromRedshiftInput),
  }),
  defineTool({
    name: "CreateDataSourceFromS3",
    description: "Creates a DataSource object from observation data stored in Amazon S3.",
    method: "POST",
    path: targetPath("CreateDataSourceFromS3"),
    inputSchema: z.object({
      DataSourceId: entityIdSchema.describe("User-supplied ID of the data source."),
      DataSourceName: entityNameSchema.optional(),
      DataSpec: s3DataSpecSchema,
      ComputeStatistics: z
        .boolean()
        .optional()
        .describe("Compute statistics from the observation data; required for training."),
    }),
    handler: (input, client): Promise<unknown> =>
      client.createDataSourceFromS3(input as CreateDataSourceFromS3Input),
  }),
  defineTool({
    name: "CreateEvaluation",
    description: "Creates a new evaluation of a model against a data source.",
    method: "POST",
    path: targetPath("CreateEvaluation"),
    inputSchema: z.object({
      EvaluationId: entityIdSchema.describe("User-supplied ID of the evaluation."),
      EvaluationName: entityNameSchema.optional(),
      MLModelId: entityIdSchema.describe("ID of the model to evaluate."),
      EvaluationDataSourceId: entityIdSchema.describe("ID of the data source used to evaluate."),
    }),
    handler: (input, client): Promise<unknown> => client.createEvaluation(input as CreateEvaluationInput),
  }),
  defineTool({
    name: "CreateMLModel",
    description: "Creates a new model using a data source and a recipe as information sources.",
    method: "POST",
    path: targetPath("CreateMLModel"),
    inputSchema: z.object({
      MLModelId: entityIdSchema.describe("User-supplied ID of the model."),
      MLModelName: entityNameSchema.optional(),
      MLModelType: mlModelTypeSchema,
      Parameters: trainingParametersSchema.optional(),
      TrainingDataSourceId: entityIdSchema.describe("ID of the training data source."),
      Recipe: z.string().max(131071).optional().describe("Recipe describing the training data."),
      RecipeUri: s3UrlSchema.optional().describe("Amazon S3 location of the recipe."),
    }),
    handler: (input, client): Promise<unknown> => client.createMLModel(input as CreateMLModelInput),
  }),
  defineTool({
    name: "CreateRealtimeEndpoint",
    description: "Creates a real-time endpoint for a model and returns its endpoint information.",
    method: "POST",
    path: targetPath("CreateRealtimeEndpoint"),
    inputSchema: z.object({ MLModelId: entityIdSchema.describe("ID of the model.") }),
    handler: (input, client): Promise<unknown> =>
      client.createRealtimeEndpoint(input as CreateRealtimeEndpointInput),
  }),
  defineTool({
    name: "DeleteBatchPrediction",
    description: "Assigns the DELETED status to a batch prediction, rendering it unusable.",
    method: "POST",
    path: targetPath("DeleteBatchPrediction"),
    inputSchema: z.object({ BatchPredictionId: entityIdSchema.describe("ID of the batch prediction.") }),
    handler: (input, client): Promise<unknown> =>
      client.deleteBatchPrediction(input as DeleteBatchPredictionInput),
  }),
  defineTool({
    name: "DeleteDataSource",
    description: "Assigns the DELETED status to a data source, rendering it unusable.",
    method: "POST",
    path: targetPath("DeleteDataSource"),
    inputSchema: z.object({ DataSourceId: entityIdSchema.describe("ID of the data source.") }),
    handler: (input, client): Promise<unknown> => client.deleteDataSource(input as DeleteDataSourceInput),
  }),
  defineTool({
    name: "DeleteEvaluation",
    description: "Assigns the DELETED status to an evaluation, rendering it unusable.",
    method: "POST",
    path: targetPath("DeleteEvaluation"),
    inputSchema: z.object({ EvaluationId: entityIdSchema.describe("ID of the evaluation.") }),
    handler: (input, client): Promise<unknown> => client.deleteEvaluation(input as DeleteEvaluationInput),
  }),
  defineTool({
    name: "DeleteMLModel",
    description: "Assigns the DELETED status to a model, rendering it unusable.",
    method: "POST",
    path: targetPath("DeleteMLModel"),
    inputSchema: z.object({ MLModelId: entityIdSchema.describe("ID of the model.") }),
    handler: (input, client): Promise<unknown> => client.deleteMLModel(input as DeleteMLModelInput),
  }),
  defineTool({
    name: "DeleteRealtimeEndpoint",
    description: "Deletes the real-time endpoint of a model.",
    method: "POST",
    path: targetPath("DeleteRealtimeEndpoint"),
    inputSchema: z.object({ MLModelId: entityIdSchema.describe("ID of the model.") }),
    handler: (input, client): Promise<unknown> =>
      client.deleteRealtimeEndpoint(input as DeleteRealtimeEndpointInput),
  }),
  defineTool({
    name: "DeleteTags",
    description: "Deletes the specified tags associated with an ML object.",
    method: "POST",
    path: targetPath("DeleteTags"),
    inputSchema: z.object({
      TagKeys: tagKeyListSchema,
      ResourceId: entityIdSchema.describe("ID of the tagged ML object."),
      ResourceType: taggableResourceTypeSchema,
    }),
    handler: (input, client): Promise<unknown> => client.deleteTags(input as DeleteTagsInput),
  }),
  defineTool({
    name: "DescribeBatchPredictions",
    description: "Returns the batch predictions that match the search criteria in the request.",
    method: "POST",
    path: targetPath("DescribeBatchPredictions"),
    inputSchema: z.object({
      FilterVariable: batchPredictionFilterSchema.optional(),
      EQ: comparatorValueSchema.optional(),
      GT: comparatorValueSchema.optional(),
      LT: comparatorValueSchema.optional(),
      GE: comparatorValueSchema.optional(),
      LE: comparatorValueSchema.optional(),
      NE: comparatorValueSchema.optional(),
      Prefix: comparatorValueSchema.optional(),
      SortOrder: sortOrderSchema.optional(),
      NextToken: nextTokenSchema.optional(),
      Limit: pageLimitSchema.optional(),
    }),
    handler: (input, client): Promise<unknown> =>
      client.describeBatchPredictions(input as DescribeBatchPredictionsInput),
  }),
  defineTool({
    name: "DescribeDataSources",
    description: "Returns the data sources that match the search criteria in the request.",
    method: "POST",
    path: targetPath("DescribeDataSources"),
    inputSchema: z.object({
      FilterVariable: dataSourceFilterSchema.optional(),
      EQ: comparatorValueSchema.optional(),
      GT: comparatorValueSchema.optional(),
      LT: comparatorValueSchema.optional(),
      GE: comparatorValueSchema.optional(),
      LE: comparatorValueSchema.optional(),
      NE: comparatorValueSchema.optional(),
      Prefix: comparatorValueSchema.optional(),
      SortOrder: sortOrderSchema.optional(),
      NextToken: nextTokenSchema.optional(),
      Limit: pageLimitSchema.optional(),
    }),
    handler: (input, client): Promise<unknown> =>
      client.describeDataSources(input as DescribeDataSourcesInput),
  }),
  defineTool({
    name: "DescribeEvaluations",
    description: "Returns the evaluations that match the search criteria in the request.",
    method: "POST",
    path: targetPath("DescribeEvaluations"),
    inputSchema: z.object({
      FilterVariable: evaluationFilterSchema.optional(),
      EQ: comparatorValueSchema.optional(),
      GT: comparatorValueSchema.optional(),
      LT: comparatorValueSchema.optional(),
      GE: comparatorValueSchema.optional(),
      LE: comparatorValueSchema.optional(),
      NE: comparatorValueSchema.optional(),
      Prefix: comparatorValueSchema.optional(),
      SortOrder: sortOrderSchema.optional(),
      NextToken: nextTokenSchema.optional(),
      Limit: pageLimitSchema.optional(),
    }),
    handler: (input, client): Promise<unknown> =>
      client.describeEvaluations(input as DescribeEvaluationsInput),
  }),
  defineTool({
    name: "DescribeMLModels",
    description: "Returns the models that match the search criteria in the request.",
    method: "POST",
    path: targetPath("DescribeMLModels"),
    inputSchema: z.object({
      FilterVariable: mlModelFilterSchema.optional(),
      EQ: comparatorValueSchema.optional(),
      GT: comparatorValueSchema.optional(),
      LT: comparatorValueSchema.optional(),
      GE: comparatorValueSchema.optional(),
      LE: comparatorValueSchema.optional(),
      NE: comparatorValueSchema.optional(),
      Prefix: comparatorValueSchema.optional(),
      SortOrder: sortOrderSchema.optional(),
      NextToken: nextTokenSchema.optional(),
      Limit: pageLimitSchema.optional(),
    }),
    handler: (input, client): Promise<unknown> => client.describeMLModels(input as DescribeMLModelsInput),
  }),
  defineTool({
    name: "DescribeTags",
    description: "Describes one or more of the tags for an Amazon ML object.",
    method: "POST",
    path: targetPath("DescribeTags"),
    inputSchema: z.object({
      ResourceId: entityIdSchema.describe("ID of the ML object."),
      ResourceType: taggableResourceTypeSchema,
    }),
    handler: (input, client): Promise<unknown> => client.describeTags(input as DescribeTagsInput),
  }),
  defineTool({
    name: "GetBatchPrediction",
    description: "Returns detailed metadata, status and data file information of a batch prediction.",
    method: "POST",
    path: targetPath("GetBatchPrediction"),
    inputSchema: z.object({ BatchPredictionId: entityIdSchema.describe("ID of the batch prediction.") }),
    handler: (input, client): Promise<unknown> =>
      client.getBatchPrediction(input as GetBatchPredictionInput),
  }),
  defineTool({
    name: "GetDataSource",
    description: "Returns metadata, data file information and status of a data source.",
    method: "POST",
    path: targetPath("GetDataSource"),
    inputSchema: z.object({
      DataSourceId: entityIdSchema.describe("ID of the data source."),
      Verbose: verboseSchema.optional(),
    }),
    handler: (input, client): Promise<unknown> => client.getDataSource(input as GetDataSourceInput),
  }),
  defineTool({
    name: "GetEvaluation",
    description: "Returns metadata and the current status of an evaluation.",
    method: "POST",
    path: targetPath("GetEvaluation"),
    inputSchema: z.object({ EvaluationId: entityIdSchema.describe("ID of the evaluation.") }),
    handler: (input, client): Promise<unknown> => client.getEvaluation(input as GetEvaluationInput),
  }),
  defineTool({
    name: "GetMLModel",
    description: "Returns detailed metadata, data source information and status of a model.",
    method: "POST",
    path: targetPath("GetMLModel"),
    inputSchema: z.object({
      MLModelId: entityIdSchema.describe("ID of the model."),
      Verbose: verboseSchema.optional(),
    }),
    handler: (input, client): Promise<unknown> => client.getMLModel(input as GetMLModelInput),
  }),
  defineTool({
    name: "Predict",
    description: "Generates a prediction for an observation using the specified model.",
    method: "POST",
    path: targetPath("Predict"),
    inputSchema: z.object({
      MLModelId: entityIdSchema.describe("Unique identifier of the model."),
      Record: observationRecordSchema,
      PredictEndpoint: z
        .string()
        .max(2048)
        .regex(/^https:\/\/[a-zA-Z0-9-.]*\.amazon(aws)?\.com[/]?$/)
        .describe("Real-time endpoint URL that serves the prediction request."),
    }),
    handler: (input, client): Promise<unknown> => client.predict(input as PredictInput),
  }),
  defineTool({
    name: "UpdateBatchPrediction",
    description: "Updates the name of a batch prediction.",
    method: "POST",
    path: targetPath("UpdateBatchPrediction"),
    inputSchema: z.object({
      BatchPredictionId: entityIdSchema.describe("ID of the batch prediction."),
      BatchPredictionName: entityNameSchema.describe("New name or description."),
    }),
    handler: (input, client): Promise<unknown> =>
      client.updateBatchPrediction(input as UpdateBatchPredictionInput),
  }),
  defineTool({
    name: "UpdateDataSource",
    description: "Updates the name of a data source.",
    method: "POST",
    path: targetPath("UpdateDataSource"),
    inputSchema: z.object({
      DataSourceId: entityIdSchema.describe("ID of the data source."),
      DataSourceName: entityNameSchema.describe("New name or description."),
    }),
    handler: (input, client): Promise<unknown> => client.updateDataSource(input as UpdateDataSourceInput),
  }),
  defineTool({
    name: "UpdateEvaluation",
    description: "Updates the name of an evaluation.",
    method: "POST",
    path: targetPath("UpdateEvaluation"),
    inputSchema: z.object({
      EvaluationId: entityIdSchema.describe("ID of the evaluation."),
      EvaluationName: entityNameSchema.describe("New name or description."),
    }),
    handler: (input, client): Promise<unknown> => client.updateEvaluation(input as UpdateEvaluationInput),
  }),
  defineTool({
    name: "UpdateMLModel",
    description: "Updates the name and the score threshold of a model.",
    method: "POST",
    path: targetPath("UpdateMLModel"),
    inputSchema: z.object({
      MLModelId: entityIdSchema.describe("ID of the model."),
      MLModelName: entityNameSchema.optional(),
      ScoreThreshold: scoreThresholdSchema.optional(),
    }),
    handler: (input, client): Promise<unknown> => client.updateMLModel(input as UpdateMLModelInput),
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
  client?: MachineLearningClient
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
