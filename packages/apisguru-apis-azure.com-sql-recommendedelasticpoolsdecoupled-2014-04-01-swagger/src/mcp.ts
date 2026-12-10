import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type RecommendedElasticPool,
  type RecommendedElasticPoolListMetricsResult,
  type RecommendedElasticPoolListResult,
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

/** Semantic MCP server exposing every operation of the Azure SQL API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME =
  "apisguru-apis-azure.com-sql-recommendedelasticpoolsdecoupled-2014-04-01-swagger";
const SERVER_VERSION = "0.0.1";

const POOL_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/recommendedElasticPools";

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("The subscription ID that identifies an Azure subscription.");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .describe(
    "The name of the resource group that contains the resource. Obtain it from the Azure Resource Manager API or the portal."
  );

const serverNameSchema = z.string().min(1).describe("The name of the server.");

const poolNameSchema = z
  .string()
  .min(1)
  .describe("The name of the recommended elastic pool to be retrieved.");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("The API version to use for the request, e.g. 2014-04-01.");

const listByServerSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serverName: serverNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const getPoolSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serverName: serverNameSchema,
    recommendedElasticPoolName: poolNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const listMetricsSchema = getPoolSchema;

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
      name: "recommended_elastic_pools_list_by_server",
      description: `Returns recommended elastic pools for a server (GET ${POOL_PATH}).`,
      method: "GET",
      path: POOL_PATH,
      operationId: "RecommendedElasticPools_ListByServer",
      inputSchema: listByServerSchema,
      handler: (input) =>
        run(listByServerSchema, input, async (parsed): Promise<RecommendedElasticPoolListResult> =>
          client.recommendedElasticPoolsListByServer(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serverName: parsed.serverName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "recommended_elastic_pools_get",
      description: `Gets a recommended elastic pool (GET ${POOL_PATH}/{recommendedElasticPoolName}).`,
      method: "GET",
      path: `${POOL_PATH}/{recommendedElasticPoolName}`,
      operationId: "RecommendedElasticPools_Get",
      inputSchema: getPoolSchema,
      handler: (input) =>
        run(getPoolSchema, input, async (parsed): Promise<RecommendedElasticPool> =>
          client.recommendedElasticPoolsGet(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serverName: parsed.serverName,
              recommendedElasticPoolName: parsed.recommendedElasticPoolName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "recommended_elastic_pools_list_metrics",
      description: `Returns recommended elastic pool metrics (GET ${POOL_PATH}/{recommendedElasticPoolName}/metrics).`,
      method: "GET",
      path: `${POOL_PATH}/{recommendedElasticPoolName}/metrics`,
      operationId: "RecommendedElasticPools_ListMetrics",
      inputSchema: listMetricsSchema,
      handler: (input) =>
        run(
          listMetricsSchema,
          input,
          async (parsed): Promise<RecommendedElasticPoolListMetricsResult> =>
            client.recommendedElasticPoolsListMetrics(
              {
                subscriptionId: parsed.subscriptionId,
                resourceGroupName: parsed.resourceGroupName,
                serverName: parsed.serverName,
                recommendedElasticPoolName: parsed.recommendedElasticPoolName,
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
