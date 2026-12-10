import { z } from "zod";
import {
  ApiError,
  OrchidClient,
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

/** Summary entry returned by {@link McpServer.listTools}. */
export interface McpToolDescriptor {
  readonly name: string;
  readonly description: string;
  readonly inputSchema: z.ZodTypeAny;
}

/** Semantic MCP server exposing every operation of the recommended elastic pools API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly McpToolDescriptor[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-sql-recommendedelasticpools-2014-04-01-swagger";
const SERVER_VERSION = "0.0.1";

const SERVER_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}";
const POOL_BASE = `${SERVER_BASE}/recommendedElasticPools`;
const POOL_ITEM_BASE = `${POOL_BASE}/{recommendedElasticPoolName}`;

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("The subscription ID that identifies an Azure subscription.");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version override (defaults to 2014-04-01).");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w.()]+$/)
  .describe(
    "The name of the resource group that contains the resource. You can obtain this value from the Azure Resource Manager API or the portal."
  );

const serverNameSchema = z
  .string()
  .min(1)
  .max(128)
  .regex(/^[a-z0-9-]+$/)
  .describe("The name of the server.");

const recommendedElasticPoolNameSchema = z
  .string()
  .min(1)
  .max(128)
  .describe("The name of the recommended elastic pool.");

const serverParamsSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serverName: serverNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const poolParamsSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serverName: serverNameSchema,
    recommendedElasticPoolName: recommendedElasticPoolNameSchema,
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
      name: "recommended_elastic_pools_list_by_server",
      description: "Returns recommended elastic pools for a server.",
      method: "GET",
      path: POOL_BASE,
      operationId: "RecommendedElasticPools_ListByServer",
      inputSchema: serverParamsSchema,
      handler: (input) =>
        run(serverParamsSchema, input, async (parsed): Promise<RecommendedElasticPoolListResult> =>
          client.listByServer(
            { resourceGroupName: parsed.resourceGroupName, serverName: parsed.serverName },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "recommended_elastic_pools_get",
      description: "Gets a recommended elastic pool.",
      method: "GET",
      path: POOL_ITEM_BASE,
      operationId: "RecommendedElasticPools_Get",
      inputSchema: poolParamsSchema,
      handler: (input) =>
        run(poolParamsSchema, input, async (parsed): Promise<RecommendedElasticPool> =>
          client.get(
            {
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
      description: "Returns recommended elastic pool metrics.",
      method: "GET",
      path: `${POOL_ITEM_BASE}/metrics`,
      operationId: "RecommendedElasticPools_ListMetrics",
      inputSchema: poolParamsSchema,
      handler: (input) =>
        run(poolParamsSchema, input, async (parsed): Promise<RecommendedElasticPoolListMetricsResult> =>
          client.listMetrics(
            {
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
