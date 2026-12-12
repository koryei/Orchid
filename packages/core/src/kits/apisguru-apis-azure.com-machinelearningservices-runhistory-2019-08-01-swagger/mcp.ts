/**
 * Semantic MCP tool surface for the Azure Machine Learning Run History API.
 *
 * The catalogue is generated from {@link SDK_ENDPOINTS}, so the MCP server can
 * never drift from the SDK: every operation only supplies its extra Zod fields
 * and the one SDK call it dispatches to.
 */
import { z } from "zod";
import {
  ApiError,
  RunHistoryClient,
  SDK_ENDPOINTS,
  type ChildRunsQuery,
  type EndpointSpec,
  type MetricQueryOptions,
  type WorkspaceScope,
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

/** `Experiments_GetById` -> `experiments_get_by_id`. */
function toolName(operationId: string): string {
  return operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1_$2")
    .toLowerCase();
}

const stringMapSchema = z.record(z.string()).describe("A string dictionary.");

const PATH_PARAM_SCHEMAS: Readonly<Record<string, z.ZodString>> = {
  subscriptionId: z.string().min(1).describe("The Azure Subscription ID."),
  resourceGroupName: z.string().min(1).describe("The resource group holding the workspace."),
  workspaceName: z.string().min(1).describe("The name of the Machine Learning workspace."),
  experimentName: z.string().min(1).describe("The experiment name."),
  experimentId: z.string().min(1).describe("The identifier of the experiment."),
  runId: z.string().min(1).describe("The identifier of the Run."),
  metricId: z.string().min(1).describe("The identifier for a Metric (UUID)."),
};

/** One strict Zod field per `{placeholder}` of an endpoint path. */
function pathShape(path: string): z.ZodRawShape {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const match of path.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1] ?? "";
    shape[name] = PATH_PARAM_SCHEMAS[name] ?? z.string().min(1);
  }
  return shape;
}

const continuationTokenSchema = z.string().optional().describe("The continuation token.");
const artifactPathSchema = z.string().optional().describe("The Artifact path.");

const modifyExperimentSchema = z
  .object({
    archive: z.boolean().optional().describe("Whether the experiment should be archived."),
    description: z.string().optional().describe("The updated description."),
    tags: stringMapSchema.optional(),
  })
  .strict();

const deleteTagsSchema = z
  .object({ tags: z.array(z.string()).optional().describe("The tags to delete.") })
  .strict();

const baseEventSchema = z
  .object({
    data: z.record(z.unknown()).optional().describe("The event payload."),
    name: z.string().optional().describe("The event name."),
    timestamp: z.string().optional().describe("The event timestamp (ISO-8601)."),
  })
  .strict();

const batchEventCommandSchema = z
  .object({ events: z.array(baseEventSchema).optional().describe("The batch of events.") })
  .strict();

const createRunSchema = z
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

const batchAddOrModifyRunRequestSchema = z
  .object({ runs: z.array(createRunSchema).optional().describe("The Runs to add or modify.") })
  .strict();

const metricSchema = z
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
              .object({ name: z.string().optional(), propertyId: z.string().optional(), type: z.string().optional() })
              .strict()
          )
          .optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const batchMetricSchema = z
  .object({ values: z.array(metricSchema).optional().describe("The Metrics to post.") })
  .strict();

const queryParamsSchema = z
  .object({
    continuationToken: z.string().optional().describe("The continuation token."),
    filter: z.string().optional().describe("The OData filter expression."),
    orderBy: z.string().optional().describe("The comma separated sort properties."),
    top: z.number().int().optional().describe("The maximum number of items to return."),
  })
  .strict();

