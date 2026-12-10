import { z } from "zod";
import {
  ApiError,
  MySqlQueryPerformanceInsightsClient,
  type QueryStatistic,
  type QueryText,
  type QueryTextsResultList,
  type TopQueryStatisticsInput,
  type TopQueryStatisticsResultList,
  type WaitStatistic,
  type WaitStatisticsInput,
  type WaitStatisticsResultList,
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

/** Semantic MCP server exposing every operation of the Query Performance Insights API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-mysql-queryperformanceinsights-2018-06-01-swagger";
const SERVER_VERSION = "0.0.1";

const QUERY_TEXTS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMySQL/servers/{serverName}/queryTexts";
const QUERY_TEXT_PATH = `${QUERY_TEXTS_PATH}/{queryId}`;
const TOP_QUERY_STATISTICS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMySQL/servers/{serverName}/topQueryStatistics";
const TOP_QUERY_STATISTIC_PATH = `${TOP_QUERY_STATISTICS_PATH}/{queryStatisticId}`;
const WAIT_STATISTICS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMySQL/servers/{serverName}/waitStatistics";
const WAIT_STATISTIC_PATH = `${WAIT_STATISTICS_PATH}/{waitStatisticsId}`;

const subscriptionIdSchema = z.string().min(1).describe("The ID of the target subscription.");
const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .describe("The name of the resource group. The name is case insensitive.");
const serverNameSchema = z.string().min(1).describe("The name of the server.");

const serverPathShape = {
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupNameSchema,
  serverName: serverNameSchema,
};

const queryTextsListSchema = z
  .object({
    ...serverPathShape,
    queryIds: z
      .array(z.string())
      .min(1)
      .describe("The query identifiers, sent as repeated queryIds parameters."),
  })
  .strict();

const queryTextGetSchema = z
  .object({
    ...serverPathShape,
    queryId: z.string().min(1).describe("The Query-Store query identifier."),
  })
  .strict();

const topQueryStatisticsInputPropertiesSchema = z
  .object({
    aggregationFunction: z.string().min(1).describe("Aggregation function name."),
    aggregationWindow: z
      .string()
      .min(1)
      .describe("Aggregation interval type in ISO 8601 format."),
    numberOfTopQueries: z.number().int().describe("Max number of top queries to return."),
    observationEndTime: z.string().min(1).describe("Observation end time."),
    observationStartTime: z.string().min(1).describe("Observation start time."),
    observedMetric: z.string().min(1).describe("Observed metric name."),
  })
  .strict();

const topQueryStatisticsInputSchema: z.ZodType<TopQueryStatisticsInput> = z
  .object({
    properties: topQueryStatisticsInputPropertiesSchema.describe(
      "The properties for input to get top query statistics."
    ),
  })
  .strict();

const topQueryStatisticsListSchema = z
  .object({
    ...serverPathShape,
    body: topQueryStatisticsInputSchema.describe("The required parameters for retrieving top query statistics."),
  })
  .strict();

const topQueryStatisticsGetSchema = z
  .object({
    ...serverPathShape,
    queryStatisticId: z.string().min(1).describe("The Query Statistic identifier."),
  })
  .strict();

const waitStatisticsInputPropertiesSchema = z
  .object({
    aggregationWindow: z
      .string()
      .min(1)
      .describe("Aggregation interval type in ISO 8601 format."),
    observationEndTime: z.string().min(1).describe("Observation end time."),
    observationStartTime: z.string().min(1).describe("Observation start time."),
  })
  .strict();

const waitStatisticsInputSchema: z.ZodType<WaitStatisticsInput> = z
  .object({
    properties: waitStatisticsInputPropertiesSchema.describe(
      "The properties for input to get wait statistics."
    ),
  })
  .strict();

const waitStatisticsListSchema = z
  .object({
    ...serverPathShape,
    body: waitStatisticsInputSchema.describe("The required parameters for retrieving wait statistics."),
  })
  .strict();

const waitStatisticsGetSchema = z
  .object({
    ...serverPathShape,
    waitStatisticsId: z.string().min(1).describe("The Wait Statistic identifier."),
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

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: MySqlQueryPerformanceInsightsClient): readonly McpTool[] {
  return [
    {
      name: "query_texts_list_by_server",
      description:
        "Retrieve the Query-Store query texts for the specified queryIds on a MySQL server.",
      method: "GET",
      path: QUERY_TEXTS_PATH,
      operationId: "QueryTexts_ListByServer",
      inputSchema: queryTextsListSchema,
      handler: (input) =>
        run(
          queryTextsListSchema,
          input,
          async (parsed): Promise<QueryTextsResultList> =>
            client.queryTextsListByServer(
              {
                subscriptionId: parsed.subscriptionId,
                resourceGroupName: parsed.resourceGroupName,
                serverName: parsed.serverName,
              },
              parsed.queryIds
            )
        ),
    },
    {
      name: "query_texts_get",
      description: "Retrieve the Query-Store query text for a single queryId on a MySQL server.",
      method: "GET",
      path: QUERY_TEXT_PATH,
      operationId: "QueryTexts_Get",
      inputSchema: queryTextGetSchema,
      handler: (input) =>
        run(
          queryTextGetSchema,
          input,
          async (parsed): Promise<QueryText> =>
            client.queryTextsGet(
              {
                subscriptionId: parsed.subscriptionId,
                resourceGroupName: parsed.resourceGroupName,
                serverName: parsed.serverName,
              },
              parsed.queryId
            )
        ),
    },
    {
      name: "top_query_statistics_list_by_server",
      description:
        "Retrieve the Query-Store top queries for the specified metric and aggregation window.",
      method: "GET",
      path: TOP_QUERY_STATISTICS_PATH,
      operationId: "TopQueryStatistics_ListByServer",
      inputSchema: topQueryStatisticsListSchema,
      handler: (input) =>
        run(
          topQueryStatisticsListSchema,
          input,
          async (parsed): Promise<TopQueryStatisticsResultList> =>
            client.topQueryStatisticsListByServer(
              {
                subscriptionId: parsed.subscriptionId,
                resourceGroupName: parsed.resourceGroupName,
                serverName: parsed.serverName,
              },
              parsed.body
            )
        ),
    },
    {
      name: "top_query_statistics_get",
      description: "Retrieve the query statistic for the specified identifier.",
      method: "GET",
      path: TOP_QUERY_STATISTIC_PATH,
      operationId: "TopQueryStatistics_Get",
      inputSchema: topQueryStatisticsGetSchema,
      handler: (input) =>
        run(
          topQueryStatisticsGetSchema,
          input,
          async (parsed): Promise<QueryStatistic> =>
            client.topQueryStatisticsGet(
              {
                subscriptionId: parsed.subscriptionId,
                resourceGroupName: parsed.resourceGroupName,
                serverName: parsed.serverName,
              },
              parsed.queryStatisticId
            )
        ),
    },
    {
      name: "wait_statistics_list_by_server",
      description: "Retrieve wait statistics for the specified aggregation window on a MySQL server.",
      method: "GET",
      path: WAIT_STATISTICS_PATH,
      operationId: "WaitStatistics_ListByServer",
      inputSchema: waitStatisticsListSchema,
      handler: (input) =>
        run(
          waitStatisticsListSchema,
          input,
          async (parsed): Promise<WaitStatisticsResultList> =>
            client.waitStatisticsListByServer(
              {
                subscriptionId: parsed.subscriptionId,
                resourceGroupName: parsed.resourceGroupName,
                serverName: parsed.serverName,
              },
              parsed.body
            )
        ),
    },
    {
      name: "wait_statistics_get",
      description: "Retrieve the wait statistic for the specified identifier.",
      method: "GET",
      path: WAIT_STATISTIC_PATH,
      operationId: "WaitStatistics_Get",
      inputSchema: waitStatisticsGetSchema,
      handler: (input) =>
        run(
          waitStatisticsGetSchema,
          input,
          async (parsed): Promise<WaitStatistic> =>
            client.waitStatisticsGet(
              {
                subscriptionId: parsed.subscriptionId,
                resourceGroupName: parsed.resourceGroupName,
                serverName: parsed.serverName,
              },
              parsed.waitStatisticsId
            )
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: MySqlQueryPerformanceInsightsClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new MySqlQueryPerformanceInsightsClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new MySqlQueryPerformanceInsightsClient());
