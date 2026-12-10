import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ExpressRouteCrossConnection,
  type ExpressRouteCrossConnectionListResult,
  type ExpressRouteCrossConnectionPeering,
  type ExpressRouteCrossConnectionPeeringList,
  type ExpressRouteCircuitsArpTableListResult,
  type ExpressRouteCircuitsRoutesTableListResult,
  type ExpressRouteCrossConnectionsRoutesTableSummaryListResult,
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

/** Semantic MCP server exposing every operation of the ExpressRoute RP. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-expressroutecrossconnection-2018-04-01-swagger";
const SERVER_VERSION = "0.0.1";

const CROSS_CONNECTIONS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCrossConnections/{crossConnectionName}";
const PEERING_PATH = `${CROSS_CONNECTIONS_PATH}/peerings/{peeringName}`;

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version query parameter, e.g. 2018-04-01");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("Subscription credentials that uniquely identify the Microsoft Azure subscription");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .describe("The name of the resource group");

const crossConnectionNameSchema = z
  .string()
  .min(1)
  .describe("The name of the ExpressRouteCrossConnection");

const peeringNameSchema = z.string().min(1).describe("The name of the peering");

const devicePathSchema = z
  .string()
  .min(1)
  .describe("The path of the device, e.g. primary or secondary");

const peeringTypeSchema = z
  .enum(["AzurePublicPeering", "AzurePrivatePeering", "MicrosoftPeering"])
  .describe("The PeeringType");

const peeringStateSchema = z.enum(["Disabled", "Enabled"]).describe("The state of peering");

const microsoftPeeringConfigSchema = z
  .object({
    advertisedCommunities: z.array(z.string()).optional(),
    advertisedPublicPrefixes: z.array(z.string()).optional(),
    advertisedPublicPrefixesState: z
      .enum(["NotConfigured", "Configuring", "Configured", "ValidationNeeded"])
      .optional(),
    customerASN: z.number().int().optional(),
    legacyMode: z.number().int().optional(),
    routingRegistryName: z.string().optional(),
  })
  .strict();

const ipv6PeeringConfigSchema = z
  .object({
    microsoftPeeringConfig: microsoftPeeringConfigSchema.optional(),
    primaryPeerAddressPrefix: z.string().optional(),
    secondaryPeerAddressPrefix: z.string().optional(),
    state: peeringStateSchema.optional(),
  })
  .strict();

const peeringPropertiesSchema = z
  .object({
    gatewayManagerEtag: z.string().optional(),
    ipv6PeeringConfig: ipv6PeeringConfigSchema.optional(),
    microsoftPeeringConfig: microsoftPeeringConfigSchema.optional(),
    peerASN: z.number().int().min(1).max(4294967295).optional(),
    peeringType: peeringTypeSchema.optional(),
    primaryPeerAddressPrefix: z.string().optional(),
    secondaryPeerAddressPrefix: z.string().optional(),
    sharedKey: z.string().optional(),
    state: peeringStateSchema.optional(),
    vlanId: z.number().int().optional(),
  })
  .strict();

const peeringBodySchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    properties: peeringPropertiesSchema.optional(),
  })
  .strict();

const circuitPropertiesSchema = z
  .object({
    bandwidthInMbps: z.number().int().optional(),
    expressRouteCircuit: z.object({ id: z.string().optional() }).strict().optional(),
    peeringLocation: z.string().optional(),
    peerings: z.array(peeringBodySchema).optional(),
    serviceProviderNotes: z.string().optional(),
    serviceProviderProvisioningState: z
      .enum(["NotProvisioned", "Provisioning", "Provisioned", "Deprovisioning"])
      .optional(),
  })
  .strict();

const crossConnectionBodySchema = z
  .object({
    id: z.string().optional(),
    location: z.string().optional(),
    properties: circuitPropertiesSchema.optional(),
    tags: z.record(z.string()).optional(),
  })
  .strict();

const tagsBodySchema = z
  .object({
    tags: z.record(z.string()).optional(),
  })
  .strict();

const subscriptionListSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const resourceGroupListSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const crossConnectionSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    crossConnectionName: crossConnectionNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const crossConnectionUpdateTagsSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    crossConnectionName: crossConnectionNameSchema,
    apiVersion: apiVersionSchema,
    body: tagsBodySchema.describe("Parameters supplied to update express route cross connection tags"),
  })
  .strict();

const crossConnectionCreateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    crossConnectionName: crossConnectionNameSchema,
    apiVersion: apiVersionSchema,
    body: crossConnectionBodySchema.describe(
      "Parameters supplied to the update express route crossConnection operation"
    ),
  })
  .strict();

const peeringListSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    crossConnectionName: crossConnectionNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const peeringSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    crossConnectionName: crossConnectionNameSchema,
    peeringName: peeringNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const peeringCreateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    crossConnectionName: crossConnectionNameSchema,
    peeringName: peeringNameSchema,
    apiVersion: apiVersionSchema,
    body: peeringBodySchema.describe(
      "Parameters supplied to the create or update ExpressRouteCrossConnection peering operation"
    ),
  })
  .strict();

const peeringTableSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    crossConnectionName: crossConnectionNameSchema,
    peeringName: peeringNameSchema,
    devicePath: devicePathSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  let text: string;
  if (data === undefined) {
    text = "null";
  } else if (typeof data === "string") {
    text = data;
  } else {
    text = JSON.stringify(data);
  }
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  if (error instanceof z.ZodError) {
    const detail = error.issues.map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`);
    return { content: [{ type: "text", text: `Invalid input: ${detail.join("; ")}` }], isError: true };
  }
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
      name: "express_route_cross_connections_list",
      description:
        "Retrieves all the ExpressRouteCrossConnections in a subscription from GET " +
        "/subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteCrossConnections.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteCrossConnections",
      operationId: "ExpressRouteCrossConnections_List",
      inputSchema: subscriptionListSchema,
      handler: (input) =>
        run(subscriptionListSchema, input, async (parsed): Promise<ExpressRouteCrossConnectionListResult> =>
          client.expressRouteCrossConnectionsList({
            subscriptionId: parsed.subscriptionId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "express_route_cross_connections_list_by_resource_group",
      description:
        "Retrieves all the ExpressRouteCrossConnections in a resource group from GET " +
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCrossConnections.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCrossConnections",
      operationId: "ExpressRouteCrossConnections_ListByResourceGroup",
      inputSchema: resourceGroupListSchema,
      handler: (input) =>
        run(resourceGroupListSchema, input, async (parsed): Promise<ExpressRouteCrossConnectionListResult> =>
          client.expressRouteCrossConnectionsListByResourceGroup({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "express_route_cross_connections_get",
      description: `Gets details about the specified ExpressRouteCrossConnection from GET ${CROSS_CONNECTIONS_PATH}.`,
      method: "GET",
      path: CROSS_CONNECTIONS_PATH,
      operationId: "ExpressRouteCrossConnections_Get",
      inputSchema: crossConnectionSchema,
      handler: (input) =>
        run(crossConnectionSchema, input, async (parsed): Promise<ExpressRouteCrossConnection> =>
          client.expressRouteCrossConnectionsGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            crossConnectionName: parsed.crossConnectionName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "express_route_cross_connections_update_tags",
      description: `Updates an express route cross connection tags from PATCH ${CROSS_CONNECTIONS_PATH}.`,
      method: "PATCH",
      path: CROSS_CONNECTIONS_PATH,
      operationId: "ExpressRouteCrossConnections_UpdateTags",
      inputSchema: crossConnectionUpdateTagsSchema,
      handler: (input) =>
        run(crossConnectionUpdateTagsSchema, input, async (parsed): Promise<ExpressRouteCrossConnection> =>
          client.expressRouteCrossConnectionsUpdateTags(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              crossConnectionName: parsed.crossConnectionName,
              apiVersion: parsed.apiVersion,
            },
            parsed.body
          )
        ),
    },
    {
      name: "express_route_cross_connections_create_or_update",
      description: `Updates the specified ExpressRouteCrossConnection from PUT ${CROSS_CONNECTIONS_PATH}.`,
      method: "PUT",
      path: CROSS_CONNECTIONS_PATH,
      operationId: "ExpressRouteCrossConnections_CreateOrUpdate",
      inputSchema: crossConnectionCreateSchema,
      handler: (input) =>
        run(crossConnectionCreateSchema, input, async (parsed): Promise<ExpressRouteCrossConnection> =>
          client.expressRouteCrossConnectionsCreateOrUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              crossConnectionName: parsed.crossConnectionName,
              apiVersion: parsed.apiVersion,
            },
            parsed.body
          )
        ),
    },
    {
      name: "express_route_cross_connection_peerings_list",
      description: `Gets all peerings in a specified ExpressRouteCrossConnection from GET ${CROSS_CONNECTIONS_PATH}/peerings.`,
      method: "GET",
      path: `${CROSS_CONNECTIONS_PATH}/peerings`,
      operationId: "ExpressRouteCrossConnectionPeerings_List",
      inputSchema: peeringListSchema,
      handler: (input) =>
        run(peeringListSchema, input, async (parsed): Promise<ExpressRouteCrossConnectionPeeringList> =>
          client.expressRouteCrossConnectionPeeringsList({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            crossConnectionName: parsed.crossConnectionName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "express_route_cross_connection_peerings_delete",
      description: `Deletes the specified peering from the ExpressRouteCrossConnection from DELETE ${PEERING_PATH}.`,
      method: "DELETE",
      path: PEERING_PATH,
      operationId: "ExpressRouteCrossConnectionPeerings_Delete",
      inputSchema: peeringSchema,
      handler: (input) =>
        run(peeringSchema, input, async (parsed): Promise<undefined> =>
          client.expressRouteCrossConnectionPeeringsDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            crossConnectionName: parsed.crossConnectionName,
            peeringName: parsed.peeringName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "express_route_cross_connection_peerings_get",
      description: `Gets the specified peering for the ExpressRouteCrossConnection from GET ${PEERING_PATH}.`,
      method: "GET",
      path: PEERING_PATH,
      operationId: "ExpressRouteCrossConnectionPeerings_Get",
      inputSchema: peeringSchema,
      handler: (input) =>
        run(peeringSchema, input, async (parsed): Promise<ExpressRouteCrossConnectionPeering> =>
          client.expressRouteCrossConnectionPeeringsGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            crossConnectionName: parsed.crossConnectionName,
            peeringName: parsed.peeringName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "express_route_cross_connection_peerings_create_or_update",
      description: `Creates or updates a peering in the specified ExpressRouteCrossConnection from PUT ${PEERING_PATH}.`,
      method: "PUT",
      path: PEERING_PATH,
      operationId: "ExpressRouteCrossConnectionPeerings_CreateOrUpdate",
      inputSchema: peeringCreateSchema,
      handler: (input) =>
        run(peeringCreateSchema, input, async (parsed): Promise<ExpressRouteCrossConnectionPeering> =>
          client.expressRouteCrossConnectionPeeringsCreateOrUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              crossConnectionName: parsed.crossConnectionName,
              peeringName: parsed.peeringName,
              apiVersion: parsed.apiVersion,
            },
            parsed.body
          )
        ),
    },
    {
      name: "express_route_cross_connections_list_arp_table",
      description:
        "Gets the currently advertised ARP table associated with the express route cross connection in a " +
        `resource group from POST ${PEERING_PATH}/arpTables/{devicePath}.`,
      method: "POST",
      path: `${PEERING_PATH}/arpTables/{devicePath}`,
      operationId: "ExpressRouteCrossConnections_ListArpTable",
      inputSchema: peeringTableSchema,
      handler: (input) =>
        run(peeringTableSchema, input, async (parsed): Promise<ExpressRouteCircuitsArpTableListResult> =>
          client.expressRouteCrossConnectionsListArpTable({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            crossConnectionName: parsed.crossConnectionName,
            peeringName: parsed.peeringName,
            devicePath: parsed.devicePath,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "express_route_cross_connections_list_routes_table",
      description:
        "Gets the currently advertised routes table associated with the express route cross connection in a " +
        `resource group from POST ${PEERING_PATH}/routeTables/{devicePath}.`,
      method: "POST",
      path: `${PEERING_PATH}/routeTables/{devicePath}`,
      operationId: "ExpressRouteCrossConnections_ListRoutesTable",
      inputSchema: peeringTableSchema,
      handler: (input) =>
        run(peeringTableSchema, input, async (parsed): Promise<ExpressRouteCircuitsRoutesTableListResult> =>
          client.expressRouteCrossConnectionsListRoutesTable({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            crossConnectionName: parsed.crossConnectionName,
            peeringName: parsed.peeringName,
            devicePath: parsed.devicePath,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "express_route_cross_connections_list_routes_table_summary",
      description:
        "Gets the route table summary associated with the express route cross connection in a resource group " +
        `from POST ${PEERING_PATH}/routeTablesSummary/{devicePath}.`,
      method: "POST",
      path: `${PEERING_PATH}/routeTablesSummary/{devicePath}`,
      operationId: "ExpressRouteCrossConnections_ListRoutesTableSummary",
      inputSchema: peeringTableSchema,
      handler: (input) =>
        run(
          peeringTableSchema,
          input,
          async (parsed): Promise<ExpressRouteCrossConnectionsRoutesTableSummaryListResult> =>
            client.expressRouteCrossConnectionsListRoutesTableSummary({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              crossConnectionName: parsed.crossConnectionName,
              peeringName: parsed.peeringName,
              devicePath: parsed.devicePath,
              apiVersion: parsed.apiVersion,
            })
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
