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

/** Semantic MCP server exposing every operation of the Azure Virtual Router API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-virtualrouter-2019-11-01-swagger";
const SERVER_VERSION = "0.0.1";

const SUBSCRIPTION_BASE = "/subscriptions/{subscriptionId}/providers/Microsoft.Network/virtualRouters";
const RESOURCE_GROUP_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualRouters";
const ROUTER_BASE = `${RESOURCE_GROUP_BASE}/{virtualRouterName}`;
const PEERING_BASE = `${ROUTER_BASE}/peerings/{peeringName}`;

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("The subscription credentials which uniquely identify the Microsoft Azure subscription");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version override (defaults to 2019-11-01)");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w.()]+$/)
  .describe("The name of the resource group");

const virtualRouterNameSchema = z
  .string()
  .min(1)
  .max(80)
  .regex(/^[-\w.]+$/)
  .describe("The name of the Virtual Router");

const peeringNameSchema = z
  .string()
  .min(1)
  .max(80)
  .regex(/^[-\w.]+$/)
  .describe("The name of the peering");

const expandSchema = z.string().min(1).optional().describe("Expands referenced resources");

const subResourceSchema = z
  .object({
    id: z.string().min(1).optional().describe("Resource ID"),
  })
  .strict();

const provisioningStateSchema = z
  .enum(["Succeeded", "Updating", "Deleting", "Failed"])
  .optional()
  .describe("The current provisioning state");

const routerPropertiesSchema = z
  .object({
    hostedGateway: subResourceSchema.optional(),
    hostedSubnet: subResourceSchema.optional(),
    peerings: z.array(subResourceSchema).optional().describe("List of references to VirtualRouterPeerings"),
    provisioningState: provisioningStateSchema,
    virtualRouterAsn: z.number().int().min(0).max(4294967295).optional().describe("VirtualRouter ASN"),
    virtualRouterIps: z.array(z.string()).optional().describe("VirtualRouter IPs"),
  })
  .strict();

const routerSchema = z
  .object({
    id: z.string().min(1).optional().describe("Resource ID"),
    location: z.string().min(1).optional().describe("Resource location"),
    name: z.string().min(1).optional().describe("Resource name"),
    tags: z.record(z.string()).optional().describe("Resource tags"),
    type: z.string().min(1).optional().describe("Resource type"),
    etag: z.string().optional().describe("A unique read-only string that changes whenever the resource is updated"),
    properties: routerPropertiesSchema.optional(),
  })
  .strict();

const peeringPropertiesSchema = z
  .object({
    peerAsn: z.number().int().min(0).max(4294967295).optional().describe("Peer ASN"),
    peerIp: z.string().optional().describe("Peer IP"),
    provisioningState: provisioningStateSchema,
  })
  .strict();

const peeringSchema = z
  .object({
    id: z.string().min(1).optional().describe("Resource ID"),
    name: z
      .string()
      .min(1)
      .optional()
      .describe("Name of the virtual router peering that is unique within a virtual router"),
    type: z.string().min(1).optional().describe("Peering type"),
    etag: z.string().optional().describe("A unique read-only string that changes whenever the resource is updated"),
    properties: peeringPropertiesSchema.optional(),
  })
  .strict();

const subscriptionOnlySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const resourceGroupOnlySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const routerOnlySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    virtualRouterName: virtualRouterNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const routerGetSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    virtualRouterName: virtualRouterNameSchema,
    expand: expandSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const routerCreateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    virtualRouterName: virtualRouterNameSchema,
    virtualRouter: routerSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const peeringOnlySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    virtualRouterName: virtualRouterNameSchema,
    peeringName: peeringNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const peeringCreateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    virtualRouterName: virtualRouterNameSchema,
    peeringName: peeringNameSchema,
    peering: peeringSchema,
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
      name: "virtual_routers_list",
      description: "Gets all the Virtual Routers in a subscription.",
      method: "GET",
      path: SUBSCRIPTION_BASE,
      operationId: "VirtualRouters_List",
      inputSchema: subscriptionOnlySchema,
      handler: (input) =>
        run(subscriptionOnlySchema, input, async (parsed): Promise<VirtualRouterListResult> =>
          client.listVirtualRouters({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "virtual_routers_list_by_resource_group",
      description: "Lists all Virtual Routers in a resource group.",
      method: "GET",
      path: RESOURCE_GROUP_BASE,
      operationId: "VirtualRouters_ListByResourceGroup",
      inputSchema: resourceGroupOnlySchema,
      handler: (input) =>
        run(resourceGroupOnlySchema, input, async (parsed): Promise<VirtualRouterListResult> =>
          client.listVirtualRoutersByResourceGroup(parsed.resourceGroupName, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "virtual_routers_delete",
      description: "Deletes the specified Virtual Router (long running operation).",
      method: "DELETE",
      path: ROUTER_BASE,
      operationId: "VirtualRouters_Delete",
      inputSchema: routerOnlySchema,
      handler: (input) =>
        run(routerOnlySchema, input, async (parsed): Promise<null> => {
          await client.deleteVirtualRouter(
            { resourceGroupName: parsed.resourceGroupName, virtualRouterName: parsed.virtualRouterName },
            { apiVersion: parsed.apiVersion }
          );
          return null;
        }),
    },
    {
      name: "virtual_routers_get",
      description: "Gets the specified Virtual Router.",
      method: "GET",
      path: ROUTER_BASE,
      operationId: "VirtualRouters_Get",
      inputSchema: routerGetSchema,
      handler: (input) =>
        run(routerGetSchema, input, async (parsed): Promise<VirtualRouter> =>
          client.getVirtualRouter(
            { resourceGroupName: parsed.resourceGroupName, virtualRouterName: parsed.virtualRouterName },
            { apiVersion: parsed.apiVersion, expand: parsed.expand }
          )
        ),
    },
    {
      name: "virtual_routers_create_or_update",
      description: "Creates or updates the specified Virtual Router (long running operation).",
      method: "PUT",
      path: ROUTER_BASE,
      operationId: "VirtualRouters_CreateOrUpdate",
      inputSchema: routerCreateSchema,
      handler: (input) =>
        run(routerCreateSchema, input, async (parsed): Promise<VirtualRouter> => {
          const body: VirtualRouter = parsed.virtualRouter;
          return client.createOrUpdateVirtualRouter(
            { resourceGroupName: parsed.resourceGroupName, virtualRouterName: parsed.virtualRouterName },
            body,
            { apiVersion: parsed.apiVersion }
          );
        }),
    },
    {
      name: "virtual_router_peerings_list",
      description: "Lists all Virtual Router Peerings in a Virtual Router resource.",
      method: "GET",
      path: `${ROUTER_BASE}/peerings`,
      operationId: "VirtualRouterPeerings_List",
      inputSchema: routerOnlySchema,
      handler: (input) =>
        run(routerOnlySchema, input, async (parsed): Promise<VirtualRouterPeeringListResult> =>
          client.listPeerings(
            { resourceGroupName: parsed.resourceGroupName, virtualRouterName: parsed.virtualRouterName },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "virtual_router_peerings_delete",
      description: "Deletes the specified peering from a Virtual Router (long running operation).",
      method: "DELETE",
      path: PEERING_BASE,
      operationId: "VirtualRouterPeerings_Delete",
      inputSchema: peeringOnlySchema,
      handler: (input) =>
        run(peeringOnlySchema, input, async (parsed): Promise<null> => {
          await client.deletePeering(
            {
              resourceGroupName: parsed.resourceGroupName,
              virtualRouterName: parsed.virtualRouterName,
              peeringName: parsed.peeringName,
            },
            { apiVersion: parsed.apiVersion }
          );
          return null;
        }),
    },
    {
      name: "virtual_router_peerings_get",
      description: "Gets the specified Virtual Router Peering.",
      method: "GET",
      path: PEERING_BASE,
      operationId: "VirtualRouterPeerings_Get",
      inputSchema: peeringOnlySchema,
      handler: (input) =>
        run(peeringOnlySchema, input, async (parsed): Promise<VirtualRouterPeering> =>
          client.getPeering(
            {
              resourceGroupName: parsed.resourceGroupName,
              virtualRouterName: parsed.virtualRouterName,
              peeringName: parsed.peeringName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "virtual_router_peerings_create_or_update",
      description: "Creates or updates the specified Virtual Router Peering (long running operation).",
      method: "PUT",
      path: PEERING_BASE,
      operationId: "VirtualRouterPeerings_CreateOrUpdate",
      inputSchema: peeringCreateSchema,
      handler: (input) =>
        run(peeringCreateSchema, input, async (parsed): Promise<VirtualRouterPeering> => {
          const body: VirtualRouterPeering = parsed.peering;
          return client.createOrUpdatePeering(
            {
              resourceGroupName: parsed.resourceGroupName,
              virtualRouterName: parsed.virtualRouterName,
              peeringName: parsed.peeringName,
            },
            body,
            { apiVersion: parsed.apiVersion }
          );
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
