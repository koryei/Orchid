import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ExpressRouteCrossConnection,
  type ExpressRouteCrossConnectionArpTable,
  type ExpressRouteCrossConnectionListResult,
  type ExpressRouteCrossConnectionPeering,
  type ExpressRouteCrossConnectionPeeringList,
  type ExpressRouteCrossConnectionRouteTable,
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

/** Semantic MCP server exposing every operation of the ExpressRouteCrossConnection API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-expressroutecrossconnection-2018-08-01-swagger";
const SERVER_VERSION = "0.0.1";

const SUBSCRIPTION_BASE =
  "/subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteCrossConnections";
const CROSS_CONNECTION_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCrossConnections/{crossConnectionName}";
const PEERING_BASE = `${CROSS_CONNECTION_BASE}/peerings/{peeringName}`;

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("The subscription credentials which uniquely identify the Microsoft Azure subscription");

const apiVersionSchema = z
  .string()
  .min(1)
  .max(32)
  .regex(/^\d{4}-\d{2}-\d{2}(-preview)?$/)
  .optional()
  .describe("Client API version override (defaults to 2018-08-01)");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w.()]+$/)
  .describe("The name of the resource group (peering location of the circuit)");

const crossConnectionNameSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("The name of the ExpressRouteCrossConnection (service key of the circuit)");

const peeringNameSchema = z
  .string()
  .min(1)
  .max(128)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("The name of the peering (for example AzurePrivatePeering)");

const devicePathSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("The path of the device (for example primary or secondary)");

const tagsSchema = z
  .record(z.string().max(256))
  .describe("Resource tags as a string-to-string map");

const circuitReferenceSchema = z
  .object({
    id: z.string().min(1).optional().describe("Corresponding Express Route Circuit Id"),
  })
  .strict();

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

const peeringStateSchema = z.enum(["Disabled", "Enabled"]);

const peeringPropertiesSchema = z
  .object({
    gatewayManagerEtag: z.string().optional(),
    ipv6PeeringConfig: z
      .object({
        microsoftPeeringConfig: peeringConfigSchema.optional(),
        primaryPeerAddressPrefix: z.string().optional(),
        secondaryPeerAddressPrefix: z.string().optional(),
        state: peeringStateSchema.optional(),
      })
      .strict()
      .optional(),
    microsoftPeeringConfig: peeringConfigSchema.optional(),
    peerASN: z.number().int().min(1).max(4294967295).optional(),
    peeringType: z.enum(["AzurePublicPeering", "AzurePrivatePeering", "MicrosoftPeering"]).optional(),
    primaryPeerAddressPrefix: z.string().optional(),
    secondaryPeerAddressPrefix: z.string().optional(),
    sharedKey: z.string().optional(),
    state: peeringStateSchema.optional(),
    vlanId: z.number().int().optional(),
  })
  .strict();

const peeringSchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    properties: peeringPropertiesSchema.optional(),
  })
  .strict();

const crossConnectionPropertiesSchema = z
  .object({
    bandwidthInMbps: z.number().int().optional(),
    expressRouteCircuit: circuitReferenceSchema.optional(),
    peeringLocation: z.string().optional(),
    peerings: z.array(peeringSchema).optional(),
    serviceProviderNotes: z.string().optional(),
    serviceProviderProvisioningState: z
      .enum(["NotProvisioned", "Provisioning", "Provisioned", "Deprovisioning"])
      .optional(),
  })
  .strict();

const crossConnectionSchema = z
  .object({
    location: z.string().min(1).optional(),
    tags: tagsSchema.optional(),
    properties: crossConnectionPropertiesSchema.optional(),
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

const crossConnectionSchemaInput = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    crossConnectionName: crossConnectionNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const peeringSchemaInput = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    crossConnectionName: crossConnectionNameSchema,
    peeringName: peeringNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const deviceSchemaInput = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    crossConnectionName: crossConnectionNameSchema,
    peeringName: peeringNameSchema,
    devicePath: devicePathSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const tagsInputSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    crossConnectionName: crossConnectionNameSchema,
    tags: tagsSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const createOrUpdateInputSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    crossConnectionName: crossConnectionNameSchema,
    crossConnection: crossConnectionSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const createOrUpdatePeeringInputSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    crossConnectionName: crossConnectionNameSchema,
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
      name: "express_route_cross_connections_list",
      description: "Retrieves all the ExpressRouteCrossConnections in a subscription.",
      method: "GET",
      path: SUBSCRIPTION_BASE,
      operationId: "ExpressRouteCrossConnections_List",
      inputSchema: subscriptionOnlySchema,
      handler: (input) =>
        run(subscriptionOnlySchema, input, async (parsed): Promise<ExpressRouteCrossConnectionListResult> =>
          client.listCrossConnections({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "express_route_cross_connections_list_by_resource_group",
      description: "Retrieves all the ExpressRouteCrossConnections in a resource group.",
      method: "GET",
      path:
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCrossConnections",
      operationId: "ExpressRouteCrossConnections_ListByResourceGroup",
      inputSchema: resourceGroupOnlySchema,
      handler: (input) =>
        run(resourceGroupOnlySchema, input, async (parsed): Promise<ExpressRouteCrossConnectionListResult> =>
          client.listCrossConnectionsByResourceGroup(parsed.resourceGroupName, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "express_route_cross_connections_get",
      description: "Gets details about the specified ExpressRouteCrossConnection.",
      method: "GET",
      path: CROSS_CONNECTION_BASE,
      operationId: "ExpressRouteCrossConnections_Get",
      inputSchema: crossConnectionSchemaInput,
      handler: (input) =>
        run(crossConnectionSchemaInput, input, async (parsed): Promise<ExpressRouteCrossConnection> =>
          client.getCrossConnection(
            { resourceGroupName: parsed.resourceGroupName, crossConnectionName: parsed.crossConnectionName },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "express_route_cross_connections_update_tags",
      description: "Updates the tags of an ExpressRouteCrossConnection (long running operation).",
      method: "PATCH",
      path: CROSS_CONNECTION_BASE,
      operationId: "ExpressRouteCrossConnections_UpdateTags",
      inputSchema: tagsInputSchema,
      handler: (input) =>
        run(tagsInputSchema, input, async (parsed): Promise<ExpressRouteCrossConnection> => {
          const body: TagsObject = { tags: parsed.tags };
          return client.updateTags(
            { resourceGroupName: parsed.resourceGroupName, crossConnectionName: parsed.crossConnectionName },
            body,
            { apiVersion: parsed.apiVersion }
          );
        }),
    },
    {
      name: "express_route_cross_connections_create_or_update",
      description: "Updates the specified ExpressRouteCrossConnection (long running operation).",
      method: "PUT",
      path: CROSS_CONNECTION_BASE,
      operationId: "ExpressRouteCrossConnections_CreateOrUpdate",
      inputSchema: createOrUpdateInputSchema,
      handler: (input) =>
        run(createOrUpdateInputSchema, input, async (parsed): Promise<ExpressRouteCrossConnection> => {
          const body: ExpressRouteCrossConnection = parsed.crossConnection;
          return client.createOrUpdate(
            { resourceGroupName: parsed.resourceGroupName, crossConnectionName: parsed.crossConnectionName },
            body,
            { apiVersion: parsed.apiVersion }
          );
        }),
    },
    {
      name: "express_route_cross_connection_peerings_list",
      description: "Gets all peerings in a specified ExpressRouteCrossConnection.",
      method: "GET",
      path: `${CROSS_CONNECTION_BASE}/peerings`,
      operationId: "ExpressRouteCrossConnectionPeerings_List",
      inputSchema: crossConnectionSchemaInput,
      handler: (input) =>
        run(crossConnectionSchemaInput, input, async (parsed): Promise<ExpressRouteCrossConnectionPeeringList> =>
          client.listPeerings(
            { resourceGroupName: parsed.resourceGroupName, crossConnectionName: parsed.crossConnectionName },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "express_route_cross_connection_peerings_delete",
      description: "Deletes the specified peering from the ExpressRouteCrossConnection (long running operation).",
      method: "DELETE",
      path: PEERING_BASE,
      operationId: "ExpressRouteCrossConnectionPeerings_Delete",
      inputSchema: peeringSchemaInput,
      handler: (input) =>
        run(peeringSchemaInput, input, async (parsed): Promise<null> => {
          await client.deletePeering(
            {
              resourceGroupName: parsed.resourceGroupName,
              crossConnectionName: parsed.crossConnectionName,
              peeringName: parsed.peeringName,
            },
            { apiVersion: parsed.apiVersion }
          );
          return null;
        }),
    },
    {
      name: "express_route_cross_connection_peerings_get",
      description: "Gets the specified peering for the ExpressRouteCrossConnection.",
      method: "GET",
      path: PEERING_BASE,
      operationId: "ExpressRouteCrossConnectionPeerings_Get",
      inputSchema: peeringSchemaInput,
      handler: (input) =>
        run(peeringSchemaInput, input, async (parsed): Promise<ExpressRouteCrossConnectionPeering> =>
          client.getPeering(
            {
              resourceGroupName: parsed.resourceGroupName,
              crossConnectionName: parsed.crossConnectionName,
              peeringName: parsed.peeringName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "express_route_cross_connection_peerings_create_or_update",
      description: "Creates or updates a peering in the specified ExpressRouteCrossConnection (long running operation).",
      method: "PUT",
      path: PEERING_BASE,
      operationId: "ExpressRouteCrossConnectionPeerings_CreateOrUpdate",
      inputSchema: createOrUpdatePeeringInputSchema,
      handler: (input) =>
        run(createOrUpdatePeeringInputSchema, input, async (parsed): Promise<ExpressRouteCrossConnectionPeering> => {
          const body: ExpressRouteCrossConnectionPeering = parsed.peering;
          return client.createOrUpdatePeering(
            {
              resourceGroupName: parsed.resourceGroupName,
              crossConnectionName: parsed.crossConnectionName,
              peeringName: parsed.peeringName,
            },
            body,
            { apiVersion: parsed.apiVersion }
          );
        }),
    },
    {
      name: "express_route_cross_connections_list_arp_table",
      description: "Gets the currently advertised ARP table of an ExpressRouteCrossConnection (long running operation).",
      method: "POST",
      path: `${PEERING_BASE}/arpTables/{devicePath}`,
      operationId: "ExpressRouteCrossConnections_ListArpTable",
      inputSchema: deviceSchemaInput,
      handler: (input) =>
        run(deviceSchemaInput, input, async (parsed): Promise<ExpressRouteCrossConnectionArpTable> =>
          client.listArpTable(
            {
              resourceGroupName: parsed.resourceGroupName,
              crossConnectionName: parsed.crossConnectionName,
              peeringName: parsed.peeringName,
              devicePath: parsed.devicePath,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "express_route_cross_connections_list_routes_table",
      description: "Gets the currently advertised routes table of an ExpressRouteCrossConnection (long running operation).",
      method: "POST",
      path: `${PEERING_BASE}/routeTables/{devicePath}`,
      operationId: "ExpressRouteCrossConnections_ListRoutesTable",
      inputSchema: deviceSchemaInput,
      handler: (input) =>
        run(deviceSchemaInput, input, async (parsed): Promise<ExpressRouteCrossConnectionRouteTable> =>
          client.listRoutesTable(
            {
              resourceGroupName: parsed.resourceGroupName,
              crossConnectionName: parsed.crossConnectionName,
              peeringName: parsed.peeringName,
              devicePath: parsed.devicePath,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "express_route_cross_connections_list_routes_table_summary",
      description: "Gets the route table summary of an ExpressRouteCrossConnection (long running operation).",
      method: "POST",
      path: `${PEERING_BASE}/routeTablesSummary/{devicePath}`,
      operationId: "ExpressRouteCrossConnections_ListRoutesTableSummary",
      inputSchema: deviceSchemaInput,
      handler: (input) =>
        run(
          deviceSchemaInput,
          input,
          async (parsed): Promise<ExpressRouteCrossConnectionsRoutesTableSummaryListResult> =>
            client.listRoutesTableSummary(
              {
                resourceGroupName: parsed.resourceGroupName,
                crossConnectionName: parsed.crossConnectionName,
                peeringName: parsed.peeringName,
                devicePath: parsed.devicePath,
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
