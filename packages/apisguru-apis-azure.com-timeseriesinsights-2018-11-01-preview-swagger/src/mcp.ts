import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions, type JsonValue } from "./client";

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

/** Semantic MCP server exposing every operation of the Time Series Insights API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-timeseriesinsights-2018-11-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const jsonObjectSchema = z.record(z.string(), z.unknown());

const dateTimeRangeSchema = z
  .object({
    from: z.string().min(1).describe("Inclusive start timestamp (ISO-8601)."),
    to: z.string().min(1).describe("Exclusive end timestamp (ISO-8601)."),
  })
  .strict();

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("API version, defaults to 2018-11-01-preview.");
const clientRequestIdSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Optional client request ID recorded by the service.");
const clientSessionIdSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Optional client session ID recorded by the service.");
const continuationTokenSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Continuation token returned by a previous page of results.");
const storeTypeSchema = z
  .enum(["warmstore", "coldstore"])
  .or(z.string().min(1))
  .optional()
  .describe("Store to query: warmstore or coldstore (default coldstore).");

const commonFields = {
  apiVersion: apiVersionSchema,
  clientRequestId: clientRequestIdSchema,
  clientSessionId: clientSessionIdSchema,
};

const availabilitySchema = z
  .object({
    ...commonFields,
    storeType: storeTypeSchema,
  })
  .strict();

const eventSchemaSchema = z
  .object({
    ...commonFields,
    storeType: storeTypeSchema,
    body: z
      .object({ searchSpan: dateTimeRangeSchema })
      .strict()
      .describe("Parameters to get event schema."),
  })
  .strict();

const pagedSchema = z
  .object({
    ...commonFields,
    continuationToken: continuationTokenSchema,
  })
  .strict();

const batchSchema = z
  .object({
    ...commonFields,
    body: jsonObjectSchema.describe("Batch request body with exactly one of get, put or delete."),
  })
  .strict();

const searchSchema = z
  .object({
    ...commonFields,
    continuationToken: continuationTokenSchema,
    body: jsonObjectSchema.describe("Search instances request body."),
  })
  .strict();

const suggestSchema = z
  .object({
    ...commonFields,
    body: jsonObjectSchema.describe("Instances suggest request body."),
  })
  .strict();

const querySchema = z
  .object({
    ...commonFields,
    continuationToken: continuationTokenSchema,
    storeType: storeTypeSchema,
    body: jsonObjectSchema.describe("Time series query request body."),
  })
  .strict();

const updateModelSettingsSchema = z
  .object({
    ...commonFields,
    body: jsonObjectSchema.describe("Model settings update request body."),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text: text ?? "null" }] };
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
      name: "query_get_availability",
      description:
        "Returns the time range and distribution of event count over the event timestamp ($ts) from GET /availability.",
      method: "GET",
      path: "/availability",
      operationId: "Query_GetAvailability",
      inputSchema: availabilitySchema,
      handler: (input) =>
        run(availabilitySchema, input, async (parsed): Promise<JsonValue> =>
          client.getAvailability(parsed)
        ),
    },
    {
      name: "query_get_event_schema",
      description:
        "Returns the environment event schema for a given search span from POST /eventSchema.",
      method: "POST",
      path: "/eventSchema",
      operationId: "Query_GetEventSchema",
      inputSchema: eventSchemaSchema,
      handler: (input) =>
        run(eventSchemaSchema, input, async (parsed): Promise<JsonValue> =>
          client.getEventSchema(parsed)
        ),
    },
    {
      name: "time_series_hierarchies_get",
      description: "Returns time series hierarchy definitions in pages from GET /timeseries/hierarchies.",
      method: "GET",
      path: "/timeseries/hierarchies",
      operationId: "TimeSeriesHierarchies_Get",
      inputSchema: pagedSchema,
      handler: (input) =>
        run(pagedSchema, input, async (parsed): Promise<JsonValue> => client.getHierarchies(parsed)),
    },
    {
      name: "time_series_hierarchies_execute_batch",
      description:
        "Executes a batch get, create, update or delete on multiple hierarchy definitions via POST /timeseries/hierarchies/$batch.",
      method: "POST",
      path: "/timeseries/hierarchies/$batch",
      operationId: "TimeSeriesHierarchies_ExecuteBatch",
      inputSchema: batchSchema,
      handler: (input) =>
        run(batchSchema, input, async (parsed): Promise<JsonValue> =>
          client.executeHierarchiesBatch(parsed)
        ),
    },
    {
      name: "time_series_instances_get",
      description: "Gets time series instances in pages from GET /timeseries/instances.",
      method: "GET",
      path: "/timeseries/instances",
      operationId: "TimeSeriesInstances_Get",
      inputSchema: pagedSchema,
      handler: (input) =>
        run(pagedSchema, input, async (parsed): Promise<JsonValue> => client.getInstances(parsed)),
    },
    {
      name: "time_series_instances_execute_batch",
      description:
        "Executes a batch get, create, update or delete on multiple instances via POST /timeseries/instances/$batch.",
      method: "POST",
      path: "/timeseries/instances/$batch",
      operationId: "TimeSeriesInstances_ExecuteBatch",
      inputSchema: batchSchema,
      handler: (input) =>
        run(batchSchema, input, async (parsed): Promise<JsonValue> =>
          client.executeInstancesBatch(parsed)
        ),
    },
    {
      name: "time_series_instances_search",
      description:
        "Partial list of hits on search for time series instances based on instance attributes via POST /timeseries/instances/search.",
      method: "POST",
      path: "/timeseries/instances/search",
      operationId: "TimeSeriesInstances_Search",
      inputSchema: searchSchema,
      handler: (input) =>
        run(searchSchema, input, async (parsed): Promise<JsonValue> => client.searchInstances(parsed)),
    },
    {
      name: "time_series_instances_suggest",
      description:
        "Suggests keywords based on time series instance attributes to be used in Search Instances via POST /timeseries/instances/suggest.",
      method: "POST",
      path: "/timeseries/instances/suggest",
      operationId: "TimeSeriesInstances_Suggest",
      inputSchema: suggestSchema,
      handler: (input) =>
        run(suggestSchema, input, async (parsed): Promise<JsonValue> =>
          client.suggestInstances(parsed)
        ),
    },
    {
      name: "model_settings_get",
      description:
        "Returns the model settings including display name, Time Series ID properties and default type ID from GET /timeseries/modelSettings.",
      method: "GET",
      path: "/timeseries/modelSettings",
      operationId: "ModelSettings_Get",
      inputSchema: z.object({ ...commonFields }).strict(),
      handler: (input) =>
        run(
          z.object({ ...commonFields }).strict(),
          input,
          async (parsed): Promise<JsonValue> => client.getModelSettings(parsed)
        ),
    },
    {
      name: "model_settings_update",
      description:
        "Updates time series model settings - either the model name or default type ID - via PATCH /timeseries/modelSettings.",
      method: "PATCH",
      path: "/timeseries/modelSettings",
      operationId: "ModelSettings_Update",
      inputSchema: updateModelSettingsSchema,
      handler: (input) =>
        run(updateModelSettingsSchema, input, async (parsed): Promise<JsonValue> =>
          client.updateModelSettings(parsed)
        ),
    },
    {
      name: "query_execute",
      description:
        "Executes a Time Series Query in pages of results - Get Events, Get Series or Aggregate Series - via POST /timeseries/query.",
      method: "POST",
      path: "/timeseries/query",
      operationId: "Query_Execute",
      inputSchema: querySchema,
      handler: (input) =>
        run(querySchema, input, async (parsed): Promise<JsonValue> => client.executeQuery(parsed)),
    },
    {
      name: "time_series_types_get",
      description: "Gets time series types in pages from GET /timeseries/types.",
      method: "GET",
      path: "/timeseries/types",
      operationId: "TimeSeriesTypes_Get",
      inputSchema: pagedSchema,
      handler: (input) =>
        run(pagedSchema, input, async (parsed): Promise<JsonValue> => client.getTypes(parsed)),
    },
    {
      name: "time_series_types_execute_batch",
      description:
        "Executes a batch get, create, update or delete on multiple time series types via POST /timeseries/types/$batch.",
      method: "POST",
      path: "/timeseries/types/$batch",
      operationId: "TimeSeriesTypes_ExecuteBatch",
      inputSchema: batchSchema,
      handler: (input) =>
        run(batchSchema, input, async (parsed): Promise<JsonValue> => client.executeTypesBatch(parsed)),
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export type { ClientOptions };
