import { z } from "zod";
import {
  ApiError,
  FitnessClient,
  type AggregateRequest,
  type ClientOptions,
  type DataSource,
  type Dataset,
  type Session,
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

/** Semantic MCP server exposing every operation of the Fitness API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-fitness-v1-openapi";
const SERVER_VERSION = "0.0.1";

const userId = z.string().min(1).describe("User identifier; use `me` for the authenticated user");
const dataSourceId = z.string().min(1).describe("Data stream ID of the data source");
const datasetId = z
  .string()
  .min(1)
  .describe('Dataset identifier formatted as "startTime-endTime" in nanoseconds since epoch');
const sessionId = z.string().min(1).describe("Client-generated session identifier");

const commonShape = {
  fields: z.string().optional().describe("Selector specifying which fields to include in a partial response"),
  key: z.string().optional().describe("API key identifying the calling project"),
  prettyPrint: z.boolean().optional().describe("Return the response with indentations and line breaks"),
  quotaUser: z.string().max(40).optional().describe("Quota-tracking identity for server-side applications"),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Response data format"),
  accessToken: z.string().optional().describe("OAuth access token sent as a query parameter"),
  callback: z.string().optional().describe("JSONP callback name"),
  oauthToken: z.string().optional().describe("OAuth 2.0 token for the current user"),
  uploadType: z.string().optional().describe("Legacy upload protocol for media requests"),
  uploadProtocol: z.string().optional().describe("Upload protocol for media requests"),
  xgafv: z.enum(["1", "2"]).optional().describe("V1 error format"),
};

const applicationSchema = z
  .object({
    detailsUrl: z.string().optional(),
    name: z.string().optional(),
    packageName: z.string().optional(),
    version: z.string().optional(),
  })
  .strict();

const dataTypeSchema = z
  .object({
    field: z
      .array(
        z
          .object({
            format: z
              .enum(["integer", "floatPoint", "string", "map", "integerList", "floatList", "blob"])
              .optional(),
            name: z.string().optional(),
            optional: z.boolean().optional(),
          })
          .strict()
      )
      .optional(),
    name: z.string().optional(),
  })
  .strict();

const deviceSchema = z
  .object({
    manufacturer: z.string().optional(),
    model: z.string().optional(),
    type: z
      .enum(["unknown", "phone", "tablet", "watch", "chestStrap", "scale", "headMounted", "smartDisplay"])
      .optional(),
    uid: z.string().optional(),
    version: z.string().optional(),
  })
  .strict();

const dataSourceSchema = z
  .object({
    application: applicationSchema.optional(),
    dataQualityStandard: z.array(z.string()).optional(),
    dataStreamId: z.string().optional(),
    dataStreamName: z.string().optional(),
    dataType: dataTypeSchema.optional(),
    device: deviceSchema.optional(),
    name: z.string().optional(),
    type: z.enum(["raw", "derived"]).optional(),
  })
  .strict() satisfies z.ZodType<DataSource>;

const valueSchema = z
  .object({
    fpVal: z.number().optional(),
    intVal: z.number().int().optional(),
    mapVal: z
      .array(z.object({ key: z.string().optional(), value: z.object({ fpVal: z.number().optional() }).strict() }).strict())
      .optional(),
    stringVal: z.string().optional(),
  })
  .strict();

const dataPointSchema = z
  .object({
    computationTimeMillis: z.string().optional(),
    dataTypeName: z.string().optional(),
    endTimeNanos: z.string().optional(),
    modifiedTimeMillis: z.string().optional(),
    originDataSourceId: z.string().optional(),
    rawTimestampNanos: z.string().optional(),
    startTimeNanos: z.string().optional(),
    value: z.array(valueSchema).optional(),
  })
  .strict();

const datasetSchema = z
  .object({
    dataSourceId: z.string().optional(),
    maxEndTimeNs: z.string().optional(),
    minStartTimeNs: z.string().optional(),
    nextPageToken: z.string().optional(),
    point: z.array(dataPointSchema).optional(),
  })
  .strict() satisfies z.ZodType<Dataset>;

const sessionSchema = z
  .object({
    activeTimeMillis: z.string().optional(),
    activityType: z.number().int().optional(),
    application: applicationSchema.optional(),
    description: z.string().optional(),
    endTimeMillis: z.string().optional(),
    id: z.string().optional(),
    modifiedTimeMillis: z.string().optional(),
    name: z.string().optional(),
    startTimeMillis: z.string().optional(),
  })
  .strict() satisfies z.ZodType<Session>;

const aggregateRequestSchema = z
  .object({
    aggregateBy: z
      .array(z.object({ dataSourceId: z.string().optional(), dataTypeName: z.string().optional() }).strict())
      .optional(),
    bucketByActivitySegment: z
      .object({ activityDataSourceId: z.string().optional(), minDurationMillis: z.string().optional() })
      .strict()
      .optional(),
    bucketByActivityType: z
      .object({ activityDataSourceId: z.string().optional(), minDurationMillis: z.string().optional() })
      .strict()
      .optional(),
    bucketBySession: z.object({ minDurationMillis: z.string().optional() }).strict().optional(),
    bucketByTime: z
      .object({
        durationMillis: z.string().optional(),
        period: z
          .object({ timeZoneId: z.string().optional(), type: z.enum(["day", "week", "month"]).optional(), value: z.number().int().optional() })
          .strict()
          .optional(),
      })
      .strict()
      .optional(),
    endTimeMillis: z.string().optional(),
    filteredDataQualityStandard: z.array(z.string()).optional(),
    startTimeMillis: z.string().optional(),
  })
  .strict() satisfies z.ZodType<AggregateRequest>;

const listDataSourcesSchema = z
  .object({
    ...commonShape,
    userId,
    dataTypeName: z.array(z.string().min(1)).optional().describe("Data types to include in the listing"),
  })
  .strict();

const createDataSourceSchema = z
  .object({ ...commonShape, userId, dataSource: dataSourceSchema.describe("Data source to create") })
  .strict();

const deleteDataSourceSchema = z.object({ ...commonShape, userId, dataSourceId }).strict();

const getDataSourceSchema = z.object({ ...commonShape, userId, dataSourceId }).strict();

const updateDataSourceSchema = z
  .object({ ...commonShape, userId, dataSourceId, dataSource: dataSourceSchema.describe("Updated data source") })
  .strict();

const listDataPointChangesSchema = z
  .object({
    ...commonShape,
    userId,
    dataSourceId,
    limit: z.number().int().optional().describe("Maximum number of data point changes to return"),
    pageToken: z.string().optional().describe("Continuation token from a previous response"),
  })
  .strict();

const deleteDatasetSchema = z.object({ ...commonShape, userId, dataSourceId, datasetId }).strict();

const getDatasetSchema = z
  .object({
    ...commonShape,
    userId,
    dataSourceId,
    datasetId,
    limit: z.number().int().optional().describe("Maximum number of data points to return"),
    pageToken: z.string().optional().describe("Continuation token from a previous response"),
  })
  .strict();

const patchDatasetSchema = z
  .object({ ...commonShape, userId, dataSourceId, datasetId, dataset: datasetSchema.describe("Data points to insert") })
  .strict();

const aggregateSchema = z
  .object({
    ...commonShape,
    userId,
    aggregateRequest: aggregateRequestSchema.describe("Aggregation specification"),
  })
  .strict();

const listSessionsSchema = z
  .object({
    ...commonShape,
    userId,
    activityType: z.array(z.number().int()).optional().describe("Only return sessions of these activity types"),
    endTime: z.string().optional().describe("RFC3339 upper bound on session end time"),
    includeDeleted: z.boolean().optional().describe("Include deleted sessions when no time range is given"),
    pageToken: z.string().optional().describe("Continuation token for incremental sync"),
    startTime: z.string().optional().describe("RFC3339 lower bound on session end time"),
  })
  .strict();

const deleteSessionSchema = z.object({ ...commonShape, userId, sessionId }).strict();

const updateSessionSchema = z
  .object({ ...commonShape, userId, sessionId, session: sessionSchema.describe("Session to insert or update") })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = data === undefined ? "null" : typeof data === "string" ? data : JSON.stringify(data);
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

function commonOf(parsed: z.infer<typeof listDataSourcesSchema>): {
  fields?: string;
  key?: string;
  prettyPrint?: boolean;
  quotaUser?: string;
  alt?: "json" | "media" | "proto";
  accessToken?: string;
  callback?: string;
  oauthToken?: string;
  uploadType?: string;
  uploadProtocol?: string;
  xgafv?: "1" | "2";
} {
  return {
    fields: parsed.fields,
    key: parsed.key,
    prettyPrint: parsed.prettyPrint,
    quotaUser: parsed.quotaUser,
    alt: parsed.alt,
    accessToken: parsed.accessToken,
    callback: parsed.callback,
    oauthToken: parsed.oauthToken,
    uploadType: parsed.uploadType,
    uploadProtocol: parsed.uploadProtocol,
    xgafv: parsed.xgafv,
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: FitnessClient): readonly McpTool[] {
  return [
    {
      name: "list_data_sources",
      description:
        "List all data sources visible to the caller for a user, optionally filtered by data type name (GET /{userId}/dataSources).",
      method: "GET",
      path: "/{userId}/dataSources",
      operationId: "fitness.users.dataSources.list",
      inputSchema: listDataSourcesSchema,
      handler: (input) =>
        run(listDataSourcesSchema, input, async (parsed) =>
          client.listDataSources(
            parsed.userId,
            { ...commonOf(parsed), dataTypeName: parsed.dataTypeName }
          )
        ),
    },
    {
      name: "create_data_source",
      description:
        "Create a new unique data source for a user, returning the server-generated data stream ID (POST /{userId}/dataSources).",
      method: "POST",
      path: "/{userId}/dataSources",
      operationId: "fitness.users.dataSources.create",
      inputSchema: createDataSourceSchema,
      handler: (input) =>
        run(createDataSourceSchema, input, async (parsed) =>
          client.createDataSource(parsed.userId, parsed.dataSource, commonOf(parsed))
        ),
    },
    {
      name: "delete_data_source",
      description: "Delete a data source; fails when it still contains data points (DELETE /{userId}/dataSources/{dataSourceId}).",
      method: "DELETE",
      path: "/{userId}/dataSources/{dataSourceId}",
      operationId: "fitness.users.dataSources.delete",
      inputSchema: deleteDataSourceSchema,
      handler: (input) =>
        run(deleteDataSourceSchema, input, async (parsed) =>
          client.deleteDataSource(parsed.userId, parsed.dataSourceId, commonOf(parsed))
        ),
    },
    {
      name: "get_data_source",
      description: "Return the specified data source (GET /{userId}/dataSources/{dataSourceId}).",
      method: "GET",
      path: "/{userId}/dataSources/{dataSourceId}",
      operationId: "fitness.users.dataSources.get",
      inputSchema: getDataSourceSchema,
      handler: (input) =>
        run(getDataSourceSchema, input, async (parsed) =>
          client.getDataSource(parsed.userId, parsed.dataSourceId, commonOf(parsed))
        ),
    },
    {
      name: "update_data_source",
      description:
        "Update a data source; dataStreamId, dataType, type, dataStreamName and device fields are immutable (PUT /{userId}/dataSources/{dataSourceId}).",
      method: "PUT",
      path: "/{userId}/dataSources/{dataSourceId}",
      operationId: "fitness.users.dataSources.update",
      inputSchema: updateDataSourceSchema,
      handler: (input) =>
        run(updateDataSourceSchema, input, async (parsed) =>
          client.updateDataSource(parsed.userId, parsed.dataSourceId, parsed.dataSource, commonOf(parsed))
        ),
    },
    {
      name: "list_data_point_changes",
      description:
        "Query a user's data point changes for one data source, paginated by limit and page token (GET /{userId}/dataSources/{dataSourceId}/dataPointChanges).",
      method: "GET",
      path: "/{userId}/dataSources/{dataSourceId}/dataPointChanges",
      operationId: "fitness.users.dataSources.dataPointChanges.list",
      inputSchema: listDataPointChangesSchema,
      handler: (input) =>
        run(listDataPointChangesSchema, input, async (parsed) =>
          client.listDataPointChanges(parsed.userId, parsed.dataSourceId, {
            ...commonOf(parsed),
            limit: parsed.limit,
            pageToken: parsed.pageToken,
          })
        ),
    },
    {
      name: "delete_dataset",
      description:
        "Inclusively delete every data point overlapping the dataset time range (DELETE /{userId}/dataSources/{dataSourceId}/datasets/{datasetId}).",
      method: "DELETE",
      path: "/{userId}/dataSources/{dataSourceId}/datasets/{datasetId}",
      operationId: "fitness.users.dataSources.datasets.delete",
      inputSchema: deleteDatasetSchema,
      handler: (input) =>
        run(deleteDatasetSchema, input, async (parsed) =>
          client.deleteDataset(parsed.userId, parsed.dataSourceId, parsed.datasetId, commonOf(parsed))
        ),
    },
    {
      name: "get_dataset",
      description:
        "Return every data point whose time range overlaps the dataset range (GET /{userId}/dataSources/{dataSourceId}/datasets/{datasetId}).",
      method: "GET",
      path: "/{userId}/dataSources/{dataSourceId}/datasets/{datasetId}",
      operationId: "fitness.users.dataSources.datasets.get",
      inputSchema: getDatasetSchema,
      handler: (input) =>
        run(getDatasetSchema, input, async (parsed) =>
          client.getDataset(parsed.userId, parsed.dataSourceId, parsed.datasetId, {
            ...commonOf(parsed),
            limit: parsed.limit,
            pageToken: parsed.pageToken,
          })
        ),
    },
    {
      name: "patch_dataset",
      description:
        "Insert data points into a dataset without replacing existing data (PATCH /{userId}/dataSources/{dataSourceId}/datasets/{datasetId}).",
      method: "PATCH",
      path: "/{userId}/dataSources/{dataSourceId}/datasets/{datasetId}",
      operationId: "fitness.users.dataSources.datasets.patch",
      inputSchema: patchDatasetSchema,
      handler: (input) =>
        run(patchDatasetSchema, input, async (parsed) =>
          client.patchDataset(parsed.userId, parsed.dataSourceId, parsed.datasetId, parsed.dataset, commonOf(parsed))
        ),
    },
    {
      name: "aggregate_dataset",
      description:
        "Aggregate data of one or more types into buckets split by a boundary type (POST /{userId}/dataset:aggregate).",
      method: "POST",
      path: "/{userId}/dataset:aggregate",
      operationId: "fitness.users.dataset.aggregate",
      inputSchema: aggregateSchema,
      handler: (input) =>
        run(aggregateSchema, input, async (parsed) =>
          client.aggregateDataset(parsed.userId, parsed.aggregateRequest, commonOf(parsed))
        ),
    },
    {
      name: "list_sessions",
      description:
        "List previously created sessions, optionally filtered by activity type and time range (GET /{userId}/sessions).",
      method: "GET",
      path: "/{userId}/sessions",
      operationId: "fitness.users.sessions.list",
      inputSchema: listSessionsSchema,
      handler: (input) =>
        run(listSessionsSchema, input, async (parsed) =>
          client.listSessions(parsed.userId, {
            ...commonOf(parsed),
            activityType: parsed.activityType,
            endTime: parsed.endTime,
            includeDeleted: parsed.includeDeleted,
            pageToken: parsed.pageToken,
            startTime: parsed.startTime,
          })
        ),
    },
    {
      name: "delete_session",
      description: "Delete the session with the given ID (DELETE /{userId}/sessions/{sessionId}).",
      method: "DELETE",
      path: "/{userId}/sessions/{sessionId}",
      operationId: "fitness.users.sessions.delete",
      inputSchema: deleteSessionSchema,
      handler: (input) =>
        run(deleteSessionSchema, input, async (parsed) =>
          client.deleteSession(parsed.userId, parsed.sessionId, commonOf(parsed))
        ),
    },
    {
      name: "update_session",
      description: "Insert or update a session (PUT /{userId}/sessions/{sessionId}).",
      method: "PUT",
      path: "/{userId}/sessions/{sessionId}",
      operationId: "fitness.users.sessions.update",
      inputSchema: updateSessionSchema,
      handler: (input) =>
        run(updateSessionSchema, input, async (parsed) =>
          client.updateSession(parsed.userId, parsed.sessionId, parsed.session, commonOf(parsed))
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: FitnessClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new FitnessClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new FitnessClient());

export type { ClientOptions };
