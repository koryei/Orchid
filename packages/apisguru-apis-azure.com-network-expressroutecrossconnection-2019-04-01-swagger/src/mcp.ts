import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type ExpressRouteCircuitsArpTableListResult,
  type ExpressRouteCircuitsRoutesTableListResult,
  type ExpressRouteCrossConnection,
  type ExpressRouteCrossConnectionListResult,
  type ExpressRouteCrossConnectionPeering,
  type ExpressRouteCrossConnectionPeeringList,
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

/** Semantic MCP server exposing every operation of the ExpressRouteCrossConnection RP. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-expressroutecrossconnection-2019-04-01-swagger";
const SERVER_VERSION = "0.0.1";

const LIST_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteCrossConnections";
const LIST_GROUP_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCrossConnections";
const CONNECTION_PATH = `${LIST_GROUP_PATH}/{crossConnectionName}`;
const PEERINGS_PATH = `${CONNECTION_PATH}/peerings`;
const PEERING_PATH = `${PEERINGS_PATH}/{peeringName}`;
const ARP_TABLE_PATH = `${PEERING_PATH}/arpTables/{devicePath}`;
const ROUTE_TABLE_PATH = `${PEERING_PATH}/routeTables/{devicePath}`;
const ROUTE_TABLE_SUMMARY_PATH = `${PEERING_PATH}/routeTablesSummary/{devicePath}`;

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version query parameter, e.g. 2019-04-01");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("Subscription credentials that uniquely identify the Microsoft Azure subscription");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .describe("The name of the resource group (peering location of the circuit)");

const crossConnectionNameSchema = z
  .string()
  .min(1)
  .describe("The name of the ExpressRouteCrossConnection (service key of the circuit)");

const peeringNameSchema = z
  .string()
  .min(1)
  .describe('The name of the peering, e.g. "AzurePrivatePeering"');

const devicePathSchema = z
  .string()
  .min(1)
  .describe('The path of the device, e.g. "primary" or "secondary"');

const tagsSchema = z
  .record(z.string())
  .describe("Resource tags to apply to the cross connection")
  .optional();

const peeringTypeSchema = z
  .enum(["AzurePublicPeering", "AzurePrivatePeering", "MicrosoftPeering"])
  .describe("The peering type")
  .optional();

const peeringStateSchema = z.enum(["Disabled", "Enabled"]).describe("The state of peering").optional();

const peeringConfigSchema = z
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
  .strict()
  .describe("Microsoft peering configuration");

const ipv6PeeringConfigSchema = z
  .object({
    microsoftPeeringConfig: peeringConfigSchema.optional(),
    primaryPeerAddressPrefix: z.string().optional(),
    routeFilter: z.object({ id: z.string().optional() }).strict().optional(),
    secondaryPeerAddressPrefix: z.string().optional(),
    state: peeringStateSchema,
  })
  .strict()
  .describe("IPv6 peering configuration");

const peeringPropertiesSchema = z
  .object({
    azureASN: z.number().int().optional(),
    gatewayManagerEtag: z.string().optional(),
    ipv6PeeringConfig: ipv6PeeringConfigSchema.optional(),
    lastModifiedBy: z.string().optional(),
    microsoftPeeringConfig: peeringConfigSchema.optional(),
    peerASN: z.number().int().min(1).max(4294967295).optional(),
    peeringType: peeringTypeSchema,
    primaryAzurePort: z.string().optional(),
    primaryPeerAddressPrefix: z.string().optional(),
    provisioningState: z.string().optional(),
    secondaryAzurePort: z.string().optional(),
    secondaryPeerAddressPrefix: z.string().optional(),
    sharedKey: z.string().optional(),
    state: peeringStateSchema,
    vlanId: z.number().int().optional(),
  })
  .strict()
  .describe("Properties of an express route cross connection peering");

const crossConnectionPropertiesSchema = z
  .object({
    bandwidthInMbps: z.number().int().optional(),
    expressRouteCircuit: z.object({ id: z.string().optional() }).strict().optional(),
    peeringLocation: z.string().optional(),
    peerings: z
      .array(
        z
          .object({
            etag: z.string().optional(),
            id: z.string().optional(),
            name: z.string().optional(),
            properties: peeringPropertiesSchema.optional(),
          })
          .strict()
      )
      .optional(),
    primaryAzurePort: z.string().optional(),
    provisioningState: z.string().optional(),
    sTag: z.number().int().optional(),
    secondaryAzurePort: z.string().optional(),
    serviceProviderNotes: z.string().optional(),
    serviceProviderProvisioningState: z
      .enum(["NotProvisioned", "Provisioning", "Provisioned", "Deprovisioning"])
      .optional(),
  })
  .strict()
  .describe("Properties of an ExpressRoute cross connection");

const crossConnectionBodySchema = z
  .object({
    etag: z.string().optional(),
    id: z.string().optional(),
    location: z.string().optional(),
    name: z.string().optional(),
    properties: crossConnectionPropertiesSchema.optional(),
    tags: z.record(z.string()).optional(),
    type: z.string().optional(),
  })
  .strict()
  .describe("ExpressRouteCrossConnection resource payload");

const peeringBodySchema = z
  .object({
    etag: z.string().optional(),
    id: z.string().optional(),
    name: z.string().optional(),
    properties: peeringPropertiesSchema.optional(),
  })
  .strict()
  .describe("ExpressRouteCrossConnectionPeering resource payload");

const listSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const listByResourceGroupSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const connectionSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    crossConnectionName: crossConnectionNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const updateTagsSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    crossConnectionName: crossConnectionNameSchema,
    tags: tagsSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const createOrUpdateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    crossConnectionName: crossConnectionNameSchema,
    body: crossConnectionBodySchema,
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

const peeringCreateOrUpdateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    crossConnectionName: crossConnectionNameSchema,
    peeringName: peeringNameSchema,
    body: peeringBodySchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const devicePathSchemaShape = z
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
        "Retrieves all the ExpressRouteCrossConnections in a subscription from GET " + `${LIST_PATH}.`,
      method: "GET",
      path: LIST_PATH,
      operationId: "ExpressRouteCrossConnections_List",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<ExpressRouteCrossConnectionListResult> =>
          client.expressRouteCrossConnectionsList({
            subscriptionId: parsed.subscriptionId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "express_route_cross_connections_list_by_resource_group",
      description:
        "Retrieves all the ExpressRouteCrossConnections in a resource group from GET " + `${LIST_GROUP_PATH}.`,
      method: "GET",
      path: LIST_GROUP_PATH,
      operationId: "ExpressRouteCrossConnections_ListByResourceGroup",
      inputSchema: listByResourceGroupSchema,
      handler: (input) =>
        run(listByResourceGroupSchema, input, async (parsed): Promise<ExpressRouteCrossConnectionListResult> =>
          client.expressRouteCrossConnectionsListByResourceGroup({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "express_route_cross_connections_get",
      description: "Gets details about the specified ExpressRouteCrossConnection from GET " + `${CONNECTION_PATH}.`,
      method: "GET",
      path: CONNECTION_PATH,
      operationId: "ExpressRouteCrossConnections_Get",
      inputSchema: connectionSchema,
      handler: (input) =>
        run(connectionSchema, input, async (parsed): Promise<ExpressRouteCrossConnection> =>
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
      description: "Updates the tags of an ExpressRoute cross connection from PATCH " + `${CONNECTION_PATH}.`,
      method: "PATCH",
      path: CONNECTION_PATH,
      operationId: "ExpressRouteCrossConnections_UpdateTags",
      inputSchema: updateTagsSchema,
      handler: (input) =>
        run(updateTagsSchema, input, async (parsed): Promise<ExpressRouteCrossConnection> =>
          client.expressRouteCrossConnectionsUpdateTags({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            crossConnectionName: parsed.crossConnectionName,
            body: { tags: parsed.tags },
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "express_route_cross_connections_create_or_update",
      description: "Creates or updates the specified ExpressRouteCrossConnection from PUT " + `${CONNECTION_PATH}.`,
      method: "PUT",
      path: CONNECTION_PATH,
      operationId: "ExpressRouteCrossConnections_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(createOrUpdateSchema, input, async (parsed): Promise<ExpressRouteCrossConnection> =>
          client.expressRouteCrossConnectionsCreateOrUpdate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            crossConnectionName: parsed.crossConnectionName,
            body: parsed.body,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "express_route_cross_connection_peerings_list",
      description: "Gets all peerings in a specified ExpressRouteCrossConnection from GET " + `${PEERINGS_PATH}.`,
      method: "GET",
      path: PEERINGS_PATH,
      operationId: "ExpressRouteCrossConnectionPeerings_List",
      inputSchema: connectionSchema,
      handler: (input) =>
        run(connectionSchema, input, async (parsed): Promise<ExpressRouteCrossConnectionPeeringList> =>
          client.expressRouteCrossConnectionPeeringsList({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            crossConnectionName: parsed.crossConnectionName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "express_route_cross_connection_peerings_get",
      description: "Gets the specified peering for the ExpressRouteCrossConnection from GET " + `${PEERING_PATH}.`,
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
      description:
        "Creates or updates a peering in the specified ExpressRouteCrossConnection from PUT " + `${PEERING_PATH}.`,
      method: "PUT",
      path: PEERING_PATH,
      operationId: "ExpressRouteCrossConnectionPeerings_CreateOrUpdate",
      inputSchema: peeringCreateOrUpdateSchema,
      handler: (input) =>
        run(peeringCreateOrUpdateSchema, input, async (parsed): Promise<ExpressRouteCrossConnectionPeering> =>
          client.expressRouteCrossConnectionPeeringsCreateOrUpdate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            crossConnectionName: parsed.crossConnectionName,
            peeringName: parsed.peeringName,
            body: parsed.body,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "express_route_cross_connection_peerings_delete",
      description:
        "Deletes the specified peering from the ExpressRouteCrossConnection from DELETE " + `${PEERING_PATH}.`,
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
      name: "express_route_cross_connections_list_arp_table",
      description:
        "Gets the currently advertised ARP table associated with the express route cross connection from POST " +
        `${ARP_TABLE_PATH}.`,
      method: "POST",
      path: ARP_TABLE_PATH,
      operationId: "ExpressRouteCrossConnections_ListArpTable",
      inputSchema: devicePathSchemaShape,
      handler: (input) =>
        run(devicePathSchemaShape, input, async (parsed): Promise<ExpressRouteCircuitsArpTableListResult> =>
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
        "Gets the currently advertised routes table associated with the express route cross connection from POST " +
        `${ROUTE_TABLE_PATH}.`,
      method: "POST",
      path: ROUTE_TABLE_PATH,
      operationId: "ExpressRouteCrossConnections_ListRoutesTable",
      inputSchema: devicePathSchemaShape,
      handler: (input) =>
        run(devicePathSchemaShape, input, async (parsed): Promise<ExpressRouteCircuitsRoutesTableListResult> =>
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
        "Gets the route table summary associated with the express route cross connection from POST " +
        `${ROUTE_TABLE_SUMMARY_PATH}.`,
      method: "POST",
      path: ROUTE_TABLE_SUMMARY_PATH,
      operationId: "ExpressRouteCrossConnections_ListRoutesTableSummary",
      inputSchema: devicePathSchemaShape,
      handler: (input) =>
        run(
          devicePathSchemaShape,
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

export type { ClientOptions };
