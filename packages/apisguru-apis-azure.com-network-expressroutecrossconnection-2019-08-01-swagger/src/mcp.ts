import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type CrossConnectionScope,
  type DeviceScope,
  type ExpressRouteCrossConnection,
  type ExpressRouteCrossConnectionPeering,
  type PeeringScope,
  type ResourceGroupScope,
  type SubscriptionScope,
  type TagsObject,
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

/** Semantic MCP server exposing every operation of the ExpressRouteCrossConnection API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-expressroutecrossconnection-2019-08-01-swagger";
const SERVER_VERSION = "2019-08-01";

const subscriptionId = z
  .string()
  .min(1)
  .describe("The subscription credentials which uniquely identify the Microsoft Azure subscription.");
const resourceGroupName = z.string().min(1).describe("The name of the resource group.");
const crossConnectionName = z
  .string()
  .min(1)
  .describe("The name of the ExpressRouteCrossConnection (service key of the circuit).");
const peeringName = z.string().min(1).describe("The name of the peering, e.g. AzurePrivatePeering.");
const devicePath = z.string().min(1).describe("The path of the device, e.g. primary.");

const tagsObjectSchema = z
  .object({
    tags: z.record(z.string()).optional().describe("Resource tags."),
  })
  .strict();

const expressRouteCircuitReferenceSchema = z
  .object({
    id: z.string().optional().describe("Corresponding Express Route Circuit Id."),
  })
  .strict();

const peeringConfigSchema = z
  .object({
    advertisedPublicPrefixes: z.array(z.string()).optional(),
    advertisedCommunities: z.array(z.string()).optional(),
    advertisedPublicPrefixesState: z.string().optional(),
    customerASN: z.number().int().optional(),
    legacyMode: z.number().int().optional(),
    routingRegistryName: z.string().optional(),
  })
  .strict();

const ipv6PeeringConfigSchema = z
  .object({
    primaryPeerAddressPrefix: z.string().optional(),
    secondaryPeerAddressPrefix: z.string().optional(),
    state: z.string().optional(),
    microsoftPeeringConfig: peeringConfigSchema.optional(),
    routeFilter: expressRouteCircuitReferenceSchema.optional(),
  })
  .strict();

const peeringPropertiesSchema = z
  .object({
    azureASN: z.number().int().optional(),
    gatewayManagerEtag: z.string().optional(),
    ipv6PeeringConfig: ipv6PeeringConfigSchema.optional(),
    lastModifiedBy: z.string().optional(),
    microsoftPeeringConfig: peeringConfigSchema.optional(),
    peerASN: z.number().int().optional(),
    peeringType: z.enum(["AzurePublicPeering", "AzurePrivatePeering", "MicrosoftPeering"]).optional(),
    primaryAzurePort: z.string().optional(),
    primaryPeerAddressPrefix: z.string().optional(),
    provisioningState: z.enum(["Succeeded", "Updating", "Deleting", "Failed"]).optional(),
    secondaryAzurePort: z.string().optional(),
    secondaryPeerAddressPrefix: z.string().optional(),
    sharedKey: z.string().optional(),
    state: z.enum(["Disabled", "Enabled"]).optional(),
    vlanId: z.number().int().optional(),
  })
  .strict();

const crossConnectionPeeringSchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    etag: z.string().optional(),
    properties: peeringPropertiesSchema.optional(),
  })
  .strict();

const crossConnectionPropertiesSchema = z
  .object({
    bandwidthInMbps: z.number().int().optional(),
    expressRouteCircuit: expressRouteCircuitReferenceSchema.optional(),
    peeringLocation: z.string().optional(),
    peerings: z.array(crossConnectionPeeringSchema).optional(),
    primaryAzurePort: z.string().optional(),
    provisioningState: z.enum(["Succeeded", "Updating", "Deleting", "Failed"]).optional(),
    sTag: z.number().int().optional(),
    secondaryAzurePort: z.string().optional(),
    serviceProviderNotes: z.string().optional(),
    serviceProviderProvisioningState: z
      .enum(["NotProvisioned", "Provisioning", "Provisioned", "Deprovisioning"])
      .optional(),
  })
  .strict();

const crossConnectionSchema = z
  .object({
    id: z.string().optional(),
    location: z.string().optional(),
    name: z.string().optional(),
    tags: z.record(z.string()).optional(),
    type: z.string().optional(),
    etag: z.string().optional(),
    properties: crossConnectionPropertiesSchema.optional(),
  })
  .strict();

const subscriptionScopeSchema = z.object({ subscriptionId }).strict();
const resourceGroupScopeSchema = z.object({ subscriptionId, resourceGroupName }).strict();
const crossConnectionScopeSchema = z.object({ subscriptionId, resourceGroupName, crossConnectionName }).strict();
const peeringScopeSchema = z
  .object({ subscriptionId, resourceGroupName, crossConnectionName, peeringName })
  .strict();
const deviceScopeSchema = z
  .object({ subscriptionId, resourceGroupName, crossConnectionName, peeringName, devicePath })
  .strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "null" }] };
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
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(new Error(parsed.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`).join("; ")));
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "express_route_cross_connections_list",
      description:
        "Retrieves all the ExpressRouteCrossConnections in a subscription (GET expressRouteCrossConnections).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteCrossConnections",
      operationId: "ExpressRouteCrossConnections_List",
      inputSchema: subscriptionScopeSchema,
      handler: (input) =>
        run(subscriptionScopeSchema, input, async (parsed) =>
          client.listExpressRouteCrossConnections(parsed as SubscriptionScope)
        ),
    },
    {
      name: "express_route_cross_connections_list_by_resource_group",
      description: "Retrieves all the ExpressRouteCrossConnections in a resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCrossConnections",
      operationId: "ExpressRouteCrossConnections_ListByResourceGroup",
      inputSchema: resourceGroupScopeSchema,
      handler: (input) =>
        run(resourceGroupScopeSchema, input, async (parsed) =>
          client.listByResourceGroup(parsed as ResourceGroupScope)
        ),
    },
    {
      name: "express_route_cross_connections_get",
      description: "Gets details about the specified ExpressRouteCrossConnection.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCrossConnections/{crossConnectionName}",
      operationId: "ExpressRouteCrossConnections_Get",
      inputSchema: crossConnectionScopeSchema,
      handler: (input) =>
        run(crossConnectionScopeSchema, input, async (parsed) =>
          client.getExpressRouteCrossConnection(parsed as CrossConnectionScope)
        ),
    },
    {
      name: "express_route_cross_connections_update_tags",
      description: "Updates an express route cross connection tags.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCrossConnections/{crossConnectionName}",
      operationId: "ExpressRouteCrossConnections_UpdateTags",
      inputSchema: crossConnectionScopeSchema.extend({ body: tagsObjectSchema }),
      handler: (input) =>
        run(
          crossConnectionScopeSchema.extend({ body: tagsObjectSchema }),
          input,
          async (parsed) =>
            client.updateTags(parsed as CrossConnectionScope, parsed.body as TagsObject)
        ),
    },
    {
      name: "express_route_cross_connections_create_or_update",
      description: "Update the specified ExpressRouteCrossConnection.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCrossConnections/{crossConnectionName}",
      operationId: "ExpressRouteCrossConnections_CreateOrUpdate",
      inputSchema: crossConnectionScopeSchema.extend({ body: crossConnectionSchema }),
      handler: (input) =>
        run(
          crossConnectionScopeSchema.extend({ body: crossConnectionSchema }),
          input,
          async (parsed) =>
            client.createOrUpdate(parsed as CrossConnectionScope, parsed.body as ExpressRouteCrossConnection)
        ),
    },
    {
      name: "express_route_cross_connection_peerings_list",
      description: "Gets all peerings in a specified ExpressRouteCrossConnection.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCrossConnections/{crossConnectionName}/peerings",
      operationId: "ExpressRouteCrossConnectionPeerings_List",
      inputSchema: crossConnectionScopeSchema,
      handler: (input) =>
        run(crossConnectionScopeSchema, input, async (parsed) =>
          client.listPeerings(parsed as CrossConnectionScope)
        ),
    },
    {
      name: "express_route_cross_connection_peerings_delete",
      description: "Deletes the specified peering from the ExpressRouteCrossConnection.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCrossConnections/{crossConnectionName}/peerings/{peeringName}",
      operationId: "ExpressRouteCrossConnectionPeerings_Delete",
      inputSchema: peeringScopeSchema,
      handler: (input) =>
        run(peeringScopeSchema, input, async (parsed) => {
          await client.deletePeering(parsed as PeeringScope);
          return { deleted: true, peeringName: parsed.peeringName };
        }),
    },
    {
      name: "express_route_cross_connection_peerings_get",
      description: "Gets the specified peering for the ExpressRouteCrossConnection.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCrossConnections/{crossConnectionName}/peerings/{peeringName}",
      operationId: "ExpressRouteCrossConnectionPeerings_Get",
      inputSchema: peeringScopeSchema,
      handler: (input) =>
        run(peeringScopeSchema, input, async (parsed) => client.getPeering(parsed as PeeringScope)),
    },
    {
      name: "express_route_cross_connection_peerings_create_or_update",
      description: "Creates or updates a peering in the specified ExpressRouteCrossConnection.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCrossConnections/{crossConnectionName}/peerings/{peeringName}",
      operationId: "ExpressRouteCrossConnectionPeerings_CreateOrUpdate",
      inputSchema: peeringScopeSchema.extend({ body: crossConnectionPeeringSchema }),
      handler: (input) =>
        run(
          peeringScopeSchema.extend({ body: crossConnectionPeeringSchema }),
          input,
          async (parsed) =>
            client.createOrUpdatePeering(
              parsed as PeeringScope,
              parsed.body as ExpressRouteCrossConnectionPeering
            )
        ),
    },
    {
      name: "express_route_cross_connections_list_arp_table",
      description:
        "Gets the currently advertised ARP table associated with the express route cross connection in a resource group.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCrossConnections/{crossConnectionName}/peerings/{peeringName}/arpTables/{devicePath}",
      operationId: "ExpressRouteCrossConnections_ListArpTable",
      inputSchema: deviceScopeSchema,
      handler: (input) =>
        run(deviceScopeSchema, input, async (parsed) => client.listArpTable(parsed as DeviceScope)),
    },
    {
      name: "express_route_cross_connections_list_routes_table",
      description:
        "Gets the currently advertised routes table associated with the express route cross connection in a resource group.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCrossConnections/{crossConnectionName}/peerings/{peeringName}/routeTables/{devicePath}",
      operationId: "ExpressRouteCrossConnections_ListRoutesTable",
      inputSchema: deviceScopeSchema,
      handler: (input) =>
        run(deviceScopeSchema, input, async (parsed) => client.listRoutesTable(parsed as DeviceScope)),
    },
    {
      name: "express_route_cross_connections_list_routes_table_summary",
      description: "Gets the route table summary associated with the express route cross connection in a resource group.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCrossConnections/{crossConnectionName}/peerings/{peeringName}/routeTablesSummary/{devicePath}",
      operationId: "ExpressRouteCrossConnections_ListRoutesTableSummary",
      inputSchema: deviceScopeSchema,
      handler: (input) =>
        run(deviceScopeSchema, input, async (parsed) => client.listRoutesTableSummary(parsed as DeviceScope)),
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
