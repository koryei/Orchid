/**
 * Semantic MCP server for Amazon Personalize (2018-05-22).
 *
 * Every OpenAPI operation is exposed as exactly one MCP tool with a strict
 * Zod input schema and an executable handler wired to the zero-dependency SDK
 * client.
 */
import { z } from "zod";
import {
  PersonalizeClient,
  type JsonObject,
  type OperationId,
  type PageParams,
  type Req,
} from "./client";

const arnSchema = z
  .string()
  .max(256)
  .regex(/^arn:([a-z\d-]+):personalize:.*:.*:.+$/)
  .describe(
    "Amazon Resource Name, e.g. arn:aws:personalize:us-east-1:123456789012:dataset-group/my-group."
  );

const nameSchema = z
  .string()
  .min(1)
  .max(63)
  .regex(/^[a-zA-Z0-9][a-zA-Z0-9\-_]*/)
  .describe("Resource name, 1-63 characters starting with a letter or digit.");

const roleArnSchema = z
  .string()
  .max(256)
  .regex(/^arn:([a-z\d-]+):iam::\d{12}:role\/?[a-zA-Z_0-9+=,.@\-_/]+$/)
  .describe("ARN of an IAM service role, e.g. arn:aws:iam::123456789012:role/PersonalizeRole.");

const tagSchema = z.object({
  key: z.string().min(1).max(128).describe("Tag key."),
  value: z.string().max(256).describe("Tag value."),
});

const tagsSchema = z.array(tagSchema).max(200).describe("Tags to apply to the resource.");

const maxResultsSchema = z
  .number()
  .int()
  .min(1)
  .optional()
  .describe("Maximum number of results to return in one page.");

const nextTokenSchema = z
  .string()
  .optional()
  .describe("Pagination token returned by a previous call.");

const domainSchema = z
  .enum(["ECOMMERCE", "VIDEO_ON_DEMAND"])
  .describe("Domain of a Domain dataset group.");

const s3DataConfigSchema = z.object({
  path: z.string().max(256).describe("Amazon S3 URI, e.g. s3://bucket/folder/."),
  kmsKeyArn: z
    .string()
    .max(2048)
    .optional()
    .describe("ARN of the KMS key used to encrypt input and output files."),
});

const jobInputSchema = z
  .object({ s3DataSource: s3DataConfigSchema })
  .describe("Input configuration of the job.");

const jobOutputSchema = z
  .object({ s3DataDestination: s3DataConfigSchema })
  .describe("Output configuration of the job.");

const metricSchema = z
  .object({
    eventType: z.string().min(1).max(256).describe("Event type to track, e.g. Purchase."),
    expression: z
      .string()
      .min(1)
      .max(1000)
      .describe("Aggregation such as SUM(Items.PRICE) or SAMPLECOUNT()."),
  })
  .describe("One metric attribute of a metric attribution.");

const metricAttributionOutputSchema = z
  .object({
    roleArn: roleArnSchema,
    s3DataDestination: s3DataConfigSchema.optional(),
  })
  .describe("Output configuration of a metric attribution.");

const filterExpressionSchema = z
  .string()
  .min(1)
  .max(2500)
  .describe("Filter expression, e.g. INCLUDE ItemID WHERE Items.genre IN ($genre).");

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: PersonalizeClient) => Promise<unknown>;
}

let sharedClient: PersonalizeClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): PersonalizeClient {
  if (sharedClient === null) {
    sharedClient = new PersonalizeClient();
  }
  return sharedClient;
}

/** Request path of an operation, including the documentation fragment. */
export function toolPath(name: string): string {
  return `/#X-Amz-Target=AmazonPersonalize.${name}`;
}

/**
 * Splits validated tool input into the JSON request body and the pagination
 * query parameters, which the SDK sends as a query string.
 */
export function splitPage(input: Record<string, unknown>): {
  body: Record<string, unknown>;
  page: PageParams;
} {
  const body: Record<string, unknown> = {};
  const page: PageParams = {};
  for (const [key, value] of Object.entries(input)) {
    if (key === "maxResults") {
      if (typeof value === "number") page.maxResults = value;
      continue;
    }
    if (key === "nextToken") {
      if (typeof value === "string") page.nextToken = value;
      continue;
    }
    body[key] = value;
  }
  return { body, page };
}

