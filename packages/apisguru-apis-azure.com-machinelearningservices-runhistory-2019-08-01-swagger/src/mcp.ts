import { z } from "zod";
import {
  ApiError,
  RunHistoryClient,
  type Artifact,
  type ArtifactContentInformation,
  type ArtifactPathList,
  type BatchAddOrModifyRunRequest,
  type BatchAddOrModifyRunResult,
  type BatchArtifactContentInformationResult,
  type BatchEventCommand,
  type BatchEventCommandResult,
  type BatchMetric,
  type BaseEvent,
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

const SERVER_NAME = "apisguru-apis-azure.com-machinelearningservices-runhistory-2019-08-01-swagger";
const SERVER_VERSION = "0.0.1";

const WORKSPACE_ROOT =
  "/history/v1.0/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}" +
  "/providers/Microsoft.MachineLearningServices/workspaces/{workspaceName}";
const EXPERIMENT_ROOT = `${WORKSPACE_ROOT}/experiments/{experimentName}`;
const RUN_ROOT = `${EXPERIMENT_ROOT}/runs/{runId}`;
const ARTIFACT_ROOT = `${RUN_ROOT}/artifacts`;

const stringMapSchema = z.record(z.string()).describe("A string dictionary.");

const scopeShape = {
  subscriptionId: z.string().min(1).describe("The Azure Subscription ID."),
  resourceGroupName: z.string().min(1).describe("The resource group holding the workspace."),
  workspaceName: z.string().min(1).describe("The name of the Machine Learning workspace."),
};

const experimentNameSchema = z.string().min(1).describe("The experiment name.");
const runIdSchema = z.string().min(1).describe("The identifier of the Run.");
const continuationTokenSchema = z.string().optional().describe("The continuation token.");
const artifactPathSchema = z.string().optional().describe("The Artifact path.");

const experimentSchema = z
  .object({
    archivedTime: z.string().optional(),
    createdUtc: z.string().optional(),
    description: z.string().optional(),
    experimentId: z.string().optional(),
    latestCreatedRunCreatedUtc: z.string().optional(),
    latestCreatedRunId: z.string().optional(),
    name: z.string().optional(),
    tags: stringMapSchema.optional(),
  })
  .strict();

const modifyExperimentSchema: z.ZodType<ModifyExperiment> = z
  .object({
    archive: z.boolean().optional().describe("Whether the experiment should be archived."),
    description: z.string().optional().describe("The updated description."),
    tags: stringMapSchema.optional(),
  })
  .strict();

const deleteTagsSchema: z.ZodType<DeleteTagsCommand> = z
  .object({ tags: z.array(z.string()).optional().describe("The tags to delete.") })
  .strict();

const baseEventSchema: z.ZodType<BaseEvent> = z
  .object({
    data: z.record(z.unknown()).optional().describe("The event payload."),
    name: z.string().optional().describe("The event name."),
    timestamp: z.string().optional().describe("The event timestamp (ISO-8601)."),
  })
  .strict();

const batchEventCommandSchema: z.ZodType<BatchEventCommand> = z
  .object({ events: z.array(baseEventSchema).optional().describe("The batch of events.") })
  .strict();

const createRunSchema: z.ZodType<CreateRun> = z
  .object({
    cancelUri: z.string().optional(),
    createdFrom: z
      .object({
        location: z.string().optional(),
        locationType: z.literal("ArtifactId").optional(),
        type: z.literal("Notebook").optional(),
      })
      .strict()
      .optional(),
    dataContainerId: z.string().optional(),
    description: z.string().optional(),
    diagnosticsUri: z.string().optional(),
    endTimeUtc: z.string().optional(),
    heartbeatEnabled: z.boolean().optional(),
    hidden: z.boolean().optional(),
    name: z.string().optional(),
    options: z.object({ generateDataContainerIdIfNotSpecified: z.boolean().optional() }).strict().optional(),
    parentRunId: z.string().optional(),
    properties: stringMapSchema.optional(),
    runDefinition: z.record(z.unknown()).optional(),
    runId: z.string().optional(),
    runType: z.string().optional(),
    scriptName: z.string().optional(),
    startTimeUtc: z.string().optional(),
    status: z.string().optional(),
    tags: stringMapSchema.optional(),
    target: z.string().optional(),
  })
  .strict();

const batchAddOrModifyRunRequestSchema: z.ZodType<BatchAddOrModifyRunRequest> = z
  .object({ runs: z.array(createRunSchema).optional().describe("The Runs to add or modify.") })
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
          .array(z.object({ name: z.string().optional(), propertyId: z.string().optional(), type: z.string().optional() }).strict())
          .optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const batchMetricSchema: z.ZodType<BatchMetric> = z
  .object({ values: z.array(metricSchema).optional().describe("The Metrics to post.") })
  .strict();

const queryParamsSchema: z.ZodType<QueryParams> = z
  .object({
    continuationToken: z.string().optional().describe("The continuation token."),
    filter: z.string().optional().describe("The OData filter expression."),
    orderBy: z.string().optional().describe("The comma separated sort properties."),
    top: z.number().int().optional().describe("The maximum number of items to return."),
  })
  .strict();

const metricQueryOptionsShape = {
  mergeStrategyType: z
    .enum(["Default", "None", "MergeToVector"])
    .optional()
    .describe("The type of merge strategy."),
  mergeStrategyOptions: z
    .enum(["None", "ReportUnmergedMetricsValues"])
    .optional()
    .describe("Controls the merge strategy behavior."),
  mergeStrategySettingsVersion: z.string().optional().describe("The strategy settings version."),
  mergeStrategySettingsSelectMetrics: z
    .enum(["SelectAll", "SelectByFirstValueSchema", "SelectByFirstValueSchemaMergeNumericValues"])
    .optional()
    .describe("Defines how to select metrics when merging them."),
};

const artifactPathListSchema: z.ZodType<ArtifactPathList> = z
  .object({
    paths: z.array(z.object({ path: z.string().min(1) }).strict()).describe("List of Artifact paths."),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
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
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

interface Scope {
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
  readonly workspaceName: string;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: RunHistoryClient): readonly McpTool[] {
  return [
    {
      name: "experiments_get_by_id",
      description: "Get details of an Experiment with a specific Experiment ID.",
      method: "GET",
      path: `${WORKSPACE_ROOT}/experimentids/{experimentId}`,
      operationId: "Experiments_GetById",
      inputSchema: z
        .object({ ...scopeShape, experimentId: z.string().min(1).describe("The identifier of the experiment.") })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({ ...scopeShape, experimentId: z.string().min(1) })
            .strict(),
          input,
          async (parsed): Promise<Experiment> =>
            client.getExperimentById(parsed as Scope, parsed.experimentId)
        ),
    },
    {
      name: "experiments_update",
      description: "Update details of an Experiment with a specific Experiment ID.",
      method: "PATCH",
      path: `${WORKSPACE_ROOT}/experimentids/{experimentId}`,
      operationId: "Experiments_Update",
      inputSchema: z
        .object({
          ...scopeShape,
          experimentId: z.string().min(1).describe("The identifier of the experiment."),
          body: modifyExperimentSchema.describe("Experiment details which need to be updated."),
        })
        .strict(),
      handler: (input) =>
        run(
          z.object({ ...scopeShape, experimentId: z.string().min(1), body: modifyExperimentSchema }).strict(),
          input,
          async (parsed): Promise<Experiment> =>
            client.updateExperiment(parsed as Scope, parsed.experimentId, parsed.body)
        ),
    },
    {
      name: "experiments_delete_tags",
      description: "Delete a list of Tags from a specific Experiment ID.",
      method: "DELETE",
      path: `${WORKSPACE_ROOT}/experimentids/{experimentId}/tags`,
      operationId: "Experiments_DeleteTags",
      inputSchema: z
        .object({
          ...scopeShape,
          experimentId: z.string().min(1).describe("The identifier of the experiment."),
          body: deleteTagsSchema.describe("The requested tags list to be deleted."),
        })
        .strict(),
      handler: (input) =>
        run(
          z.object({ ...scopeShape, experimentId: z.string().min(1), body: deleteTagsSchema }).strict(),
          input,
          async (parsed): Promise<Experiment> =>
            client.deleteExperimentTags(parsed as Scope, parsed.experimentId, parsed.body)
        ),
    },
    {
      name: "experiments_get",
      description: "Get details of an Experiment with a specific Experiment name.",
      method: "GET",
      path: EXPERIMENT_ROOT,
      operationId: "Experiments_Get",
      inputSchema: z.object({ ...scopeShape, experimentName: experimentNameSchema }).strict(),
      handler: (input) =>
        run(
          z.object({ ...scopeShape, experimentName: experimentNameSchema }).strict(),
          input,
          async (parsed): Promise<Experiment> => client.getExperiment(parsed as Scope, parsed.experimentName)
        ),
    },
    {
      name: "experiments_create",
      description: "Create a new Experiment.",
      method: "POST",
      path: EXPERIMENT_ROOT,
      operationId: "Experiments_Create",
      inputSchema: z.object({ ...scopeShape, experimentName: experimentNameSchema }).strict(),
      handler: (input) =>
        run(
          z.object({ ...scopeShape, experimentName: experimentNameSchema }).strict(),
          input,
          async (parsed): Promise<Experiment> => client.createExperiment(parsed as Scope, parsed.experimentName)
        ),
    },
    {
      name: "events_batch_post",
      description: "Post a batch of event data.",
      method: "POST",
      path: `${EXPERIMENT_ROOT}/batch/events`,
      operationId: "Events_BatchPost",
      inputSchema: z
        .object({
          ...scopeShape,
          experimentName: experimentNameSchema,
          body: batchEventCommandSchema.describe("The batch of Event details."),
        })
        .strict(),
      handler: (input) =>
        run(
          z.object({ ...scopeShape, experimentName: experimentNameSchema, body: batchEventCommandSchema }).strict(),
          input,
          async (parsed): Promise<BatchEventCommandResult> =>
            client.batchPostEvents(parsed as Scope, parsed.experimentName, parsed.body)
        ),
    },
    {
      name: "runs_batch_add_or_modify",
      description: "Add or modify a batch of Runs for a given Experiment.",
      method: "PATCH",
      path: `${EXPERIMENT_ROOT}/batch/runs`,
      operationId: "Runs_BatchAddOrModify",
      inputSchema: z
        .object({
          ...scopeShape,
          experimentName: experimentNameSchema,
          body: batchAddOrModifyRunRequestSchema.describe("The requested Run additions/modifications."),
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              ...scopeShape,
              experimentName: experimentNameSchema,
              body: batchAddOrModifyRunRequestSchema,
            })
            .strict(),
          input,
          async (parsed): Promise<BatchAddOrModifyRunResult> =>
            client.batchAddOrModifyRuns(parsed as Scope, parsed.experimentName, parsed.body)
        ),
    },
    {
      name: "run_metrics_get",
      description: "Get Metric details for a specific Metric ID.",
      method: "GET",
      path: `${EXPERIMENT_ROOT}/metrics/{metricId}`,
      operationId: "RunMetrics_Get",
      inputSchema: z
        .object({
          ...scopeShape,
          experimentName: experimentNameSchema,
          metricId: z.string().min(1).describe("The identifier for a Metric (UUID)."),
        })
        .strict(),
      handler: (input) =>
        run(
          z.object({ ...scopeShape, experimentName: experimentNameSchema, metricId: z.string().min(1) }).strict(),
          input,
          async (parsed): Promise<RunMetric> =>
            client.getRunMetric(parsed as Scope, parsed.experimentName, parsed.metricId)
        ),
    },
    {
      name: "run_metrics_get_by_query",
      description: "Get all Run Metrics for an Experiment with the specified query filters.",
      method: "POST",
      path: `${EXPERIMENT_ROOT}/metrics:query`,
      operationId: "RunMetrics_GetByQuery",
      inputSchema: z
        .object({
          ...scopeShape,
          experimentName: experimentNameSchema,
          body: queryParamsSchema.describe("Query parameters for data sorting and filtering."),
          ...metricQueryOptionsShape,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              ...scopeShape,
              experimentName: experimentNameSchema,
              body: queryParamsSchema,
              ...metricQueryOptionsShape,
            })
            .strict(),
          input,
          async (parsed): Promise<PaginatedRunMetricList> =>
            client.queryRunMetrics(parsed as Scope, parsed.experimentName, parsed.body, {
              mergeStrategyType: parsed.mergeStrategyType,
              mergeStrategyOptions: parsed.mergeStrategyOptions,
              mergeStrategySettingsVersion: parsed.mergeStrategySettingsVersion,
              mergeStrategySettingsSelectMetrics: parsed.mergeStrategySettingsSelectMetrics,
            })
        ),
    },
    {
      name: "runs_get",
      description: "Get Run details of a specific Run ID.",
      method: "GET",
      path: RUN_ROOT,
      operationId: "Runs_Get",
      inputSchema: z.object({ ...scopeShape, experimentName: experimentNameSchema, runId: runIdSchema }).strict(),
      handler: (input) =>
        run(
          z.object({ ...scopeShape, experimentName: experimentNameSchema, runId: runIdSchema }).strict(),
          input,
          async (parsed): Promise<Run> => client.getRun(parsed as Scope, parsed.experimentName, parsed.runId)
        ),
    },
    {
      name: "runs_patch",
      description: "Add a new Run or modify an existing Run.",
      method: "PATCH",
      path: RUN_ROOT,
      operationId: "Runs_Patch",
      inputSchema: z
        .object({
          ...scopeShape,
          experimentName: experimentNameSchema,
          runId: runIdSchema,
          body: createRunSchema.describe("The requested Run additions/modifications."),
        })
        .strict(),
      handler: (input) =>
        run(
          z.object({ ...scopeShape, experimentName: experimentNameSchema, runId: runIdSchema, body: createRunSchema }).strict(),
          input,
          async (parsed): Promise<Run> =>
            client.patchRun(parsed as Scope, parsed.experimentName, parsed.runId, parsed.body)
        ),
    },
    {
      name: "run_artifacts_list_in_container",
      description: "Get Artifacts in the container of a specific Run ID.",
      method: "GET",
      path: ARTIFACT_ROOT,
      operationId: "RunArtifacts_ListInContainer",
      inputSchema: z
        .object({
          ...scopeShape,
          experimentName: experimentNameSchema,
          runId: runIdSchema,
          continuationToken: continuationTokenSchema,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              ...scopeShape,
              experimentName: experimentNameSchema,
              runId: runIdSchema,
              continuationToken: continuationTokenSchema,
            })
            .strict(),
          input,
          async (parsed): Promise<PaginatedArtifactList> =>
            client.listArtifactsInContainer(
              parsed as Scope,
              parsed.experimentName,
              parsed.runId,
              parsed.continuationToken
            )
        ),
    },
    {
      name: "run_artifacts_get_sas_uri",
      description: "Get the URI of an Artifact for a specific Run ID.",
      method: "GET",
      path: `${ARTIFACT_ROOT}/artifacturi`,
      operationId: "RunArtifacts_GetSasUri",
      inputSchema: z
        .object({
          ...scopeShape,
          experimentName: experimentNameSchema,
          runId: runIdSchema,
          path: artifactPathSchema,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              ...scopeShape,
              experimentName: experimentNameSchema,
              runId: runIdSchema,
              path: artifactPathSchema,
            })
            .strict(),
          input,
          async (parsed): Promise<string> =>
            client.getArtifactSasUri(parsed as Scope, parsed.experimentName, parsed.runId, parsed.path)
        ),
    },
    {
      name: "run_artifacts_batch_create_empty_artifacts",
      description: "Create a batch of empty Artifacts in a specific Run.",
      method: "POST",
      path: `${ARTIFACT_ROOT}/batch/metadata`,
      operationId: "RunArtifacts_BatchCreateEmptyArtifacts",
      inputSchema: z
        .object({
          ...scopeShape,
          experimentName: experimentNameSchema,
          runId: runIdSchema,
          body: artifactPathListSchema.describe("The list of artifact paths."),
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              ...scopeShape,
              experimentName: experimentNameSchema,
              runId: runIdSchema,
              body: artifactPathListSchema,
            })
            .strict(),
          input,
          async (parsed): Promise<BatchArtifactContentInformationResult> =>
            client.batchCreateEmptyArtifacts(parsed as Scope, parsed.experimentName, parsed.runId, parsed.body)
        ),
    },
    {
      name: "run_artifacts_get_content_information",
      description: "Get Artifact content information for a given Run ID.",
      method: "GET",
      path: `${ARTIFACT_ROOT}/contentinfo`,
      operationId: "RunArtifacts_GetContentInformation",
      inputSchema: z
        .object({
          ...scopeShape,
          experimentName: experimentNameSchema,
          runId: runIdSchema,
          path: artifactPathSchema,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              ...scopeShape,
              experimentName: experimentNameSchema,
              runId: runIdSchema,
              path: artifactPathSchema,
            })
            .strict(),
          input,
          async (parsed): Promise<ArtifactContentInformation> =>
            client.getArtifactContentInformation(parsed as Scope, parsed.experimentName, parsed.runId, parsed.path)
        ),
    },
    {
      name: "run_artifacts_get_by_id",
      description: "Get an Artifact for a specific path.",
      method: "GET",
      path: `${ARTIFACT_ROOT}/metadata`,
      operationId: "RunArtifacts_GetById",
      inputSchema: z
        .object({
          ...scopeShape,
          experimentName: experimentNameSchema,
          runId: runIdSchema,
          path: artifactPathSchema,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              ...scopeShape,
              experimentName: experimentNameSchema,
              runId: runIdSchema,
              path: artifactPathSchema,
            })
            .strict(),
          input,
          async (parsed): Promise<Artifact> =>
            client.getArtifactById(parsed as Scope, parsed.experimentName, parsed.runId, parsed.path)
        ),
    },
    {
      name: "run_artifacts_list_in_path",
      description: "Get Artifacts in the provided path for a specific Run ID.",
      method: "GET",
      path: `${ARTIFACT_ROOT}/path`,
      operationId: "RunArtifacts_ListInPath",
      inputSchema: z
        .object({
          ...scopeShape,
          experimentName: experimentNameSchema,
          runId: runIdSchema,
          path: artifactPathSchema,
          continuationToken: continuationTokenSchema,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              ...scopeShape,
              experimentName: experimentNameSchema,
              runId: runIdSchema,
              path: artifactPathSchema,
              continuationToken: continuationTokenSchema,
            })
            .strict(),
          input,
          async (parsed): Promise<PaginatedArtifactList> =>
            client.listArtifactsInPath(
              parsed as Scope,
              parsed.experimentName,
              parsed.runId,
              parsed.path,
              parsed.continuationToken
            )
        ),
    },
    {
      name: "run_artifacts_list_sas_by_prefix",
      description: "Get the SAS of Artifacts under a prefix for a specific Run ID.",
      method: "GET",
      path: `${ARTIFACT_ROOT}/prefix/contentinfo`,
      operationId: "RunArtifacts_ListSasByPrefix",
      inputSchema: z
        .object({
          ...scopeShape,
          experimentName: experimentNameSchema,
          runId: runIdSchema,
          path: artifactPathSchema,
          continuationToken: continuationTokenSchema,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              ...scopeShape,
              experimentName: experimentNameSchema,
              runId: runIdSchema,
              path: artifactPathSchema,
              continuationToken: continuationTokenSchema,
            })
            .strict(),
          input,
          async (parsed): Promise<PaginatedArtifactContentInformationList> =>
            client.listArtifactSasByPrefix(
              parsed as Scope,
              parsed.experimentName,
              parsed.runId,
              parsed.path,
              parsed.continuationToken
            )
        ),
    },
    {
      name: "run_metrics_batch_post",
      description: "Post a batch of Metrics to a specific Run ID.",
      method: "POST",
      path: `${RUN_ROOT}/batch/metrics`,
      operationId: "RunMetrics_BatchPost",
      inputSchema: z
        .object({
          ...scopeShape,
          experimentName: experimentNameSchema,
          runId: runIdSchema,
          body: batchMetricSchema.describe("Details of the Metrics to add to the Run."),
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              ...scopeShape,
              experimentName: experimentNameSchema,
              runId: runIdSchema,
              body: batchMetricSchema,
            })
            .strict(),
          input,
          async (parsed): Promise<null> => {
            await client.batchPostMetrics(parsed as Scope, parsed.experimentName, parsed.runId, parsed.body);
            return null;
          }
        ),
    },
    {
      name: "runs_get_child",
      description: "Get details of all child Runs for the specified Run ID with the specified filters.",
      method: "GET",
      path: `${RUN_ROOT}/children`,
      operationId: "Runs_GetChild",
      inputSchema: z
        .object({
          ...scopeShape,
          experimentName: experimentNameSchema,
          runId: runIdSchema,
          filter: z.string().optional().describe("The OData filter expression."),
          continuationToken: z.string().optional().describe("The continuation token."),
          orderBy: z.array(z.string()).optional().describe("The resource properties to sort by."),
          sortOrder: z.enum(["Asc", "Desc"]).optional().describe("The sort order."),
          top: z.number().int().optional().describe("The maximum number of items to return."),
          count: z.boolean().optional().describe("Whether to include a count of matching resources."),
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              ...scopeShape,
              experimentName: experimentNameSchema,
              runId: runIdSchema,
              filter: z.string().optional(),
              continuationToken: z.string().optional(),
              orderBy: z.array(z.string()).optional(),
              sortOrder: z.enum(["Asc", "Desc"]).optional(),
              top: z.number().int().optional(),
              count: z.boolean().optional(),
            })
            .strict(),
          input,
          async (parsed): Promise<PaginatedRunList> =>
            client.getChildRuns(parsed as Scope, parsed.experimentName, parsed.runId, {
              filter: parsed.filter,
              continuationToken: parsed.continuationToken,
              orderBy: parsed.orderBy,
              sortOrder: parsed.sortOrder,
              top: parsed.top,
              count: parsed.count,
            })
        ),
    },
    {
      name: "runs_get_details",
      description: "Get Run details for a specific Run ID.",
      method: "GET",
      path: `${RUN_ROOT}/details`,
      operationId: "Runs_GetDetails",
      inputSchema: z.object({ ...scopeShape, experimentName: experimentNameSchema, runId: runIdSchema }).strict(),
      handler: (input) =>
        run(
          z.object({ ...scopeShape, experimentName: experimentNameSchema, runId: runIdSchema }).strict(),
          input,
          async (parsed): Promise<RunDetails> =>
            client.getRunDetails(parsed as Scope, parsed.experimentName, parsed.runId)
        ),
    },
    {
      name: "events_post",
      description: "Post event data to a specific Run ID.",
      method: "POST",
      path: `${RUN_ROOT}/events`,
      operationId: "Events_Post",
      inputSchema: z
        .object({
          ...scopeShape,
          experimentName: experimentNameSchema,
          runId: runIdSchema,
          body: baseEventSchema.describe("The Event details."),
        })
        .strict(),
      handler: (input) =>
        run(
          z.object({ ...scopeShape, experimentName: experimentNameSchema, runId: runIdSchema, body: baseEventSchema }).strict(),
          input,
          async (parsed): Promise<null> => {
            await client.postEvent(parsed as Scope, parsed.experimentName, parsed.runId, parsed.body);
            return null;
          }
        ),
    },
    {
      name: "run_metrics_post",
      description: "Post a Metric to a specific Run ID.",
      method: "POST",
      path: `${RUN_ROOT}/metrics`,
      operationId: "RunMetrics_Post",
      inputSchema: z
        .object({
          ...scopeShape,
          experimentName: experimentNameSchema,
          runId: runIdSchema,
          body: metricSchema.describe("Details of the metric to add to the Run."),
        })
        .strict(),
      handler: (input) =>
        run(
          z.object({ ...scopeShape, experimentName: experimentNameSchema, runId: runIdSchema, body: metricSchema }).strict(),
          input,
          async (parsed): Promise<null> => {
            await client.postMetric(parsed as Scope, parsed.experimentName, parsed.runId, parsed.body);
            return null;
          }
        ),
    },
    {
      name: "runs_delete_tags",
      description: "Delete a list of Tags from a specific Run ID.",
      method: "DELETE",
      path: `${RUN_ROOT}/tags`,
      operationId: "Runs_DeleteTags",
      inputSchema: z
        .object({
          ...scopeShape,
          experimentName: experimentNameSchema,
          runId: runIdSchema,
          tags: z.array(z.string()).describe("The requested tags list to be deleted."),
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              ...scopeShape,
              experimentName: experimentNameSchema,
              runId: runIdSchema,
              tags: z.array(z.string()),
            })
            .strict(),
          input,
          async (parsed): Promise<Run> =>
            client.deleteRunTags(parsed as Scope, parsed.experimentName, parsed.runId, parsed.tags)
        ),
    },
    {
      name: "runs_get_by_query",
      description: "Get all Runs for a specific Experiment with the specified query filters.",
      method: "POST",
      path: `${EXPERIMENT_ROOT}/runs:query`,
      operationId: "Runs_GetByQuery",
      inputSchema: z
        .object({
          ...scopeShape,
          experimentName: experimentNameSchema,
          body: queryParamsSchema.describe("Query parameters for data sorting and filtering."),
        })
        .strict(),
      handler: (input) =>
        run(
          z.object({ ...scopeShape, experimentName: experimentNameSchema, body: queryParamsSchema }).strict(),
          input,
          async (parsed): Promise<PaginatedRunList> =>
            client.queryRuns(parsed as Scope, parsed.experimentName, parsed.body)
        ),
    },
    {
      name: "experiments_get_by_query",
      description: "Get all Experiments in a workspace with the specified query filters.",
      method: "POST",
      path: `${WORKSPACE_ROOT}/experiments:query`,
      operationId: "Experiments_GetByQuery",
      inputSchema: z
        .object({
          ...scopeShape,
          body: queryParamsSchema.describe("Query parameters for data sorting and filtering."),
        })
        .strict(),
      handler: (input) =>
        run(
          z.object({ ...scopeShape, body: queryParamsSchema }).strict(),
          input,
          async (parsed): Promise<PaginatedExperimentList> => client.queryExperiments(parsed as Scope, parsed.body)
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: RunHistoryClient): McpServer {
  const tools = createMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () =>
      tools.map((tool) => ({
        name: tool.name,
        description: tool.description,
        inputSchema: tool.inputSchema,
      })),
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new RunHistoryClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new RunHistoryClient());
