import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type MetricDefinitionListResult,
  type MetricListResult,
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

/** Semantic MCP server exposing every operation of the Azure SQL Database metrics API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-sql-metrics-2014-04-01-swagger";
const SERVER_VERSION = "0.0.1";

const SERVER_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}";
const DATABASE_BASE = `${SERVER_BASE}/databases/{databaseName}`;
const ELASTIC_POOL_BASE = `${SERVER_BASE}/elasticPools/{elasticPoolName}`;

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("The subscription ID that identifies an Azure subscription");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("The API version to use for the request (defaults to 2014-04-01)");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w.()]+$/)
  .describe("The name of the resource group that contains the resource");

const serverNameSchema = z
  .string()
  .min(1)
  .max(128)
  .describe("The name of the server");

const databaseNameSchema = z.string().min(1).max(128).describe("The name of the database");

const elasticPoolNameSchema = z.string().min(1).max(128).describe("The name of the elastic pool");

const filterSchema = z
  .string()
  .min(1)
  .describe("An OData filter expression that describes a subset of metrics to return");

const databaseSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serverName: serverNameSchema,
    databaseName: databaseNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const databaseMetricsSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serverName: serverNameSchema,
    databaseName: databaseNameSchema,
    filter: filterSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const elasticPoolSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serverName: serverNameSchema,
    elasticPoolName: elasticPoolNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const elasticPoolMetricsSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serverName: serverNameSchema,
    elasticPoolName: elasticPoolNameSchema,
    filter: filterSchema,
    apiVersion: apiVersionSchema,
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
      name: "databases_list_metric_definitions",
      description: "Returns database metric definitions.",
      method: "GET",
      path: `${DATABASE_BASE}/metricDefinitions`,
      operationId: "Databases_ListMetricDefinitions",
      inputSchema: databaseSchema,
      handler: (input) =>
        run(databaseSchema, input, async (parsed): Promise<MetricDefinitionListResult> =>
          client.listDatabaseMetricDefinitions(
            {
              resourceGroupName: parsed.resourceGroupName,
              serverName: parsed.serverName,
              databaseName: parsed.databaseName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "databases_list_metrics",
      description: "Returns database metrics filtered by an OData expression.",
      method: "GET",
      path: `${DATABASE_BASE}/metrics`,
      operationId: "Databases_ListMetrics",
      inputSchema: databaseMetricsSchema,
      handler: (input) =>
        run(databaseMetricsSchema, input, async (parsed): Promise<MetricListResult> =>
          client.listDatabaseMetrics(
            {
              resourceGroupName: parsed.resourceGroupName,
              serverName: parsed.serverName,
              databaseName: parsed.databaseName,
              filter: parsed.filter,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "elastic_pools_list_metric_definitions",
      description: "Returns elastic pool metric definitions.",
      method: "GET",
      path: `${ELASTIC_POOL_BASE}/metricDefinitions`,
      operationId: "ElasticPools_ListMetricDefinitions",
      inputSchema: elasticPoolSchema,
      handler: (input) =>
        run(elasticPoolSchema, input, async (parsed): Promise<MetricDefinitionListResult> =>
          client.listElasticPoolMetricDefinitions(
            {
              resourceGroupName: parsed.resourceGroupName,
              serverName: parsed.serverName,
              elasticPoolName: parsed.elasticPoolName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "elastic_pools_list_metrics",
      description: "Returns elastic pool metrics filtered by an OData expression.",
      method: "GET",
      path: `${ELASTIC_POOL_BASE}/metrics`,
      operationId: "ElasticPools_ListMetrics",
      inputSchema: elasticPoolMetricsSchema,
      handler: (input) =>
        run(elasticPoolMetricsSchema, input, async (parsed): Promise<MetricListResult> =>
          client.listElasticPoolMetrics(
            {
              resourceGroupName: parsed.resourceGroupName,
              serverName: parsed.serverName,
              elasticPoolName: parsed.elasticPoolName,
              filter: parsed.filter,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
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
