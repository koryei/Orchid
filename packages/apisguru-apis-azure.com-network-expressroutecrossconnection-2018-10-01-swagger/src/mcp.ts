import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type ExpressRouteCircuitArpTable,
  type ExpressRouteCircuitRoutesTable,
  type ExpressRouteCrossConnection,
  type ExpressRouteCrossConnectionListResult,
  type ExpressRouteCrossConnectionPeering,
  type ExpressRouteCrossConnectionPeeringList,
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

/** Semantic MCP server exposing every operation of the ExpressRouteCrossConnection RP. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-expressroutecrossconnection-2018-10-01-swagger";
const SERVER_VERSION = "0.0.1";

const SUBSCRIPTION_PREFIX = "/subscriptions/{subscriptionId}";
const GROUP_PREFIX = `${SUBSCRIPTION_PREFIX}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network`;
const CROSS_CONNECTION_PATH = `${GROUP_PREFIX}/expressRouteCrossConnections/{crossConnectionName}`;
const PEERING_PATH = `${CROSS_CONNECTION_PATH}/peerings/{peeringName}`;

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version query parameter, e.g. 2018-10-01");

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

const peeringNameSchema = z.string().min(1).describe("The name of the peering, e.g. AzurePrivatePeering");

const devicePathSchema = z.string().min(1).describe('The path of the device, e.g. "primary"');

const tagsSchema = z.record(z.string()).describe("Resource tags");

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
  .strict();

const peeringPropertiesSchema = z
  .object({
    azureASN: z.number().int().optional(),
    gatewayManagerEtag: z.string().optional(),
    ipv6PeeringConfig: z
      .object({
        microsoftPeeringConfig: peeringConfigSchema.optional(),
        primaryPeerAddressPrefix: z.string().optional(),
        secondaryPeerAddressPrefix: z.string().optional(),
        state: z.enum(["Disabled", "Enabled"]).optional(),
      })
      .strict()
      .optional(),
    lastModifiedBy: z.string().optional(),
    microsoftPeeringConfig: peeringConfigSchema.optional(),
    peerASN: z.number().int().min(1).max(4294967295).optional(),
    peeringType: z.enum(["AzurePublicPeering", "AzurePrivatePeering", "MicrosoftPeering"]).optional(),
    primaryAzurePort: z.string().optional(),
    primaryPeerAddressPrefix: z.string().optional(),
    provisioningState: z.string().optional(),
    secondaryAzurePort: z.string().optional(),
    secondaryPeerAddressPrefix: z.string().optional(),
    sharedKey: z.string().optional(),
    state: z.enum(["Disabled", "Enabled"]).optional(),
    vlanId: z.number().int().optional(),
  })
  .strict();

const peeringBodySchema = z
  .object({
    etag: z.string().optional(),
    id: z.string().optional(),
    name: z.string().optional(),
    properties: peeringPropertiesSchema.optional(),
  })
  .strict();

const crossConnectionBodySchema = z
  .object({
    etag: z.string().optional(),
    id: z.string().optional(),
    location: z.string().optional(),
    name: z.string().optional(),
    properties: z
      .object({
        bandwidthInMbps: z.number().int().optional(),
        expressRouteCircuit: z.object({ id: z.string().optional() }).strict().optional(),
        peeringLocation: z.string().optional(),
        peerings: z.array(peeringBodySchema).optional(),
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
      .optional(),
    tags: tagsSchema.optional(),
    type: z.string().optional(),
  })
  .strict();

const tagsBodySchema = z.object({ tags: tagsSchema.optional() }).strict();

const subscriptionInputSchema = z
  .object({ subscriptionId: subscriptionIdSchema, apiVersion: apiVersionSchema })
  .strict();

const resourceGroupInputSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const crossConnectionInputSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    crossConnectionName: crossConnectionNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const peeringInputSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    crossConnectionName: crossConnectionNameSchema,
    peeringName: peeringNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const devicePathInputSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    crossConnectionName: crossConnectionNameSchema,
    peeringName: peeringNameSchema,
    devicePath: devicePathSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const updateTagsInputSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    crossConnectionName: crossConnectionNameSchema,
    apiVersion: apiVersionSchema,
    body: tagsBodySchema,
  })
  .strict();

const createOrUpdateCrossConnectionInputSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    crossConnectionName: crossConnectionNameSchema,
    apiVersion: apiVersionSchema,
    body: crossConnectionBodySchema,
  })
  .strict();

const createOrUpdatePeeringInputSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    crossConnectionName: crossConnectionNameSchema,
    peeringName: peeringNameSchema,
    apiVersion: apiVersionSchema,
    body: peeringBodySchema,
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
      description: `Retrieves all the ExpressRouteCrossConnections in a subscription from GET ${SUBSCRIPTION_PREFIX}/providers/Microsoft.Network/expressRouteCrossConnections.`,
      method: "GET",
      path: `${SUBSCRIPTION_PREFIX}/providers/Microsoft.Network/expressRouteCrossConnections`,
      operationId: "ExpressRouteCrossConnections_List",
      inputSchema: subscriptionInputSchema,
      handler: (input) =>
        run(
          subscriptionInputSchema,
          input,
          async (parsed): Promise<ExpressRouteCrossConnectionListResult> =>
            client.expressRouteCrossConnectionsList({
              subscriptionId: parsed.subscriptionId,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "express_route_cross_connections_list_by_resource_group",
      description: `Retrieves all the ExpressRouteCrossConnections in a resource group from GET ${GROUP_PREFIX}/expressRouteCrossConnections.`,
      method: "GET",
      path: `${GROUP_PREFIX}/expressRouteCrossConnections`,
      operationId: "ExpressRouteCrossConnections_ListByResourceGroup",
      inputSchema: resourceGroupInputSchema,
      handler: (input) =>
        run(
          resourceGroupInputSchema,
          input,
          async (parsed): Promise<ExpressRouteCrossConnectionListResult> =>
            client.expressRouteCrossConnectionsListByResourceGroup({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "express_route_cross_connections_get",
      description: `Gets details about the specified ExpressRouteCrossConnection from GET ${CROSS_CONNECTION_PATH}.`,
      method: "GET",
      path: CROSS_CONNECTION_PATH,
      operationId: "ExpressRouteCrossConnections_Get",
      inputSchema: crossConnectionInputSchema,
      handler: (input) =>
        run(
          crossConnectionInputSchema,
          input,
          async (parsed): Promise<ExpressRouteCrossConnection> =>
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
      description: `Updates the ExpressRoute cross connection tags from PATCH ${CROSS_CONNECTION_PATH}.`,
      method: "PATCH",
      path: CROSS_CONNECTION_PATH,
      operationId: "ExpressRouteCrossConnections_UpdateTags",
      inputSchema: updateTagsInputSchema,
      handler: (input) =>
        run(
          updateTagsInputSchema,
          input,
          async (parsed): Promise<ExpressRouteCrossConnection> =>
            client.expressRouteCrossConnectionsUpdateTags(
              {
                subscriptionId: parsed.subscriptionId,
                resourceGroupName: parsed.resourceGroupName,
                crossConnectionName: parsed.crossConnectionName,
                apiVersion: parsed.apiVersion,
              },
              parsed.body as TagsObject
            )
        ),
    },
    {
      name: "express_route_cross_connections_create_or_update",
      description: `Updates the specified ExpressRouteCrossConnection from PUT ${CROSS_CONNECTION_PATH}.`,
      method: "PUT",
      path: CROSS_CONNECTION_PATH,
      operationId: "ExpressRouteCrossConnections_CreateOrUpdate",
      inputSchema: createOrUpdateCrossConnectionInputSchema,
      handler: (input) =>
        run(
          createOrUpdateCrossConnectionInputSchema,
          input,
          async (parsed): Promise<ExpressRouteCrossConnection> =>
            client.expressRouteCrossConnectionsCreateOrUpdate(
              {
                subscriptionId: parsed.subscriptionId,
                resourceGroupName: parsed.resourceGroupName,
                crossConnectionName: parsed.crossConnectionName,
                apiVersion: parsed.apiVersion,
              },
              parsed.body as ExpressRouteCrossConnection
            )
        ),
    },
    {
      name: "express_route_cross_connection_peerings_list",
      description: `Gets all peerings in a specified ExpressRouteCrossConnection from GET ${CROSS_CONNECTION_PATH}/peerings.`,
      method: "GET",
      path: `${CROSS_CONNECTION_PATH}/peerings`,
      operationId: "ExpressRouteCrossConnectionPeerings_List",
      inputSchema: crossConnectionInputSchema,
      handler: (input) =>
        run(
          crossConnectionInputSchema,
          input,
          async (parsed): Promise<ExpressRouteCrossConnectionPeeringList> =>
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
      inputSchema: peeringInputSchema,
      handler: (input) =>
        run(peeringInputSchema, input, async (parsed): Promise<void> =>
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
      inputSchema: peeringInputSchema,
      handler: (input) =>
        run(
          peeringInputSchema,
          input,
          async (parsed): Promise<ExpressRouteCrossConnectionPeering> =>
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
      inputSchema: createOrUpdatePeeringInputSchema,
      handler: (input) =>
        run(
          createOrUpdatePeeringInputSchema,
          input,
          async (parsed): Promise<ExpressRouteCrossConnectionPeering> =>
            client.expressRouteCrossConnectionPeeringsCreateOrUpdate(
              {
                subscriptionId: parsed.subscriptionId,
                resourceGroupName: parsed.resourceGroupName,
                crossConnectionName: parsed.crossConnectionName,
                peeringName: parsed.peeringName,
                apiVersion: parsed.apiVersion,
              },
              parsed.body as ExpressRouteCrossConnectionPeering
            )
        ),
    },
    {
      name: "express_route_cross_connections_list_arp_table",
      description: `Gets the currently advertised ARP table associated with the express route cross connection in a resource group from POST ${PEERING_PATH}/arpTables/{devicePath}.`,
      method: "POST",
      path: `${PEERING_PATH}/arpTables/{devicePath}`,
      operationId: "ExpressRouteCrossConnections_ListArpTable",
      inputSchema: devicePathInputSchema,
      handler: (input) =>
        run(
          devicePathInputSchema,
          input,
          async (parsed): Promise<ExpressRouteCircuitArpTable> =>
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
      description: `Gets the currently advertised routes table associated with the express route cross connection in a resource group from POST ${PEERING_PATH}/routeTables/{devicePath}.`,
      method: "POST",
      path: `${PEERING_PATH}/routeTables/{devicePath}`,
      operationId: "ExpressRouteCrossConnections_ListRoutesTable",
      inputSchema: devicePathInputSchema,
      handler: (input) =>
        run(
          devicePathInputSchema,
          input,
          async (parsed): Promise<ExpressRouteCircuitRoutesTable> =>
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
      description: `Gets the route table summary associated with the express route cross connection in a resource group from POST ${PEERING_PATH}/routeTablesSummary/{devicePath}.`,
      method: "POST",
      path: `${PEERING_PATH}/routeTablesSummary/{devicePath}`,
      operationId: "ExpressRouteCrossConnections_ListRoutesTableSummary",
      inputSchema: devicePathInputSchema,
      handler: (input) =>
        run(
          devicePathInputSchema,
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
