import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type Artifact,
  type ArtifactContentInformation,
  type ArtifactPathList,
  type BaseEvent,
  type BatchAddOrModifyRunRequest,
  type BatchAddOrModifyRunResult,
  type BatchArtifactContentInformationResult,
  type BatchEventCommand,
  type BatchEventCommandResult,
  type BatchMetric,
  type ClientOptions,
  type CreateRun,
  type DeleteTagsCommand,
  type Experiment,
  type Metric,
  type ModifyExperiment,
  type PaginatedArtifactContentInformationList,
  type PaginatedArtifactList,
  type PaginatedExperimentList,
  type PaginatedRunList,
  type PaginatedRunMetricList,
  type QueryParams,
  type Run,
  type RunDetails,
  type RunMetric,
} from "./client";

/** Text content block returned by an MCP tool handler. */
export interface McpTextContent {
  readonly type: "text";
  readonly text: string;
}

/** Result envelope returned by an MCP tool handler. */
export interface McpToolResult {
  readonly content: readonly McpTextContent[];
  readonly isError?: boolean;
}

/** A semantic MCP tool bound to one OpenAPI operation. */
export interface McpTool<Schema extends z.ZodTypeAny = z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

/** Semantic MCP server exposing every operation of the Run History API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-machinelearningservices-runhistory-2019-09-30-swagger";
const SERVER_VERSION = "0.0.1";

const WORKSPACE_PATH =
  "/history/v1.0/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningServices/workspaces/{workspaceName}";
const EXPERIMENT_ID_PATH = `${WORKSPACE_PATH}/experimentids/{experimentId}`;
const EXPERIMENT_PATH = `${WORKSPACE_PATH}/experiments/{experimentName}`;
const RUN_PATH = `${EXPERIMENT_PATH}/runs/{runId}`;
const ARTIFACT_PATH = `${RUN_PATH}/artifacts`;

/** Identifier of an Azure subscription. */
const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("The Azure Subscribe ID");

/** Name of an Azure resource group. */
const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w.()]+$/)
  .describe("The Name of the resource group in which the workspace is located");

/** Name of a Machine Learning workspace. */
const workspaceNameSchema = z
  .string()
  .min(1)
  .max(256)
  .describe("The name of the workspace");

/** Identifier of an experiment. */
const experimentIdSchema = z.string().min(1).max(256).describe("The identifier of the experiment");

/** Name of an experiment. */
const experimentNameSchema = z.string().min(1).max(256).describe("The experiment name");

/** Identifier of a run. */
const runIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[a-zA-Z0-9][\w-]{0,255}$/)
  .describe("The identifier of the Run");

/** Identifier of a metric. */
const metricIdSchema = z.string().uuid().describe("The identifier for a Metric");

/** Optional artifact path filter. */
const artifactPathSchema = z.string().min(1).optional().describe("The Artifact Path");

/** Optional continuation token for paginated reads. */
const continuationTokenSchema = z
  .string()
  .min(1)
  .optional()
  .describe("The Continuation Token");

const stringDictionarySchema = z.record(z.string()).describe("Dictionary of string values");

const queryParamsSchema: z.ZodType<QueryParams> = z
  .object({
    continuationToken: z.string().optional().describe("The continuation token to use for getting the next set of resources"),
    filter: z.string().optional().describe("OData filter expression evaluated against each resource"),
    orderBy: z.string().optional().describe("Comma separated list of resource properties to sort by"),
    top: z.number().int().min(0).optional().describe("The maximum number of items to include in the result"),
  })
  .strict();

const workspaceInput = z
  .object({
    subscriptionId: subscriptionIdSchema.optional(),
    resourceGroupName: resourceGroupNameSchema,
    workspaceName: workspaceNameSchema,
  })
  .strict();

const experimentIdInput = z
  .object({
    subscriptionId: subscriptionIdSchema.optional(),
    resourceGroupName: resourceGroupNameSchema,
    workspaceName: workspaceNameSchema,
    experimentId: experimentIdSchema,
  })
  .strict();

const experimentInput = z
  .object({
    subscriptionId: subscriptionIdSchema.optional(),
    resourceGroupName: resourceGroupNameSchema,
    workspaceName: workspaceNameSchema,
    experimentName: experimentNameSchema,
  })
  .strict();

const runInput = z
  .object({
    subscriptionId: subscriptionIdSchema.optional(),
    resourceGroupName: resourceGroupNameSchema,
    workspaceName: workspaceNameSchema,
    experimentName: experimentNameSchema,
    runId: runIdSchema,
  })
  .strict();

