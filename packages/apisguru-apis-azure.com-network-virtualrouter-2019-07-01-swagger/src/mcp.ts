import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions } from "./client";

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

/** Semantic MCP server exposing every operation of the Azure Virtual Router API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-virtualrouter-2019-07-01-swagger";
const SERVER_VERSION = "0.0.1";

const ROUTERS = "/subscriptions/{subscriptionId}/providers/Microsoft.Network/virtualRouters";
const RG_ROUTERS =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualRouters";
const ROUTER = `${RG_ROUTERS}/{virtualRouterName}`;
const PEERINGS = `${ROUTER}/peerings`;
const PEERING = `${PEERINGS}/{peeringName}`;

const id = z.string().min(1);
const subresourceSchema = z.object({ id: z.string().optional() }).strict();
const tagsSchema = z.object({ tags: z.record(z.string()).optional() }).strict();
const provisioningStateSchema = z.enum(["Succeeded", "Updating", "Deleting", "Failed"]);

const virtualRouterSchema = z
  .object({
    id: z.string().optional(),
    location: z.string().optional(),
    name: z.string().optional(),
    tags: z.record(z.string()).optional(),
    type: z.string().optional(),
    etag: z.string().optional(),
    properties: z
      .object({
        hostedGateway: subresourceSchema.optional(),
        hostedSubnet: subresourceSchema.optional(),
        peerings: z.array(subresourceSchema).optional(),
        provisioningState: provisioningStateSchema.optional(),
        virtualRouterAsn: z.number().int().min(1).max(4294967295).optional(),
        virtualRouterIps: z.array(z.string()).optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const peeringSchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    etag: z.string().optional(),
    properties: z
      .object({
        peerAsn: z.number().int().min(1).max(4294967295).optional(),
        peerIp: z.string().optional(),
        provisioningState: provisioningStateSchema.optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const routerListSchema = z.object({ subscriptionId: id }).strict();
const routerByGroupSchema = z.object({ subscriptionId: id, resourceGroupName: id }).strict();
const routerNameSchema = z
  .object({ subscriptionId: id, resourceGroupName: id, virtualRouterName: id })
  .strict();
const routerGetSchema = z
  .object({ subscriptionId: id, resourceGroupName: id, virtualRouterName: id, expand: z.string().optional() })
  .strict();
const routerUpdateSchema = z
  .object({ subscriptionId: id, resourceGroupName: id, virtualRouterName: id, body: tagsSchema })
  .strict();
const routerPutSchema = z
  .object({ subscriptionId: id, resourceGroupName: id, virtualRouterName: id, body: virtualRouterSchema })
  .strict();
const peeringNameSchema = z
  .object({ subscriptionId: id, resourceGroupName: id, virtualRouterName: id, peeringName: id })
  .strict();
const peeringUpdateSchema = z
  .object({
    subscriptionId: id,
    resourceGroupName: id,
    virtualRouterName: id,
    peeringName: id,
    body: peeringSchema,
  })
  .strict();
const peeringPutSchema = peeringUpdateSchema;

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
      name: "virtual_routers_list",
      description: "Gets all the Virtual Routers in a subscription.",
      method: "GET",
      path: ROUTERS,
      operationId: "VirtualRouters_List",
      inputSchema: routerListSchema,
      handler: (input) =>
        run(routerListSchema, input, (parsed) => client.virtualRoutersList({ subscriptionId: parsed.subscriptionId })),
    },
    {
      name: "virtual_routers_list_by_resource_group",
      description: "Lists all Virtual Routers in a resource group.",
      method: "GET",
      path: RG_ROUTERS,
      operationId: "VirtualRouters_ListByResourceGroup",
      inputSchema: routerByGroupSchema,
      handler: (input) =>
        run(routerByGroupSchema, input, (parsed) =>
          client.virtualRoutersListByResourceGroup({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
          })
        ),
    },
    {
      name: "virtual_routers_delete",
      description: "Deletes the specified Virtual Router.",
      method: "DELETE",
      path: ROUTER,
      operationId: "VirtualRouters_Delete",
      inputSchema: routerNameSchema,
      handler: (input) =>
        run(routerNameSchema, input, async (parsed) => {
          await client.virtualRoutersDelete(parsed);
          return { deleted: true, virtualRouterName: parsed.virtualRouterName };
        }),
    },
    {
      name: "virtual_routers_get",
      description: "Gets the specified Virtual Router.",
      method: "GET",
      path: ROUTER,
      operationId: "VirtualRouters_Get",
      inputSchema: routerGetSchema,
      handler: (input) => run(routerGetSchema, input, (parsed) => client.virtualRoutersGet(parsed)),
    },
    {
      name: "virtual_routers_update",
      description: "Updates a Virtual Router's tags.",
      method: "PATCH",
      path: ROUTER,
      operationId: "VirtualRouters_Update",
      inputSchema: routerUpdateSchema,
      handler: (input) => run(routerUpdateSchema, input, (parsed) => client.virtualRoutersUpdate(parsed)),
    },
    {
      name: "virtual_routers_create_or_update",
      description: "Creates or updates the specified Virtual Router.",
      method: "PUT",
      path: ROUTER,
      operationId: "VirtualRouters_CreateOrUpdate",
      inputSchema: routerPutSchema,
      handler: (input) =>
        run(routerPutSchema, input, (parsed) => client.virtualRoutersCreateOrUpdate(parsed)),
    },
    {
      name: "virtual_router_peerings_list",
      description: "Lists all Virtual Router Peerings in a Virtual Router resource.",
      method: "GET",
      path: PEERINGS,
      operationId: "VirtualRouterPeerings_List",
      inputSchema: routerNameSchema,
      handler: (input) =>
        run(routerNameSchema, input, (parsed) => client.virtualRouterPeeringsList(parsed)),
    },
    {
      name: "virtual_router_peerings_delete",
      description: "Deletes the specified peering from a Virtual Router.",
      method: "DELETE",
      path: PEERING,
      operationId: "VirtualRouterPeerings_Delete",
      inputSchema: peeringNameSchema,
      handler: (input) =>
        run(peeringNameSchema, input, async (parsed) => {
          await client.virtualRouterPeeringsDelete(parsed);
          return { deleted: true, peeringName: parsed.peeringName };
        }),
    },
    {
      name: "virtual_router_peerings_get",
      description: "Gets the specified Virtual Router Peering.",
      method: "GET",
      path: PEERING,
      operationId: "VirtualRouterPeerings_Get",
      inputSchema: peeringNameSchema,
      handler: (input) => run(peeringNameSchema, input, (parsed) => client.virtualRouterPeeringsGet(parsed)),
    },
    {
      name: "virtual_router_peerings_update",
      description: "Updates a Virtual Router Peering.",
      method: "PATCH",
      path: PEERING,
      operationId: "VirtualRouterPeerings_Update",
      inputSchema: peeringUpdateSchema,
      handler: (input) =>
        run(peeringUpdateSchema, input, (parsed) => client.virtualRouterPeeringsUpdate(parsed)),
    },
    {
      name: "virtual_router_peerings_create_or_update",
      description: "Creates or updates the specified Virtual Router Peering.",
      method: "PUT",
      path: PEERING,
      operationId: "VirtualRouterPeerings_CreateOrUpdate",
      inputSchema: peeringPutSchema,
      handler: (input) =>
        run(peeringPutSchema, input, (parsed) => client.virtualRouterPeeringsCreateOrUpdate(parsed)),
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
