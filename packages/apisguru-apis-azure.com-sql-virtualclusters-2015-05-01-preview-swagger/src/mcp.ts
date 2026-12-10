import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type VirtualCluster,
  type VirtualClusterListResult,
  type VirtualClusterUpdate,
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

/** Semantic MCP server exposing every operation of the Azure SQL Virtual Clusters API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-sql-virtualclusters-2015-05-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionSchema = z
  .object({
    subscriptionId: z
      .string()
      .min(1)
      .describe("The Azure subscription ID that identifies a subscription"),
  })
  .strict();

const resourceGroupSchema = subscriptionSchema
  .extend({
    resourceGroupName: z
      .string()
      .min(1)
      .describe("The resource group that contains the virtual cluster"),
  })
  .strict();

const clusterSchema = resourceGroupSchema
  .extend({
    virtualClusterName: z.string().min(1).describe("The name of the virtual cluster"),
  })
  .strict();

const clusterUpdateSchema = clusterSchema
  .extend({
    body: z
      .object({
        tags: z.record(z.string()).optional().describe("Resource tags"),
        properties: z
          .object({
            family: z.string().optional().describe("Hardware generation family"),
          })
          .strict()
          .optional()
          .describe("Virtual cluster properties to update"),
      })
      .strict()
      .describe("The requested virtual cluster resource state"),
  })
  .strict();

type ClusterInput = z.infer<typeof clusterSchema>;
type ClusterUpdateInput = z.infer<typeof clusterUpdateSchema>;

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
      name: "virtual_clusters_list",
      description:
        "Gets a list of all virtualClusters in the subscription from GET /subscriptions/{subscriptionId}/providers/Microsoft.Sql/virtualClusters.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Sql/virtualClusters",
      operationId: "VirtualClusters_List",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, async (parsed): Promise<VirtualClusterListResult> =>
          client.listVirtualClusters({ subscriptionId: parsed.subscriptionId })
        ),
    },
    {
      name: "virtual_clusters_list_by_resource_group",
      description:
        "Gets a list of virtual clusters in a resource group from GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/virtualClusters.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/virtualClusters",
      operationId: "VirtualClusters_ListByResourceGroup",
      inputSchema: resourceGroupSchema,
      handler: (input) =>
        run(resourceGroupSchema, input, async (parsed): Promise<VirtualClusterListResult> =>
          client.listVirtualClustersByResourceGroup(parsed.resourceGroupName, {
            subscriptionId: parsed.subscriptionId,
          })
        ),
    },
    {
      name: "virtual_clusters_get",
      description:
        "Gets a virtual cluster from GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/virtualClusters/{virtualClusterName}.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/virtualClusters/{virtualClusterName}",
      operationId: "VirtualClusters_Get",
      inputSchema: clusterSchema,
      handler: (input) =>
        run(clusterSchema, input, async (parsed: ClusterInput): Promise<VirtualCluster> =>
          client.getVirtualCluster(parsed.resourceGroupName, parsed.virtualClusterName, {
            subscriptionId: parsed.subscriptionId,
          })
        ),
    },
    {
      name: "virtual_clusters_update",
      description:
        "Updates a virtual cluster with PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/virtualClusters/{virtualClusterName}.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/virtualClusters/{virtualClusterName}",
      operationId: "VirtualClusters_Update",
      inputSchema: clusterUpdateSchema,
      handler: (input) =>
        run(clusterUpdateSchema, input, async (parsed: ClusterUpdateInput): Promise<VirtualCluster> => {
          const body: VirtualClusterUpdate = parsed.body;
          return client.updateVirtualCluster(
            parsed.resourceGroupName,
            parsed.virtualClusterName,
            body,
            { subscriptionId: parsed.subscriptionId }
          );
        }),
    },
    {
      name: "virtual_clusters_delete",
      description:
        "Deletes a virtual cluster with DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/virtualClusters/{virtualClusterName}.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/virtualClusters/{virtualClusterName}",
      operationId: "VirtualClusters_Delete",
      inputSchema: clusterSchema,
      handler: (input) =>
        run(clusterSchema, input, async (parsed: ClusterInput): Promise<{ deleted: boolean }> => {
          await client.deleteVirtualCluster(parsed.resourceGroupName, parsed.virtualClusterName, {
            subscriptionId: parsed.subscriptionId,
          });
          return { deleted: true };
        }),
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