function op<K extends OperationId>(
  name: K,
  description: string,
  inputSchema: z.ZodTypeAny
): McpTool {
  return {
    name,
    description,
    method: "POST",
    path: toolPath(name),
    inputSchema,
    handler: (input: unknown, client?: PersonalizeClient): Promise<unknown> => {
      const parsed = inputSchema.parse(input) as Record<string, unknown>;
      const { body, page } = splitPage(parsed);
      return (client ?? getSharedClient()).call(name, body as Req<K>, page);
    },
  };
}

const arnOnly = (label: string): z.ZodObject<{ [key: string]: z.ZodTypeAny }> =>
  z.object({ [label]: arnSchema });

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  op(
    "CreateBatchInferenceJob",
    "Creates a batch inference job that scores up to 50 million records from an Amazon S3 input file.",
    z.object({
      jobName: nameSchema,
      solutionVersionArn: arnSchema.describe("ARN of the solution version used to generate recommendations."),
      jobInput: jobInputSchema,
      jobOutput: jobOutputSchema,
      roleArn: roleArnSchema,
      filterArn: arnSchema.optional().describe("ARN of a filter applied to the batch recommendations."),
      numResults: z.number().int().optional().describe("Number of recommendations to retrieve."),
      batchInferenceJobConfig: z
        .object({ itemExplorationConfig: z.record(z.string(), z.string()).optional() })
        .optional()
        .describe("Configuration of the batch inference job."),
      tags: tagsSchema.optional(),
    })
  ),
  op(
    "CreateBatchSegmentJob",
    "Creates a batch segment job that predicts user segments for each record of an Amazon S3 input file.",
    z.object({
      jobName: nameSchema,
      solutionVersionArn: arnSchema.describe("ARN of the solution version used to generate segments."),
      jobInput: jobInputSchema,
      jobOutput: jobOutputSchema,
      roleArn: roleArnSchema,
      filterArn: arnSchema.optional().describe("ARN of a filter applied to the batch segments."),
      numResults: z
        .number()
        .int()
        .optional()
        .describe("Predicted users per input line; at most 5 million."),
      tags: tagsSchema.optional(),
    })
  ),
  op(
    "CreateCampaign",
    "Deploys a solution version as a campaign that serves recommendations.",
    z.object({
      name: nameSchema,
      solutionVersionArn: arnSchema.describe("ARN of the solution version to deploy."),
      minProvisionedTPS: z
        .number()
        .int()
        .min(1)
        .optional()
        .describe("Minimum provisioned transactions per second; defaults to 1."),
      campaignConfig: z
        .object({ itemExplorationConfig: z.record(z.string(), z.string()).optional() })
        .optional()
        .describe("Configuration of the campaign."),
      tags: tagsSchema.optional(),
    })
  ),
  op(
    "CreateDataset",
    "Creates an empty dataset and adds it to the specified dataset group.",
    z.object({
      name: nameSchema,
      schemaArn: arnSchema.describe("ARN of the schema associated with the dataset."),
      datasetGroupArn: arnSchema.describe("ARN of the dataset group that receives the dataset."),
      datasetType: z
        .string()
        .min(1)
        .max(256)
        .describe("Dataset type: Interactions, Items, Users or Event-Interactions."),
      tags: tagsSchema.optional(),
    })
  ),
  op(
    "CreateDatasetExportJob",
    "Creates a job that exports a dataset to an Amazon S3 bucket.",
    z.object({
      jobName: nameSchema,
      datasetArn: arnSchema.describe("ARN of the dataset to export."),
      roleArn: roleArnSchema,
      jobOutput: jobOutputSchema,
      ingestionMode: z
        .enum(["BULK", "PUT", "ALL"])
        .optional()
        .describe("Which imported data to export; defaults to PUT."),
      tags: tagsSchema.optional(),
    })
  ),
  op(
    "CreateDatasetGroup",
    "Creates an empty dataset group, optionally a Domain dataset group.",
    z.object({
      name: nameSchema,
      roleArn: roleArnSchema.optional(),
      kmsKeyArn: z
        .string()
        .max(2048)
        .optional()
        .describe("ARN of the KMS key used to encrypt the datasets."),
      domain: domainSchema.optional(),
      tags: tagsSchema.optional(),
    })
  ),
  op(
    "CreateDatasetImportJob",
    "Creates a job that imports training data from Amazon S3 into a dataset.",
    z.object({
      jobName: nameSchema,
      datasetArn: arnSchema.describe("ARN of the dataset that receives the imported data."),
      dataSource: z
        .object({ dataLocation: z.string().max(256).optional() })
        .describe("Amazon S3 location of the training data."),
      roleArn: roleArnSchema,
      importMode: z
        .enum(["FULL", "INCREMENTAL"])
        .optional()
        .describe("Whether to overwrite bulk data or append new records."),
      publishAttributionMetricsToS3: z
        .boolean()
        .optional()
        .describe("Whether to publish metric attribution metrics to Amazon S3."),
      tags: tagsSchema.optional(),
    })
  ),
  op(
    "CreateEventTracker",
    "Creates an event tracker and returns the tracking ID used by the events API.",
    z.object({
      name: nameSchema,
      datasetGroupArn: arnSchema.describe("ARN of the dataset group that receives the event data."),
      tags: tagsSchema.optional(),
    })
  ),
  op(
    "CreateFilter",
    "Creates a recommendation filter for a dataset group.",
    z.object({
      name: nameSchema,
      datasetGroupArn: arnSchema.describe("ARN of the dataset group the filter belongs to."),
      filterExpression: filterExpressionSchema,
      tags: tagsSchema.optional(),
    })
  ),
  op(
    "CreateMetricAttribution",
    "Creates a metric attribution that publishes reports about imported data.",
    z.object({
      name: nameSchema,
      datasetGroupArn: arnSchema.describe("ARN of the destination dataset group."),
      metrics: z.array(metricSchema).min(1).max(10).describe("Metric attributes to track."),
      metricsOutputConfig: metricAttributionOutputSchema,
    })
  ),
  op(
    "CreateRecommender",
    "Creates a recommender for a Domain dataset group use case.",
    z.object({
      name: nameSchema,
      datasetGroupArn: arnSchema.describe("ARN of the destination Domain dataset group."),
      recipeArn: arnSchema.describe("ARN of the domain use case recipe."),
      recommenderConfig: z
        .object({
          itemExplorationConfig: z.record(z.string(), z.string()).optional(),
          minRecommendationRequestsPerSecond: z.number().int().min(1).optional(),
        })
        .optional()
        .describe("Configuration of the recommender."),
      tags: tagsSchema.optional(),
    })
  ),
  op(
    "CreateSchema",
    "Creates an Avro JSON schema used by datasets.",
    z.object({
      name: nameSchema,
      schema: z
        .string()
        .min(1)
        .max(10000)
        .describe("Avro JSON schema, e.g. {\"type\":\"record\",\"name\":\"Interactions\",...}."),
      domain: domainSchema.optional(),
    })
  ),
  op(
    "CreateSolution",
    "Creates the training configuration for a solution (a trained model is a solution version).",
    z.object({
      name: nameSchema,
      datasetGroupArn: arnSchema.describe("ARN of the dataset group that provides training data."),
      recipeArn: arnSchema.optional().describe("ARN of the recipe; required unless performAutoML."),
      performHPO: z.boolean().optional().describe("Whether to run hyperparameter optimization."),
      performAutoML: z.boolean().optional().describe("Whether to let the service pick the recipe."),
      eventType: z.string().max(256).optional().describe("Event type used for training."),
      solutionConfig: z.record(z.string(), z.unknown()).optional().describe("Solution configuration."),
      tags: tagsSchema.optional(),
    })
  ),
  op(
    "CreateSolutionVersion",
    "Trains or retrains a solution, producing a new solution version.",
    z.object({
      solutionArn: arnSchema.describe("ARN of the solution containing the training configuration."),
      name: nameSchema.optional(),
      trainingMode: z
        .enum(["FULL", "UPDATE"])
        .optional()
        .describe("Full retraining or incremental update."),
      tags: tagsSchema.optional(),
    })
  ),
  op("DeleteCampaign", "Removes a campaign.", arnOnly("campaignArn")),
  op("DeleteDataset", "Deletes a dataset.", arnOnly("datasetArn")),
  op("DeleteDatasetGroup", "Deletes a dataset group.", arnOnly("datasetGroupArn")),
  op("DeleteEventTracker", "Deletes an event tracker.", arnOnly("eventTrackerArn")),
  op("DeleteFilter", "Deletes a filter.", arnOnly("filterArn")),
  op("DeleteMetricAttribution", "Deletes a metric attribution.", arnOnly("metricAttributionArn")),
  op("DeleteRecommender", "Deactivates and removes a recommender.", arnOnly("recommenderArn")),
  op("DeleteSchema", "Deletes a schema.", arnOnly("schemaArn")),
  op("DeleteSolution", "Deletes a solution and all of its versions.", arnOnly("solutionArn")),
  op("DescribeAlgorithm", "Describes an algorithm.", arnOnly("algorithmArn")),
  op(
    "DescribeBatchInferenceJob",
    "Describes a batch inference job.",
    arnOnly("batchInferenceJobArn")
  ),
  op("DescribeBatchSegmentJob", "Describes a batch segment job.", arnOnly("batchSegmentJobArn")),
  op("DescribeCampaign", "Describes a campaign including its status.", arnOnly("campaignArn")),
  op("DescribeDataset", "Describes a dataset.", arnOnly("datasetArn")),
  op(
    "DescribeDatasetExportJob",
    "Describes a dataset export job including its status.",
    arnOnly("datasetExportJobArn")
  ),
  op("DescribeDatasetGroup", "Describes a dataset group.", arnOnly("datasetGroupArn")),
  op(
    "DescribeDatasetImportJob",
    "Describes a dataset import job including its status.",
    arnOnly("datasetImportJobArn")
  ),
  op("DescribeEventTracker", "Describes an event tracker.", arnOnly("eventTrackerArn")),
  op(
    "DescribeFeatureTransformation",
    "Describes a feature transformation.",
    arnOnly("featureTransformationArn")
  ),
  op("DescribeFilter", "Describes a filter.", arnOnly("filterArn")),
  op("DescribeMetricAttribution", "Describes a metric attribution.", arnOnly("metricAttributionArn")),
  op("DescribeRecipe", "Describes a recipe.", arnOnly("recipeArn")),
  op("DescribeRecommender", "Describes a recommender including its status.", arnOnly("recommenderArn")),
  op("DescribeSchema", "Describes a schema.", arnOnly("schemaArn")),
  op("DescribeSolution", "Describes a solution.", arnOnly("solutionArn")),
  op("DescribeSolutionVersion", "Describes one version of a solution.", arnOnly("solutionVersionArn")),
  op("GetSolutionMetrics", "Gets the metrics of a solution version.", arnOnly("solutionVersionArn")),
  op(
    "ListBatchInferenceJobs",
    "Lists the batch inference jobs of a solution version.",
    z.object({
      solutionVersionArn: arnSchema.optional(),
      maxResults: maxResultsSchema,
      nextToken: nextTokenSchema,
    })
  ),
  op(
    "ListBatchSegmentJobs",
    "Lists the batch segment jobs of a solution version.",
    z.object({
      solutionVersionArn: arnSchema.optional(),
      maxResults: maxResultsSchema,
      nextToken: nextTokenSchema,
    })
  ),
  op(
    "ListCampaigns",
    "Lists campaigns, optionally for one solution.",
    z.object({
      solutionArn: arnSchema.optional(),
      maxResults: maxResultsSchema,
      nextToken: nextTokenSchema,
    })
  ),
  op(
    "ListDatasetExportJobs",
    "Lists dataset export jobs.",
    z.object({
      datasetArn: arnSchema.optional(),
      maxResults: maxResultsSchema,
      nextToken: nextTokenSchema,
    })
  ),
  op(
    "ListDatasetGroups",
    "Lists dataset groups.",
    z.object({ maxResults: maxResultsSchema, nextToken: nextTokenSchema })
  ),
  op(
    "ListDatasetImportJobs",
    "Lists dataset import jobs.",
    z.object({
      datasetArn: arnSchema.optional(),
      maxResults: maxResultsSchema,
      nextToken: nextTokenSchema,
    })
  ),
  op(
    "ListDatasets",
    "Lists the datasets of a dataset group.",
    z.object({
      datasetGroupArn: arnSchema.optional(),
      maxResults: maxResultsSchema,
      nextToken: nextTokenSchema,
    })
  ),
  op(
    "ListEventTrackers",
    "Lists event trackers.",
    z.object({
      datasetGroupArn: arnSchema.optional(),
      maxResults: maxResultsSchema,
      nextToken: nextTokenSchema,
    })
  ),
  op(
    "ListFilters",
    "Lists the filters of a dataset group.",
    z.object({
      datasetGroupArn: arnSchema.optional(),
      maxResults: maxResultsSchema,
      nextToken: nextTokenSchema,
    })
  ),
  op(
    "ListMetricAttributionMetrics",
    "Lists the metrics of a metric attribution.",
    z.object({
      metricAttributionArn: arnSchema.optional(),
      maxResults: maxResultsSchema,
      nextToken: nextTokenSchema,
    })
  ),
  op(
    "ListMetricAttributions",
    "Lists metric attributions.",
    z.object({
      datasetGroupArn: arnSchema.optional(),
      maxResults: maxResultsSchema,
      nextToken: nextTokenSchema,
    })
  ),
  op(
    "ListRecipes",
    "Lists available recipes.",
    z.object({
      recipeProvider: z.enum(["SERVICE"]).optional().describe("Recipe provider; defaults to SERVICE."),
      domain: domainSchema.optional(),
      maxResults: maxResultsSchema,
      nextToken: nextTokenSchema,
    })
  ),
  op(
    "ListRecommenders",
    "Lists recommenders.",
    z.object({
      datasetGroupArn: arnSchema.optional(),
      maxResults: maxResultsSchema,
      nextToken: nextTokenSchema,
    })
  ),
  op(
    "ListSchemas",
    "Lists schemas.",
    z.object({ maxResults: maxResultsSchema, nextToken: nextTokenSchema })
  ),
  op(
    "ListSolutionVersions",
    "Lists the versions of a solution.",
    z.object({
      solutionArn: arnSchema.optional(),
      maxResults: maxResultsSchema,
      nextToken: nextTokenSchema,
    })
  ),
  op(
    "ListSolutions",
    "Lists solutions.",
    z.object({
      datasetGroupArn: arnSchema.optional(),
      maxResults: maxResultsSchema,
      nextToken: nextTokenSchema,
    })
  ),
  op("ListTagsForResource", "Lists the tags attached to a resource.", arnOnly("resourceArn")),
  op("StartRecommender", "Starts an INACTIVE recommender.", arnOnly("recommenderArn")),
  op("StopRecommender", "Stops an ACTIVE recommender.", arnOnly("recommenderArn")),
  op(
    "StopSolutionVersionCreation",
    "Stops creating a solution version that is pending or in progress.",
    arnOnly("solutionVersionArn")
  ),
  op(
    "TagResource",
    "Adds tags to a resource.",
    z.object({ resourceArn: arnSchema, tags: tagsSchema })
  ),
  op(
    "UntagResource",
    "Removes tags from a resource.",
    z.object({
      resourceArn: arnSchema,
      tagKeys: z.array(z.string().min(1).max(128)).max(200).describe("Tag keys to remove."),
    })
  ),
  op(
    "UpdateCampaign",
    "Updates a campaign by deploying a new solution version or changing minProvisionedTPS.",
    z.object({
      campaignArn: arnSchema,
      solutionVersionArn: arnSchema.optional(),
      minProvisionedTPS: z.number().int().min(1).optional(),
      campaignConfig: z
        .object({ itemExplorationConfig: z.record(z.string(), z.string()).optional() })
        .optional(),
    })
  ),
  op(
    "UpdateDataset",
    "Replaces a dataset's schema with a new or existing one.",
    z.object({ datasetArn: arnSchema, schemaArn: arnSchema })
  ),
  op(
    "UpdateMetricAttribution",
    "Updates a metric attribution.",
    z.object({
      metricAttributionArn: arnSchema.optional(),
      addMetrics: z.array(metricSchema).max(10).optional(),
      removeMetrics: z.array(z.string().min(1).max(256)).max(10).optional(),
      metricsOutputConfig: metricAttributionOutputSchema.optional(),
    })
  ),
  op(
    "UpdateRecommender",
    "Updates the configuration of a recommender.",
    z.object({
      recommenderArn: arnSchema,
      recommenderConfig: z
        .object({
          itemExplorationConfig: z.record(z.string(), z.string()).optional(),
          minRecommendationRequestsPerSecond: z.number().int().min(1).optional(),
        })
        .describe("New configuration of the recommender."),
    })
  ),
];

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export async function callTool(
  name: string,
  input: JsonObject,
  client?: PersonalizeClient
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