const metricQueryOptionsShape = {
  mergeStrategyType: z.enum(["Default", "None", "MergeToVector"]).optional().describe("The type of merge strategy."),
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

const artifactPathListSchema = z
  .object({
    paths: z.array(z.object({ path: z.string().min(1) }).strict()).describe("List of Artifact paths."),
  })
  .strict();

const childRunsShape = {
  filter: z.string().optional().describe("The OData filter expression."),
  continuationToken: z.string().optional().describe("The continuation token."),
  orderBy: z.array(z.string()).optional().describe("The resource properties to sort by."),
  sortOrder: z.enum(["Asc", "Desc"]).optional().describe("The sort order."),
  top: z.number().int().optional().describe("The maximum number of items to return."),
  count: z.boolean().optional().describe("Whether to include a count of matching resources."),
};

type Values = Record<string, unknown>;

function scopeOf(values: Values): WorkspaceScope {
  return {
    subscriptionId: String(values.subscriptionId),
    resourceGroupName: String(values.resourceGroupName),
    workspaceName: String(values.workspaceName),
  };
}

function requiredText(values: Values, key: string): string {
  return String(values[key]);
}

function optionalText(values: Values, key: string): string | undefined {
  const value = values[key];
  return typeof value === "string" ? value : undefined;
}

function optionalNumber(values: Values, key: string): number | undefined {
  const value = values[key];
  return typeof value === "number" ? value : undefined;
}

function optionalBoolean(values: Values, key: string): boolean | undefined {
  const value = values[key];
  return typeof value === "boolean" ? value : undefined;
}

interface Operation {
  readonly description: string;
  readonly extra: z.ZodRawShape;
  readonly call: (client: RunHistoryClient, values: Values) => Promise<unknown>;
}

/** Extra tool fields and the SDK dispatch of every operation, keyed by operation id. */
const OPERATIONS: Readonly<Record<string, Operation>> = {
  Experiments_GetById: {
    description: "Get details of an Experiment with a specific Experiment ID.",
    extra: {},
    call: (client, values) => client.getExperimentById(scopeOf(values), requiredText(values, "experimentId")),
  },
  Experiments_Update: {
    description: "Update details of an Experiment with a specific Experiment ID.",
    extra: { body: modifyExperimentSchema.describe("Experiment details which need to be updated.") },
    call: (client, values) =>
      client.updateExperiment(
        scopeOf(values),
        requiredText(values, "experimentId"),
        values.body as Parameters<RunHistoryClient["updateExperiment"]>[2]
      ),
  },
  Experiments_DeleteTags: {
    description: "Delete a list of Tags from a specific Experiment ID.",
    extra: { body: deleteTagsSchema.describe("The requested tags list to be deleted.") },
    call: (client, values) =>
      client.deleteExperimentTags(
        scopeOf(values),
        requiredText(values, "experimentId"),
        values.body as Parameters<RunHistoryClient["deleteExperimentTags"]>[2]
      ),
  },
  Experiments_Get: {
    description: "Get details of an Experiment with a specific Experiment name.",
    extra: {},
    call: (client, values) => client.getExperiment(scopeOf(values), requiredText(values, "experimentName")),
  },
  Experiments_Create: {
    description: "Create a new Experiment.",
    extra: {},
    call: (client, values) => client.createExperiment(scopeOf(values), requiredText(values, "experimentName")),
  },
  Events_BatchPost: {
    description: "Post a batch of event data.",
    extra: { body: batchEventCommandSchema.describe("The batch of Event details.") },
    call: (client, values) =>
      client.batchPostEvents(
        scopeOf(values),
        requiredText(values, "experimentName"),
        values.body as Parameters<RunHistoryClient["batchPostEvents"]>[2]
      ),
  },
  Runs_BatchAddOrModify: {
    description: "Add or modify a batch of Runs for a given Experiment.",
    extra: { body: batchAddOrModifyRunRequestSchema.describe("The requested Run additions/modifications.") },
    call: (client, values) =>
      client.batchAddOrModifyRuns(
        scopeOf(values),
        requiredText(values, "experimentName"),
        values.body as Parameters<RunHistoryClient["batchAddOrModifyRuns"]>[2]
      ),
  },
  RunMetrics_Get: {
    description: "Get Metric details for a specific Metric ID.",
    extra: {},
    call: (client, values) =>
      client.getRunMetric(scopeOf(values), requiredText(values, "experimentName"), requiredText(values, "metricId")),
  },
  RunMetrics_GetByQuery: {
    description: "Get all Run Metrics for an Experiment with the specified query filters.",
    extra: { body: queryParamsSchema.describe("Query parameters for data sorting and filtering."), ...metricQueryOptionsShape },
    call: (client, values) =>
      client.queryRunMetrics(
        scopeOf(values),
        requiredText(values, "experimentName"),
        values.body as Parameters<RunHistoryClient["queryRunMetrics"]>[2],
        {
          mergeStrategyType: values.mergeStrategyType as MetricQueryOptions["mergeStrategyType"],
          mergeStrategyOptions: values.mergeStrategyOptions as MetricQueryOptions["mergeStrategyOptions"],
          mergeStrategySettingsVersion: optionalText(values, "mergeStrategySettingsVersion"),
          mergeStrategySettingsSelectMetrics: values.mergeStrategySettingsSelectMetrics as MetricQueryOptions["mergeStrategySettingsSelectMetrics"],
        }
      ),
  },
  Runs_Get: {
    description: "Get Run details of a specific Run ID.",
    extra: {},
    call: (client, values) =>
      client.getRun(scopeOf(values), requiredText(values, "experimentName"), requiredText(values, "runId")),
  },
  Runs_Patch: {
    description: "Add a new Run or modify an existing Run.",
    extra: { body: createRunSchema.describe("The requested Run additions/modifications.") },
    call: (client, values) =>
      client.patchRun(
        scopeOf(values),
        requiredText(values, "experimentName"),
        requiredText(values, "runId"),
        values.body as Parameters<RunHistoryClient["patchRun"]>[3]
      ),
  },
  RunArtifacts_ListInContainer: {
    description: "Get Artifacts in the container of a specific Run ID.",
    extra: { continuationToken: continuationTokenSchema },
    call: (client, values) =>
      client.listArtifactsInContainer(
        scopeOf(values),
        requiredText(values, "experimentName"),
        requiredText(values, "runId"),
        optionalText(values, "continuationToken")
      ),
  },
  RunArtifacts_GetSasUri: {
    description: "Get the URI of an Artifact for a specific Run ID.",
    extra: { path: artifactPathSchema },
    call: (client, values) =>
      client.getArtifactSasUri(
        scopeOf(values),
        requiredText(values, "experimentName"),
        requiredText(values, "runId"),
        optionalText(values, "path")
      ),
  },
  RunArtifacts_BatchCreateEmptyArtifacts: {
    description: "Create a batch of empty Artifacts in a specific Run.",
    extra: { body: artifactPathListSchema.describe("The list of artifact paths.") },
    call: (client, values) =>
      client.batchCreateEmptyArtifacts(
        scopeOf(values),
        requiredText(values, "experimentName"),
        requiredText(values, "runId"),
        values.body as Parameters<RunHistoryClient["batchCreateEmptyArtifacts"]>[3]
      ),
  },
  RunArtifacts_GetContentInformation: {
    description: "Get Artifact content information for a given Run ID.",
    extra: { path: artifactPathSchema },
    call: (client, values) =>
      client.getArtifactContentInformation(
        scopeOf(values),
        requiredText(values, "experimentName"),
        requiredText(values, "runId"),
        optionalText(values, "path")
      ),
  },
  RunArtifacts_GetById: {
    description: "Get an Artifact for a specific path.",
    extra: { path: artifactPathSchema },
    call: (client, values) =>
      client.getArtifactById(
        scopeOf(values),
        requiredText(values, "experimentName"),
        requiredText(values, "runId"),
        optionalText(values, "path")
      ),
  },
  RunArtifacts_ListInPath: {
    description: "Get Artifacts in the provided path for a specific Run ID.",
    extra: { path: artifactPathSchema, continuationToken: continuationTokenSchema },
    call: (client, values) =>
      client.listArtifactsInPath(
        scopeOf(values),
        requiredText(values, "experimentName"),
        requiredText(values, "runId"),
        optionalText(values, "path"),
        optionalText(values, "continuationToken")
      ),
  },
  RunArtifacts_ListSasByPrefix: {
    description: "Get the SAS of Artifacts under a prefix for a specific Run ID.",
    extra: { path: artifactPathSchema, continuationToken: continuationTokenSchema },
    call: (client, values) =>
      client.listArtifactSasByPrefix(
        scopeOf(values),
        requiredText(values, "experimentName"),
        requiredText(values, "runId"),
        optionalText(values, "path"),
        optionalText(values, "continuationToken")
      ),
  },
  RunMetrics_BatchPost: {
    description: "Post a batch of Metrics to a specific Run ID.",
    extra: { body: batchMetricSchema.describe("Details of the Metrics to add to the Run.") },
    call: async (client, values) => {
      await client.batchPostMetrics(
        scopeOf(values),
        requiredText(values, "experimentName"),
        requiredText(values, "runId"),
        values.body as Parameters<RunHistoryClient["batchPostMetrics"]>[3]
      );
      return null;
    },
  },
  Runs_GetChild: {
    description: "Get details of all child Runs for the specified Run ID with the specified filters.",
    extra: childRunsShape,
    call: (client, values) =>
      client.getChildRuns(scopeOf(values), requiredText(values, "experimentName"), requiredText(values, "runId"), {
        filter: optionalText(values, "filter"),
        continuationToken: optionalText(values, "continuationToken"),
        orderBy: values.orderBy as ChildRunsQuery["orderBy"],
        sortOrder: values.sortOrder as ChildRunsQuery["sortOrder"],
        top: optionalNumber(values, "top"),
        count: optionalBoolean(values, "count"),
      }),
  },
  Runs_GetDetails: {
    description: "Get Run details for a specific Run ID.",
    extra: {},
    call: (client, values) =>
      client.getRunDetails(scopeOf(values), requiredText(values, "experimentName"), requiredText(values, "runId")),
  },
  Events_Post: {
    description: "Post event data to a specific Run ID.",
    extra: { body: baseEventSchema.describe("The Event details.") },
    call: async (client, values) => {
      await client.postEvent(
        scopeOf(values),
        requiredText(values, "experimentName"),
        requiredText(values, "runId"),
        values.body as Parameters<RunHistoryClient["postEvent"]>[3]
      );
      return null;
    },
  },
  RunMetrics_Post: {
    description: "Post a Metric to a specific Run ID.",
    extra: { body: metricSchema.describe("Details of the metric to add to the Run.") },
    call: async (client, values) => {
      await client.postMetric(
        scopeOf(values),
        requiredText(values, "experimentName"),
        requiredText(values, "runId"),
        values.body as Parameters<RunHistoryClient["postMetric"]>[3]
      );
      return null;
    },
  },
  Runs_DeleteTags: {
    description: "Delete a list of Tags from a specific Run ID.",
    extra: { tags: z.array(z.string()).describe("The requested tags list to be deleted.") },
    call: (client, values) =>
      client.deleteRunTags(
        scopeOf(values),
        requiredText(values, "experimentName"),
        requiredText(values, "runId"),
        values.tags as readonly string[]
      ),
  },
  Runs_GetByQuery: {
    description: "Get all Runs for a specific Experiment with the specified query filters.",
    extra: { body: queryParamsSchema.describe("Query parameters for data sorting and filtering.") },
    call: (client, values) =>
      client.queryRuns(
        scopeOf(values),
        requiredText(values, "experimentName"),
        values.body as Parameters<RunHistoryClient["queryRuns"]>[2]
      ),
  },
  Experiments_GetByQuery: {
    description: "Get all Experiments in a workspace with the specified query filters.",
    extra: { body: queryParamsSchema.describe("Query parameters for data sorting and filtering.") },
    call: (client, values) =>
      client.queryExperiments(scopeOf(values), values.body as Parameters<RunHistoryClient["queryExperiments"]>[1]),
  },
};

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

async function dispatch(
  schema: z.ZodTypeAny,
  input: unknown,
  execute: (values: Values) => Promise<unknown>
): Promise<McpToolResult> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
  }
  try {
    return textResult(await execute(parsed.data as Values));
  } catch (error) {
    return errorResult(error);
  }
}

function buildTool(endpoint: EndpointSpec, client: RunHistoryClient): McpTool {
  const operation = OPERATIONS[endpoint.operationId];
  if (operation === undefined) {
    throw new Error(`Missing MCP operation: ${endpoint.operationId}`);
  }
  const schema = z.object({ ...pathShape(endpoint.path), ...operation.extra }).strict();
  return {
    name: toolName(endpoint.operationId),
    description: operation.description,
    method: endpoint.method,
    path: endpoint.path,
    operationId: endpoint.operationId,
    inputSchema: schema,
    handler: (input) => dispatch(schema, input, (values) => operation.call(client, values)),
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: RunHistoryClient): readonly McpTool[] {
  return SDK_ENDPOINTS.map((endpoint) => buildTool(endpoint, client));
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