const metricInput = z
  .object({
    subscriptionId: subscriptionIdSchema.optional(),
    resourceGroupName: resourceGroupNameSchema,
    workspaceName: workspaceNameSchema,
    experimentName: experimentNameSchema,
    metricId: metricIdSchema,
  })
  .strict();

const artifactQueryShape = {
  path: artifactPathSchema,
  continuationToken: continuationTokenSchema,
};

const artifactQueryInput = runInput.extend(artifactQueryShape).strict();

const experimentQueryInput = experimentInput
  .extend({
    MergeStrategyType: z
      .enum(["Default", "None", "MergeToVector"])
      .optional()
      .describe("The type of merge strategy"),
    MergeStrategyOptions: z
      .enum(["None", "ReportUnmergedMetricsValues"])
      .optional()
      .describe("Controls behavior of the merge strategy in certain cases"),
    "MergeStrategySettings.Version": z.string().optional().describe("The strategy settings version"),
    "MergeStrategySettings.SelectMetrics": z
      .enum(["SelectAll", "SelectByFirstValueSchema", "SelectByFirstValueSchemaMergeNumericValues"])
      .optional()
      .describe("Defines how to select metrics when merging them together"),
  })
  .strict();

const modifyExperimentSchema: z.ZodType<ModifyExperiment> = z
  .object({
    archive: z.boolean().optional().describe("Whether to archive the experiment"),
    description: z.string().optional().describe("The experiment description"),
    tags: stringDictionarySchema.optional(),
  })
  .strict();

const deleteTagsCommandSchema: z.ZodType<DeleteTagsCommand> = z
  .object({
    tags: z.array(z.string()).optional().describe("The requested tags list to be deleted"),
  })
  .strict();

const baseEventSchema: z.ZodType<BaseEvent> = z
  .object({
    data: z.record(z.unknown()).optional(),
    name: z.string().optional(),
    timestamp: z.string().optional().describe("ISO-8601 timestamp of the event"),
  })
  .strict();

const batchEventCommandSchema: z.ZodType<BatchEventCommand> = z
  .object({
    events: z.array(baseEventSchema).optional().describe("The events to post"),
  })
  .strict();

const createRunSchema: z.ZodType<CreateRun> = z
  .object({
    cancelUri: z.string().optional(),
    dataContainerId: z.string().optional(),
    description: z.string().optional(),
    diagnosticsUri: z.string().optional(),
    endTimeUtc: z.string().optional(),
    heartbeatEnabled: z.boolean().optional(),
    hidden: z.boolean().optional(),
    name: z.string().optional(),
    parentRunId: z.string().optional(),
    properties: stringDictionarySchema.optional(),
    runId: runIdSchema.optional(),
    runType: z.string().optional(),
    scriptName: z.string().optional(),
    startTimeUtc: z.string().optional(),
    status: z.string().optional(),
    tags: stringDictionarySchema.optional(),
    target: z.string().optional(),
  })
  .strict();

const batchAddOrModifyRunRequestSchema: z.ZodType<BatchAddOrModifyRunRequest> = z
  .object({
    runs: z.array(createRunSchema).optional().describe("The runs to add or modify"),
  })
  .strict();

