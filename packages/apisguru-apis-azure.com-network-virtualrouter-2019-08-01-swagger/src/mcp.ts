import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type VirtualRouter,
  type VirtualRouterListResult,
  type VirtualRouterPeering,
  type VirtualRouterPeeringListResult,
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

/** Semantic MCP server exposing every operation of the Virtual Router API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-virtualrouter-2019-08-01-swagger";
const SERVER_VERSION = "2019-08-01";

const subscriptionId = z.string().min(1).optional().describe("Azure subscription id (defaults to the client one)");
const resourceGroupName = z.string().min(1).describe("The Azure resource group name");
const virtualRouterName = z.string().min(1).describe("The Virtual Router name");
const peeringName = z.string().min(1).describe("The Virtual Router Peering name");
const subResource = z.object({ id: z.string().optional() }).strict();
const provisioningState = z.enum(["Succeeded", "Updating", "Deleting", "Failed"]).optional();
const tagsObject = z
  .object({ tags: z.record(z.string(), z.string()).optional().describe("Resource tags") })
  .strict();
const virtualRouterBody = z
  .object({
    id: z.string().optional(),
    location: z.string().optional(),
    name: z.string().optional(),
    tags: z.record(z.string(), z.string()).optional(),
    type: z.string().optional(),
    etag: z.string().optional(),
    properties: z
      .object({
        hostedGateway: subResource.optional(),
        hostedSubnet: subResource.optional(),
        peerings: z.array(subResource).optional(),
        provisioningState,
        virtualRouterAsn: z.number().int().min(1).max(4294967295).optional(),
        virtualRouterIps: z.array(z.string()).optional(),
      })
      .strict()
      .optional(),
  })
  .strict();
const peeringBody = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    etag: z.string().optional(),
    properties: z
      .object({
        peerAsn: z.number().int().min(1).max(4294967295).optional(),
        peerIp: z.string().optional(),
        provisioningState,
      })
      .strict()
      .optional(),
  })
  .strict();

const listVirtualRoutersSchema = z.object({ subscriptionId }).strict();
const listByResourceGroupSchema = z.object({ subscriptionId, resourceGroupName }).strict();
const virtualRouterKeySchema = z.object({ subscriptionId, resourceGroupName, virtualRouterName }).strict();
const getVirtualRouterSchema = z
  .object({
    subscriptionId,
    resourceGroupName,
    virtualRouterName,
    expand: z.string().optional().describe("Expands referenced resources"),
  })
  .strict();
const updateVirtualRouterSchema = z
  .object({ subscriptionId, resourceGroupName, virtualRouterName, body: tagsObject })
  .strict();
const createVirtualRouterSchema = z
  .object({ subscriptionId, resourceGroupName, virtualRouterName, body: virtualRouterBody })
  .strict();
const listPeeringsSchema = z.object({ subscriptionId, resourceGroupName, virtualRouterName }).strict();
const peeringKeySchema = z
  .object({ subscriptionId, resourceGroupName, virtualRouterName, peeringName })
  .strict();
const updatePeeringSchema = z
  .object({ subscriptionId, resourceGroupName, virtualRouterName, peeringName, body: peeringBody })
  .strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "ok" }] };
  }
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
      name: "virtual_routers_list",
      description: "Gets all the Virtual Routers in a subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/virtualRouters",
      operationId: "VirtualRouters_List",
      inputSchema: listVirtualRoutersSchema,
      handler: (input) =>
        run(
          listVirtualRoutersSchema,
          input,
          async (parsed): Promise<VirtualRouterListResult> => client.listVirtualRouters(parsed.subscriptionId)
        ),
    },
    {
      name: "virtual_routers_list_by_resource_group",
      description: "Lists all Virtual Routers in a resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualRouters",
      operationId: "VirtualRouters_ListByResourceGroup",
      inputSchema: listByResourceGroupSchema,
      handler: (input) =>
        run(
          listByResourceGroupSchema,
          input,
          async (parsed): Promise<VirtualRouterListResult> =>
            client.listVirtualRoutersByResourceGroup(parsed.resourceGroupName, parsed.subscriptionId)
        ),
    },
    {
      name: "virtual_routers_delete",
      description: "Deletes the specified Virtual Router.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualRouters/{virtualRouterName}",
      operationId: "VirtualRouters_Delete",
      inputSchema: virtualRouterKeySchema,
      handler: (input) =>
        run(virtualRouterKeySchema, input, async (parsed): Promise<void> => {
          await client.deleteVirtualRouter(
            parsed.resourceGroupName,
            parsed.virtualRouterName,
            parsed.subscriptionId
          );
        }),
    },
    {
      name: "virtual_routers_get",
      description: "Gets the specified Virtual Router.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualRouters/{virtualRouterName}",
      operationId: "VirtualRouters_Get",
      inputSchema: getVirtualRouterSchema,
      handler: (input) =>
        run(
          getVirtualRouterSchema,
          input,
          async (parsed): Promise<VirtualRouter> =>
            client.getVirtualRouter({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              virtualRouterName: parsed.virtualRouterName,
              expand: parsed.expand,
            })
        ),
    },
    {
      name: "virtual_routers_update",
      description: "Updates a Virtual Router.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualRouters/{virtualRouterName}",
      operationId: "VirtualRouters_Update",
      inputSchema: updateVirtualRouterSchema,
      handler: (input) =>
        run(
          updateVirtualRouterSchema,
          input,
          async (parsed): Promise<VirtualRouter> =>
            client.updateVirtualRouter(
              parsed.resourceGroupName,
              parsed.virtualRouterName,
              parsed.body,
              parsed.subscriptionId
            )
        ),
    },
    {
      name: "virtual_routers_create_or_update",
      description: "Creates or updates the specified Virtual Router.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualRouters/{virtualRouterName}",
      operationId: "VirtualRouters_CreateOrUpdate",
      inputSchema: createVirtualRouterSchema,
      handler: (input) =>
        run(
          createVirtualRouterSchema,
          input,
          async (parsed): Promise<VirtualRouter> =>
            client.createOrUpdateVirtualRouter(
              parsed.resourceGroupName,
              parsed.virtualRouterName,
              parsed.body,
              parsed.subscriptionId
            )
        ),
    },
    {
      name: "virtual_router_peerings_list",
      description: "Lists all Virtual Router Peerings in a Virtual Router resource.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualRouters/{virtualRouterName}/peerings",
      operationId: "VirtualRouterPeerings_List",
      inputSchema: listPeeringsSchema,
      handler: (input) =>
        run(
          listPeeringsSchema,
          input,
          async (parsed): Promise<VirtualRouterPeeringListResult> =>
            client.listPeerings(parsed.resourceGroupName, parsed.virtualRouterName, parsed.subscriptionId)
        ),
    },
    {
      name: "virtual_router_peerings_delete",
      description: "Deletes the specified peering from a Virtual Router.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualRouters/{virtualRouterName}/peerings/{peeringName}",
      operationId: "VirtualRouterPeerings_Delete",
      inputSchema: peeringKeySchema,
      handler: (input) =>
        run(peeringKeySchema, input, async (parsed): Promise<void> => {
          await client.deletePeering(
            parsed.resourceGroupName,
            parsed.virtualRouterName,
            parsed.peeringName,
            parsed.subscriptionId
          );
        }),
    },
    {
      name: "virtual_router_peerings_get",
      description: "Gets the specified Virtual Router Peering.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualRouters/{virtualRouterName}/peerings/{peeringName}",
      operationId: "VirtualRouterPeerings_Get",
      inputSchema: peeringKeySchema,
      handler: (input) =>
        run(
          peeringKeySchema,
          input,
          async (parsed): Promise<VirtualRouterPeering> =>
            client.getPeering(
              parsed.resourceGroupName,
              parsed.virtualRouterName,
              parsed.peeringName,
              parsed.subscriptionId
            )
        ),
    },
    {
      name: "virtual_router_peerings_update",
      description: "Updates a Virtual Router Peering.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualRouters/{virtualRouterName}/peerings/{peeringName}",
      operationId: "VirtualRouterPeerings_Update",
      inputSchema: updatePeeringSchema,
      handler: (input) =>
        run(
          updatePeeringSchema,
          input,
          async (parsed): Promise<VirtualRouterPeering> =>
            client.updatePeering(
              parsed.resourceGroupName,
              parsed.virtualRouterName,
              parsed.peeringName,
              parsed.body,
              parsed.subscriptionId
            )
        ),
    },
    {
      name: "virtual_router_peerings_create_or_update",
      description: "Creates or updates the specified Virtual Router Peering.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualRouters/{virtualRouterName}/peerings/{peeringName}",
      operationId: "VirtualRouterPeerings_CreateOrUpdate",
      inputSchema: updatePeeringSchema,
      handler: (input) =>
        run(
          updatePeeringSchema,
          input,
          async (parsed): Promise<VirtualRouterPeering> =>
            client.createOrUpdatePeering(
              parsed.resourceGroupName,
              parsed.virtualRouterName,
              parsed.peeringName,
              parsed.body,
              parsed.subscriptionId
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

export type { ClientOptions };
