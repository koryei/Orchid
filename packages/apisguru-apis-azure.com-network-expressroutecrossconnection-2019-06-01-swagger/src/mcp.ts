import { z } from "zod";
import {
  ApiError,
  ExpressRouteCrossConnectionClient,
  type ClientOptions,
  type ExpressRouteCrossConnection,
  type ExpressRouteCrossConnectionPeering,
  type ExpressRouteCrossConnectionsArpTable,
  type ExpressRouteCrossConnectionsRouteTable,
  type ExpressRouteCrossConnectionsRoutesTableSummaryListResult,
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

/** A listed MCP tool descriptor. */
export interface McpToolDescriptor {
  readonly name: string;
  readonly description: string;
  readonly inputSchema: z.ZodTypeAny;
}

/** Semantic MCP server exposing every operation of the ExpressRouteCrossConnection API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly McpToolDescriptor[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-expressroutecrossconnection-2019-06-01-swagger";
const SERVER_VERSION = "0.0.1";

const SUBSCRIPTION_PATH = "/subscriptions/{subscriptionId}";
const CROSS_CONNECTIONS_PATH = `${SUBSCRIPTION_PATH}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCrossConnections`;
const CROSS_CONNECTION_PATH = `${CROSS_CONNECTIONS_PATH}/{crossConnectionName}`;
const PEERING_PATH = `${CROSS_CONNECTION_PATH}/peerings/{peeringName}`;

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("The subscription credentials which uniquely identify the Microsoft Azure subscription.");
const resourceGroupNameSchema = z.string().min(1).describe("The name of the resource group.");
const crossConnectionNameSchema = z
  .string()
  .min(1)
  .describe("The name of the ExpressRouteCrossConnection (service key of the circuit).");
const peeringNameSchema = z.string().min(1).describe("The name of the peering, e.g. AzurePrivatePeering.");
const devicePathFieldSchema = z.string().min(1).describe("The path of the device, e.g. primary or secondary.");
const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Overrides the default api-version query parameter (2019-06-01).");

const tagsObjectSchema = z
  .object({ tags: z.record(z.string()).optional().describe("Resource tags.") })
  .strict();

const peeringSchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    etag: z.string().optional(),
    properties: z
      .object({
        azureASN: z.number().optional(),
        gatewayManagerEtag: z.string().optional(),
        lastModifiedBy: z.string().optional(),
        peerASN: z.number().min(1).max(4294967295).optional(),
        peeringType: z.enum(["AzurePublicPeering", "AzurePrivatePeering", "MicrosoftPeering"]).optional(),
        primaryAzurePort: z.string().optional(),
        primaryPeerAddressPrefix: z.string().optional(),
        provisioningState: z.string().optional(),
        secondaryAzurePort: z.string().optional(),
        secondaryPeerAddressPrefix: z.string().optional(),
        sharedKey: z.string().optional(),
        state: z.enum(["Disabled", "Enabled"]).optional(),
        vlanId: z.number().int().optional(),
        ipv6PeeringConfig: z
          .object({
            primaryPeerAddressPrefix: z.string().optional(),
            secondaryPeerAddressPrefix: z.string().optional(),
            state: z.enum(["Disabled", "Enabled"]).optional(),
          })
          .strict()
          .optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const crossConnectionSchema = z
  .object({
    id: z.string().optional(),
    location: z.string().optional(),
    name: z.string().optional(),
    tags: z.record(z.string()).optional(),
    properties: z
      .object({
        bandwidthInMbps: z.number().int().optional(),
        expressRouteCircuit: z.object({ id: z.string().optional() }).strict().optional(),
        peeringLocation: z.string().optional(),
        peerings: z.array(peeringSchema).optional(),
        serviceProviderNotes: z.string().optional(),
        serviceProviderProvisioningState: z
          .enum(["NotProvisioned", "Provisioning", "Provisioned", "Deprovisioning"])
          .optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const listSchema = z.object({ subscriptionId: subscriptionIdSchema, apiVersion: apiVersionSchema }).strict();

const listByResourceGroupSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const crossConnectionPathSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    crossConnectionName: crossConnectionNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const updateTagsSchema = crossConnectionPathSchema
  .extend({ body: tagsObjectSchema.describe("Tags object for patch operations.") })
  .strict();

const createOrUpdateSchema = crossConnectionPathSchema
  .extend({ body: crossConnectionSchema.describe("ExpressRouteCrossConnection resource payload.") })
  .strict();

const peeringPathSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    crossConnectionName: crossConnectionNameSchema,
    peeringName: peeringNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const createOrUpdatePeeringSchema = peeringPathSchema
  .extend({ body: peeringSchema.describe("ExpressRouteCrossConnection peering payload.") })
  .strict();

const devicePathSchema = peeringPathSchema
  .extend({ devicePath: devicePathFieldSchema })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  const text = status > 0 ? `${status}: ${message}` : message;
  return { content: [{ type: "text", text }], isError: true };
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

function callOptions(parsed: { apiVersion?: string }): { apiVersion?: string } {
  return parsed.apiVersion === undefined ? {} : { apiVersion: parsed.apiVersion };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: ExpressRouteCrossConnectionClient): readonly McpTool[] {
  return [
    {
      name: "express_route_cross_connections_list",
      description:
        "Retrieves all the ExpressRouteCrossConnections in a subscription. Calls GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteCrossConnections.",
      method: "GET",
      path: SUBSCRIPTION_PATH + "/providers/Microsoft.Network/expressRouteCrossConnections",
      operationId: "ExpressRouteCrossConnections_List",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, (parsed) => client.listCrossConnections(parsed.subscriptionId, callOptions(parsed))),
    },
    {
      name: "express_route_cross_connections_list_by_resource_group",
      description:
        "Retrieves all the ExpressRouteCrossConnections in a resource group. Calls GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCrossConnections.",
      method: "GET",
      path: CROSS_CONNECTIONS_PATH,
      operationId: "ExpressRouteCrossConnections_ListByResourceGroup",
      inputSchema: listByResourceGroupSchema,
      handler: (input) =>
        run(listByResourceGroupSchema, input, (parsed) =>
          client.listCrossConnectionsByResourceGroup(parsed.subscriptionId, parsed.resourceGroupName, callOptions(parsed))
        ),
    },
    {
      name: "express_route_cross_connections_get",
      description:
        "Gets details about the specified ExpressRouteCrossConnection. Calls GET .../expressRouteCrossConnections/{crossConnectionName}.",
      method: "GET",
      path: CROSS_CONNECTION_PATH,
      operationId: "ExpressRouteCrossConnections_Get",
      inputSchema: crossConnectionPathSchema,
      handler: (input) =>
        run(crossConnectionPathSchema, input, (parsed): Promise<ExpressRouteCrossConnection> =>
          client.getCrossConnection(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.crossConnectionName,
            callOptions(parsed)
          )
        ),
    },
    {
      name: "express_route_cross_connections_update_tags",
      description:
        "Updates an ExpressRoute cross connection tags. Calls PATCH .../expressRouteCrossConnections/{crossConnectionName}.",
      method: "PATCH",
      path: CROSS_CONNECTION_PATH,
      operationId: "ExpressRouteCrossConnections_UpdateTags",
      inputSchema: updateTagsSchema,
      handler: (input) =>
        run(updateTagsSchema, input, (parsed): Promise<ExpressRouteCrossConnection> =>
          client.updateCrossConnectionTags(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.crossConnectionName,
            parsed.body as TagsObject,
            callOptions(parsed)
          )
        ),
    },
    {
      name: "express_route_cross_connections_create_or_update",
      description:
        "Updates the specified ExpressRouteCrossConnection. Calls PUT .../expressRouteCrossConnections/{crossConnectionName}.",
      method: "PUT",
      path: CROSS_CONNECTION_PATH,
      operationId: "ExpressRouteCrossConnections_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(createOrUpdateSchema, input, (parsed): Promise<ExpressRouteCrossConnection> =>
          client.createOrUpdateCrossConnection(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.crossConnectionName,
            parsed.body as ExpressRouteCrossConnection,
            callOptions(parsed)
          )
        ),
    },
    {
      name: "express_route_cross_connection_peerings_list",
      description:
        "Gets all peerings in a specified ExpressRouteCrossConnection. Calls GET .../expressRouteCrossConnections/{crossConnectionName}/peerings.",
      method: "GET",
      path: `${CROSS_CONNECTION_PATH}/peerings`,
      operationId: "ExpressRouteCrossConnectionPeerings_List",
      inputSchema: crossConnectionPathSchema,
      handler: (input) =>
        run(crossConnectionPathSchema, input, (parsed) =>
          client.listPeerings(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.crossConnectionName,
            callOptions(parsed)
          )
        ),
    },
    {
      name: "express_route_cross_connection_peerings_get",
      description:
        "Gets the specified peering for the ExpressRouteCrossConnection. Calls GET .../peerings/{peeringName}.",
      method: "GET",
      path: PEERING_PATH,
      operationId: "ExpressRouteCrossConnectionPeerings_Get",
      inputSchema: peeringPathSchema,
      handler: (input) =>
        run(peeringPathSchema, input, (parsed): Promise<ExpressRouteCrossConnectionPeering> =>
          client.getPeering(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.crossConnectionName,
            parsed.peeringName,
            callOptions(parsed)
          )
        ),
    },
    {
      name: "express_route_cross_connection_peerings_create_or_update",
      description:
        "Creates or updates a peering in the specified ExpressRouteCrossConnection. Calls PUT .../peerings/{peeringName}.",
      method: "PUT",
      path: PEERING_PATH,
      operationId: "ExpressRouteCrossConnectionPeerings_CreateOrUpdate",
      inputSchema: createOrUpdatePeeringSchema,
      handler: (input) =>
        run(createOrUpdatePeeringSchema, input, (parsed): Promise<ExpressRouteCrossConnectionPeering> =>
          client.createOrUpdatePeering(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.crossConnectionName,
            parsed.peeringName,
            parsed.body as ExpressRouteCrossConnectionPeering,
            callOptions(parsed)
          )
        ),
    },
    {
      name: "express_route_cross_connection_peerings_delete",
      description:
        "Deletes the specified peering from the ExpressRouteCrossConnection. Calls DELETE .../peerings/{peeringName}.",
      method: "DELETE",
      path: PEERING_PATH,
      operationId: "ExpressRouteCrossConnectionPeerings_Delete",
      inputSchema: peeringPathSchema,
      handler: (input) =>
        run(peeringPathSchema, input, async (parsed): Promise<void> => {
          await client.deletePeering(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.crossConnectionName,
            parsed.peeringName,
            callOptions(parsed)
          );
        }),
    },
    {
      name: "express_route_cross_connections_list_arp_table",
      description:
        "Gets the currently advertised ARP table associated with the express route cross connection in a resource group. Calls POST .../arpTables/{devicePath}.",
      method: "POST",
      path: `${PEERING_PATH}/arpTables/{devicePath}`,
      operationId: "ExpressRouteCrossConnections_ListArpTable",
      inputSchema: devicePathSchema,
      handler: (input) =>
        run(devicePathSchema, input, (parsed): Promise<ExpressRouteCrossConnectionsArpTable> =>
          client.listArpTable(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.crossConnectionName,
            parsed.peeringName,
            parsed.devicePath,
            callOptions(parsed)
          )
        ),
    },
    {
      name: "express_route_cross_connections_list_routes_table",
      description:
        "Gets the currently advertised routes table associated with the express route cross connection in a resource group. Calls POST .../routeTables/{devicePath}.",
      method: "POST",
      path: `${PEERING_PATH}/routeTables/{devicePath}`,
      operationId: "ExpressRouteCrossConnections_ListRoutesTable",
      inputSchema: devicePathSchema,
      handler: (input) =>
        run(devicePathSchema, input, (parsed): Promise<ExpressRouteCrossConnectionsRouteTable> =>
          client.listRoutesTable(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.crossConnectionName,
            parsed.peeringName,
            parsed.devicePath,
            callOptions(parsed)
          )
        ),
    },
    {
      name: "express_route_cross_connections_list_routes_table_summary",
      description:
        "Gets the route table summary associated with the express route cross connection in a resource group. Calls POST .../routeTablesSummary/{devicePath}.",
      method: "POST",
      path: `${PEERING_PATH}/routeTablesSummary/{devicePath}`,
      operationId: "ExpressRouteCrossConnections_ListRoutesTableSummary",
      inputSchema: devicePathSchema,
      handler: (input) =>
        run(devicePathSchema, input, (parsed): Promise<ExpressRouteCrossConnectionsRoutesTableSummaryListResult> =>
          client.listRoutesTableSummary(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.crossConnectionName,
            parsed.peeringName,
            parsed.devicePath,
            callOptions(parsed)
          )
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: ExpressRouteCrossConnectionClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new ExpressRouteCrossConnectionClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new ExpressRouteCrossConnectionClient());

export type { ClientOptions };