const metricSchema: z.ZodType<Metric> = z
  .object({
    cells: z.array(z.record(z.unknown())).optional(),
    createdUtc: z.string().optional(),
    dataContainerId: z.string().optional(),
    dataLocation: z.string().optional(),
    description: z.string().optional(),
    label: z.string().optional(),
    metricId: z.string().optional(),
    metricType: z.string().optional(),
    name: z.string().optional(),
    numCells: z.number().int().optional(),
    schema: z
      .object({
        numProperties: z.number().int().optional(),
        properties: z
          .array(
            z
              .object({
                name: z.string().optional(),
                propertyId: z.string().optional(),
                type: z.string().optional(),
              })
              .strict()
          )
          .optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const batchMetricSchema: z.ZodType<BatchMetric> = z
  .object({
    values: z.array(metricSchema).optional().describe("The metrics to post"),
  })
  .strict();

const artifactPathListSchema: z.ZodType<ArtifactPathList> = z
  .object({
    paths: z.array(z.object({ path: z.string() }).strict()).describe("List of Artifact Paths"),
  })
  .strict();

const runChildrenQuerySchema = runInput
  .extend({
    $filter: z.string().optional().describe("Allows for filtering the collection of resources"),
    $continuationtoken: continuationTokenSchema,
    $orderby: z.array(z.string()).optional().describe("The list of resource properties to sort by"),
    $sortorder: z.enum(["Asc", "Desc"]).optional().describe("The sort order of the returned resources"),
    $top: z.number().int().min(0).optional().describe("The maximum number of items to include in the result"),
    $count: z.boolean().optional().describe("Whether to include a count of the matching resources"),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

async function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  let parsed: z.infer<Schema>;
  try {
    parsed = schema.parse(input);
  } catch (error) {
    return errorResult(error);
  }
  try {
    return textResult(await execute(parsed));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "experiments_get_by_id",
      description: "Get details of an Experiment with specific Experiment Id.",
      method: "GET",
      path: EXPERIMENT_ID_PATH,
      operationId: "Experiments_GetById",
      inputSchema: experimentIdInput,
      handler: (input) =>
        run(experimentIdInput, input, (parsed): Promise<Experiment> =>
          client.experimentsGetById({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            workspaceName: parsed.workspaceName,
            experimentId: parsed.experimentId,
          })
        ),
    },
    {
      name: "experiments_update",
      description: "Update details of an Experiment with specific Experiment Id.",
      method: "PATCH",
      path: EXPERIMENT_ID_PATH,
      operationId: "Experiments_Update",
      inputSchema: experimentIdInput.extend({ body: modifyExperimentSchema }).strict(),
      handler: (input) => {
        const schema = experimentIdInput.extend({ body: modifyExperimentSchema }).strict();
        return run(schema, input, (parsed): Promise<Experiment> =>
          client.experimentsUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              workspaceName: parsed.workspaceName,
              experimentId: parsed.experimentId,
            },
            parsed.body
          )
        );
      },
    },
    {
      name: "experiments_delete_tags",
      description: "Delete list of Tags from a specific Experiment Id.",
      method: "DELETE",
      path: `${EXPERIMENT_ID_PATH}/tags`,
      operationId: "Experiments_DeleteTags",
      inputSchema: experimentIdInput.extend({ body: deleteTagsCommandSchema }).strict(),
      handler: (input) => {
        const schema = experimentIdInput.extend({ body: deleteTagsCommandSchema }).strict();
        return run(schema, input, (parsed): Promise<Experiment> =>
          client.experimentsDeleteTags(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              workspaceName: parsed.workspaceName,
              experimentId: parsed.experimentId,
            },
            parsed.body
          )
        );
      },
    },
    {
      name: "experiments_get",
      description: "Get details of an Experiment with specific Experiment name.",
      method: "GET",
      path: EXPERIMENT_PATH,
      operationId: "Experiments_Get",
      inputSchema: experimentInput,
      handler: (input) =>
        run(experimentInput, input, (parsed): Promise<Experiment> =>
          client.experimentsGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            workspaceName: parsed.workspaceName,
            experimentName: parsed.experimentName,
          })
        ),
    },
    {
      name: "experiments_create",
      description: "Create a new Experiment.",
      method: "POST",
      path: EXPERIMENT_PATH,
      operationId: "Experiments_Create",
      inputSchema: experimentInput,
      handler: (input) =>
        run(experimentInput, input, (parsed): Promise<Experiment> =>
          client.experimentsCreate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            workspaceName: parsed.workspaceName,
            experimentName: parsed.experimentName,
          })
        ),
    },
    {
      name: "events_batch_post",
      description: "Post event data to a specific Run Id.",
      method: "POST",
      path: `${EXPERIMENT_PATH}/batch/events`,
      operationId: "Events_BatchPost",
      inputSchema: experimentInput.extend({ body: batchEventCommandSchema }).strict(),
      handler: (input) => {
        const schema = experimentInput.extend({ body: batchEventCommandSchema }).strict();
        return run(schema, input, (parsed): Promise<BatchEventCommandResult> =>
          client.eventsBatchPost(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              workspaceName: parsed.workspaceName,
              experimentName: parsed.experimentName,
            },
            parsed.body
          )
        );
      },
    },
    {
      name: "runs_batch_add_or_modify",
      description: "Add or Modify a batch of Runs for a given experiment.",
      method: "PATCH",
      path: `${EXPERIMENT_PATH}/batch/runs`,
      operationId: "Runs_BatchAddOrModify",
      inputSchema: experimentInput.extend({ body: batchAddOrModifyRunRequestSchema }).strict(),
      handler: (input) => {
        const schema = experimentInput.extend({ body: batchAddOrModifyRunRequestSchema }).strict();
        return run(schema, input, (parsed): Promise<BatchAddOrModifyRunResult> =>
          client.runsBatchAddOrModify(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              workspaceName: parsed.workspaceName,
              experimentName: parsed.experimentName,
            },
            parsed.body
          )
        );
      },
    },
    {
      name: "run_metrics_get",
      description: "Get Metric details for a specific Metric Id.",
      method: "GET",
      path: `${EXPERIMENT_PATH}/metrics/{metricId}`,
      operationId: "RunMetrics_Get",
      inputSchema: metricInput,
      handler: (input) =>
        run(metricInput, input, (parsed): Promise<RunMetric> =>
          client.runMetricsGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            workspaceName: parsed.workspaceName,
            experimentName: parsed.experimentName,
            metricId: parsed.metricId,
          })
        ),
    },
    {
      name: "run_metrics_get_by_query",
      description: "Get all Run Metrics for the specific Experiment with the specified query filters.",
      method: "POST",
      path: `${EXPERIMENT_PATH}/metrics:query`,
      operationId: "RunMetrics_GetByQuery",
      inputSchema: experimentQueryInput.extend({ body: queryParamsSchema }).strict(),
      handler: (input) => {
        const schema = experimentQueryInput.extend({ body: queryParamsSchema }).strict();
        return run(schema, input, (parsed): Promise<PaginatedRunMetricList> =>
          client.runMetricsGetByQuery(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              workspaceName: parsed.workspaceName,
              experimentName: parsed.experimentName,
            },
            parsed.body,
            {
              mergeStrategyType: parsed.MergeStrategyType,
              mergeStrategyOptions: parsed.MergeStrategyOptions,
              mergeStrategyVersion: parsed["MergeStrategySettings.Version"],
              mergeStrategySelectMetrics: parsed["MergeStrategySettings.SelectMetrics"],
            }
          )
        );
      },
    },
    {
      name: "runs_get",
      description: "Get Run details of a specific Run Id.",
      method: "GET",
      path: RUN_PATH,
      operationId: "Runs_Get",
      inputSchema: runInput,
      handler: (input) =>
        run(runInput, input, (parsed): Promise<Run> =>
          client.runsGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            workspaceName: parsed.workspaceName,
            experimentName: parsed.experimentName,
            runId: parsed.runId,
          })
        ),
    },
    {
      name: "runs_patch",
      description: "Add a new Run or Modify an existing Run.",
      method: "PATCH",
      path: RUN_PATH,
      operationId: "Runs_Patch",
      inputSchema: runInput.extend({ body: createRunSchema }).strict(),
      handler: (input) => {
        const schema = runInput.extend({ body: createRunSchema }).strict();
        return run(schema, input, (parsed): Promise<Run> =>
          client.runsPatch(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              workspaceName: parsed.workspaceName,
              experimentName: parsed.experimentName,
              runId: parsed.runId,
            },
            parsed.body
          )
        );
      },
    },
    {
      name: "run_artifacts_list_in_container",
      description: "Get Artifacts in container for a specific Run Id.",
      method: "GET",
      path: ARTIFACT_PATH,
      operationId: "RunArtifacts_ListInContainer",
      inputSchema: artifactQueryInput,
      handler: (input) =>
        run(artifactQueryInput, input, (parsed): Promise<PaginatedArtifactList> =>
          client.runArtifactsListInContainer(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              workspaceName: parsed.workspaceName,
              experimentName: parsed.experimentName,
              runId: parsed.runId,
            },
            { continuationToken: parsed.continuationToken }
          )
        ),
    },
    {
      name: "run_artifacts_get_sas_uri",
      description: "Get URI of an Artifact for a specific Run Id.",
      method: "GET",
      path: `${ARTIFACT_PATH}/artifacturi`,
      operationId: "RunArtifacts_GetSasUri",
      inputSchema: artifactQueryInput,
      handler: (input) =>
        run(artifactQueryInput, input, (parsed): Promise<string> =>
          client.runArtifactsGetSasUri(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              workspaceName: parsed.workspaceName,
              experimentName: parsed.experimentName,
              runId: parsed.runId,
            },
            { path: parsed.path }
          )
        ),
    },
    {
      name: "run_artifacts_batch_create_empty_artifacts",
      description: "Create a batch of empty Artifacts in a specific Run.",
      method: "POST",
      path: `${ARTIFACT_PATH}/batch/metadata`,
      operationId: "RunArtifacts_BatchCreateEmptyArtifacts",
      inputSchema: runInput.extend({ body: artifactPathListSchema }).strict(),
      handler: (input) => {
        const schema = runInput.extend({ body: artifactPathListSchema }).strict();
        return run(schema, input, (parsed): Promise<BatchArtifactContentInformationResult> =>
          client.runArtifactsBatchCreateEmptyArtifacts(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              workspaceName: parsed.workspaceName,
              experimentName: parsed.experimentName,
              runId: parsed.runId,
            },
            parsed.body
          )
        );
      },
    },
    {
      name: "run_artifacts_get_content_information",
      description: "Get Artifact content information for given Run Id.",
      method: "GET",
      path: `${ARTIFACT_PATH}/contentinfo`,
      operationId: "RunArtifacts_GetContentInformation",
      inputSchema: artifactQueryInput,
      handler: (input) =>
        run(artifactQueryInput, input, (parsed): Promise<ArtifactContentInformation> =>
          client.runArtifactsGetContentInformation(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              workspaceName: parsed.workspaceName,
              experimentName: parsed.experimentName,
              runId: parsed.runId,
            },
            { path: parsed.path }
          )
        ),
    },
    {
      name: "run_artifacts_get_by_id",
      description: "Get Artifact for a specific Id.",
      method: "GET",
      path: `${ARTIFACT_PATH}/metadata`,
      operationId: "RunArtifacts_GetById",
      inputSchema: artifactQueryInput,
      handler: (input) =>
        run(artifactQueryInput, input, (parsed): Promise<Artifact> =>
          client.runArtifactsGetById(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              workspaceName: parsed.workspaceName,
              experimentName: parsed.experimentName,
              runId: parsed.runId,
            },
            { path: parsed.path }
          )
        ),
    },
    {
      name: "run_artifacts_list_in_path",
      description: "Get Artifacts in the provided path for a specific Run Id.",
      method: "GET",
      path: `${ARTIFACT_PATH}/path`,
      operationId: "RunArtifacts_ListInPath",
      inputSchema: artifactQueryInput,
      handler: (input) =>
        run(artifactQueryInput, input, (parsed): Promise<PaginatedArtifactList> =>
          client.runArtifactsListInPath(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              workspaceName: parsed.workspaceName,
              experimentName: parsed.experimentName,
              runId: parsed.runId,
            },
            { path: parsed.path, continuationToken: parsed.continuationToken }
          )
        ),
    },
    {
      name: "run_artifacts_list_sas_by_prefix",
      description: "Get SAS of an Artifact in the specified path.",
      method: "GET",
      path: `${ARTIFACT_PATH}/prefix/contentinfo`,
      operationId: "RunArtifacts_ListSasByPrefix",
      inputSchema: artifactQueryInput,
      handler: (input) =>
        run(artifactQueryInput, input, (parsed): Promise<PaginatedArtifactContentInformationList> =>
          client.runArtifactsListSasByPrefix(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              workspaceName: parsed.workspaceName,
              experimentName: parsed.experimentName,
              runId: parsed.runId,
            },
            { path: parsed.path, continuationToken: parsed.continuationToken }
          )
        ),
    },
    {
      name: "run_metrics_batch_post",
      description: "Post Metrics to a specific Run Id.",
      method: "POST",
      path: `${RUN_PATH}/batch/metrics`,
      operationId: "RunMetrics_BatchPost",
      inputSchema: runInput.extend({ body: batchMetricSchema }).strict(),
      handler: (input) => {
        const schema = runInput.extend({ body: batchMetricSchema }).strict();
        return run(schema, input, async (parsed): Promise<null> => {
          await client.runMetricsBatchPost(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              workspaceName: parsed.workspaceName,
              experimentName: parsed.experimentName,
              runId: parsed.runId,
            },
            parsed.body
          );
          return null;
        });
      },
    },
    {
      name: "runs_get_child",
      description: "Get details of all child runs for the specified Run Id with the specified filters.",
      method: "GET",
      path: `${RUN_PATH}/children`,
      operationId: "Runs_GetChild",
      inputSchema: runChildrenQuerySchema,
      handler: (input) =>
        run(runChildrenQuerySchema, input, (parsed): Promise<PaginatedRunList> =>
          client.runsGetChild(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              workspaceName: parsed.workspaceName,
              experimentName: parsed.experimentName,
              runId: parsed.runId,
            },
            {
              filter: parsed.$filter,
              continuationToken: parsed.$continuationtoken,
              orderBy: parsed.$orderby,
              sortOrder: parsed.$sortorder,
              top: parsed.$top,
              count: parsed.$count,
            }
          )
        ),
    },
    {
      name: "runs_get_details",
      description: "Get Run Details for a specific Run Id.",
      method: "GET",
      path: `${RUN_PATH}/details`,
      operationId: "Runs_GetDetails",
      inputSchema: runInput,
      handler: (input) =>
        run(runInput, input, (parsed): Promise<RunDetails> =>
          client.runsGetDetails({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            workspaceName: parsed.workspaceName,
            experimentName: parsed.experimentName,
            runId: parsed.runId,
          })
        ),
    },
    {
      name: "events_post",
      description: "Post event data to a specific Run Id.",
      method: "POST",
      path: `${RUN_PATH}/events`,
      operationId: "Events_Post",
      inputSchema: runInput.extend({ body: baseEventSchema }).strict(),
      handler: (input) => {
        const schema = runInput.extend({ body: baseEventSchema }).strict();
        return run(schema, input, async (parsed): Promise<null> => {
          await client.eventsPost(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              workspaceName: parsed.workspaceName,
              experimentName: parsed.experimentName,
              runId: parsed.runId,
            },
            parsed.body
          );
          return null;
        });
      },
    },
    {
      name: "run_metrics_post",
      description: "Post a Metric to a specific Run Id.",
      method: "POST",
      path: `${RUN_PATH}/metrics`,
      operationId: "RunMetrics_Post",
      inputSchema: runInput.extend({ body: metricSchema }).strict(),
      handler: (input) => {
        const schema = runInput.extend({ body: metricSchema }).strict();
        return run(schema, input, async (parsed): Promise<null> => {
          await client.runMetricsPost(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              workspaceName: parsed.workspaceName,
              experimentName: parsed.experimentName,
              runId: parsed.runId,
            },
            parsed.body
          );
          return null;
        });
      },
    },
    {
      name: "runs_delete_tags",
      description: "Delete list of Tags from a specific Run Id.",
      method: "DELETE",
      path: `${RUN_PATH}/tags`,
      operationId: "Runs_DeleteTags",
      inputSchema: runInput.extend({ tags: z.array(z.string()).describe("The requested tags list to be deleted") }).strict(),
      handler: (input) => {
        const schema = runInput
          .extend({ tags: z.array(z.string()).describe("The requested tags list to be deleted") })
          .strict();
        return run(schema, input, (parsed): Promise<Run> =>
          client.runsDeleteTags(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              workspaceName: parsed.workspaceName,
              experimentName: parsed.experimentName,
              runId: parsed.runId,
            },
            parsed.tags
          )
        );
      },
    },
    {
      name: "runs_get_by_query",
      description: "Get all Runs for a specific Experiment with the specified query filters.",
      method: "POST",
      path: `${EXPERIMENT_PATH}/runs:query`,
      operationId: "Runs_GetByQuery",
      inputSchema: experimentInput.extend({ body: queryParamsSchema }).strict(),
      handler: (input) => {
        const schema = experimentInput.extend({ body: queryParamsSchema }).strict();
        return run(schema, input, (parsed): Promise<PaginatedRunList> =>
          client.runsGetByQuery(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              workspaceName: parsed.workspaceName,
              experimentName: parsed.experimentName,
            },
            parsed.body
          )
        );
      },
    },
    {
      name: "experiments_get_by_query",
      description: "Get all experiments in a specific workspace with the specified query filters.",
      method: "POST",
      path: `${WORKSPACE_PATH}/experiments:query`,
      operationId: "Experiments_GetByQuery",
      inputSchema: workspaceInput.extend({ body: queryParamsSchema }).strict(),
      handler: (input) => {
        const schema = workspaceInput.extend({ body: queryParamsSchema }).strict();
        return run(schema, input, (parsed): Promise<PaginatedExperimentList> =>
          client.experimentsGetByQuery(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              workspaceName: parsed.workspaceName,
            },
            parsed.body
          )
        );
      },
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
  const tools = createMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () =>
      tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
    callTool: async (name, input) => {
      const tool = tools.find((entry) => entry.name === name);
      if (!tool) {
        return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export type { ClientOptions };
