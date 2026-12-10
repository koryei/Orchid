import { z } from "zod";
import {
  ApiError,
  ExpressRouteCrossConnectionClient,
  type ClientOptions,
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

const SERVER_NAME = "apisguru-apis-azure.com-network-expressroutecrossconnection-2018-11-01-swagger";
const SERVER_VERSION = "0.0.1";

const apiVersionField = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version; defaults to 2018-11-01");
const subscriptionIdField = z.string().min(1).describe("The Microsoft Azure subscription id");
const resourceGroupNameField = z.string().min(1).describe("The name of the resource group");
const crossConnectionNameField = z
  .string()
  .min(1)
  .describe("The name of the ExpressRouteCrossConnection (service key of the circuit)");
const peeringNameField = z
  .string()
  .min(1)
  .describe("The name of the peering, e.g. AzurePrivatePeering");
const devicePathField = z.string().min(1).describe("The path of the device, e.g. primary or secondary");

const tagsBodySchema = z
  .object({
    tags: z.record(z.string()).optional().describe("Resource tags to set on the cross connection"),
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

const ipv6PeeringConfigSchema = z
  .object({
    microsoftPeeringConfig: peeringConfigSchema.optional(),
    primaryPeerAddressPrefix: z.string().optional(),
    secondaryPeerAddressPrefix: z.string().optional(),
    state: z.enum(["Disabled", "Enabled"]).optional(),
  })
  .strict();

const peeringBodySchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    etag: z.string().optional(),
    properties: z
      .object({
        gatewayManagerEtag: z.string().optional(),
        ipv6PeeringConfig: ipv6PeeringConfigSchema.optional(),
        microsoftPeeringConfig: peeringConfigSchema.optional(),
        peerASN: z.number().int().min(1).max(4294967295).optional(),
        peeringType: z
          .enum(["AzurePublicPeering", "AzurePrivatePeering", "MicrosoftPeering"])
          .optional(),
        primaryPeerAddressPrefix: z.string().optional(),
        secondaryPeerAddressPrefix: z.string().optional(),
        sharedKey: z.string().optional(),
        state: z.enum(["Disabled", "Enabled"]).optional(),
        vlanId: z.number().int().optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const crossConnectionBodySchema = z
  .object({
    id: z.string().optional(),
    location: z.string().optional(),
    tags: z.record(z.string()).optional(),
    etag: z.string().optional(),
    properties: z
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
      .strict()
      .optional(),
  })
  .strict();

const subscriptionSchema = z
  .object({ subscriptionId: subscriptionIdField, apiVersion: apiVersionField })
  .strict();

const resourceGroupSchema = z
  .object({
    subscriptionId: subscriptionIdField,
    resourceGroupName: resourceGroupNameField,
    apiVersion: apiVersionField,
  })
  .strict();

const crossConnectionSchema = z
  .object({
    subscriptionId: subscriptionIdField,
    resourceGroupName: resourceGroupNameField,
    crossConnectionName: crossConnectionNameField,
    apiVersion: apiVersionField,
  })
  .strict();

const peeringSchema = z
  .object({
    subscriptionId: subscriptionIdField,
    resourceGroupName: resourceGroupNameField,
    crossConnectionName: crossConnectionNameField,
    peeringName: peeringNameField,
    apiVersion: apiVersionField,
  })
  .strict();

const devicePathSchema = z
  .object({
    subscriptionId: subscriptionIdField,
    resourceGroupName: resourceGroupNameField,
    crossConnectionName: crossConnectionNameField,
    peeringName: peeringNameField,
    devicePath: devicePathField,
    apiVersion: apiVersionField,
  })
  .strict();

const updateTagsSchema = crossConnectionSchema.extend({ body: tagsBodySchema }).strict();
const createOrUpdateCrossConnectionSchema = crossConnectionSchema
  .extend({ body: crossConnectionBodySchema })
  .strict();
const createOrUpdatePeeringSchema = peeringSchema.extend({ body: peeringBodySchema }).strict();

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
export function createMcpTools(client: ExpressRouteCrossConnectionClient): readonly McpTool[] {
  return [
    {
      name: "express_route_cross_connections_list",
      description:
        "Retrieves all the ExpressRouteCrossConnections in a subscription (GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteCrossConnections).",
      method: "GET",
      path:
        "/subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteCrossConnections",
      operationId: "ExpressRouteCrossConnections_List",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, (p) =>
          client.listExpressRouteCrossConnections({
            subscriptionId: p.subscriptionId,
            apiVersion: p.apiVersion,
          })
        ),
    },
    {
      name: "express_route_cross_connections_list_by_resource_group",
      description:
        "Retrieves all the ExpressRouteCrossConnections in a resource group (GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCrossConnections).",
      method: "GET",
      path:
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCrossConnections",
      operationId: "ExpressRouteCrossConnections_ListByResourceGroup",
      inputSchema: resourceGroupSchema,
      handler: (input) =>
        run(resourceGroupSchema, input, (p) =>
          client.listExpressRouteCrossConnectionsByResourceGroup({
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            apiVersion: p.apiVersion,
          })
        ),
    },
    {
      name: "express_route_cross_connections_get",
      description:
        "Gets details about the specified ExpressRouteCrossConnection (GET .../expressRouteCrossConnections/{crossConnectionName}).",
      method: "GET",
      path:
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCrossConnections/{crossConnectionName}",
      operationId: "ExpressRouteCrossConnections_Get",
      inputSchema: crossConnectionSchema,
      handler: (input) =>
        run(crossConnectionSchema, input, (p) =>
          client.getExpressRouteCrossConnection({
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            crossConnectionName: p.crossConnectionName,
            apiVersion: p.apiVersion,
          })
        ),
    },
    {
      name: "express_route_cross_connections_update_tags",
      description:
        "Updates the tags of an ExpressRouteCrossConnection (PATCH .../expressRouteCrossConnections/{crossConnectionName}); long-running operation.",
      method: "PATCH",
      path:
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCrossConnections/{crossConnectionName}",
      operationId: "ExpressRouteCrossConnections_UpdateTags",
      inputSchema: updateTagsSchema,
      handler: (input) =>
        run(updateTagsSchema, input, (p) =>
          client.updateExpressRouteCrossConnectionTags(
            {
              subscriptionId: p.subscriptionId,
              resourceGroupName: p.resourceGroupName,
              crossConnectionName: p.crossConnectionName,
              apiVersion: p.apiVersion,
            },
            p.body
          )
        ),
    },
    {
      name: "express_route_cross_connections_create_or_update",
      description:
        "Updates the specified ExpressRouteCrossConnection (PUT .../expressRouteCrossConnections/{crossConnectionName}); long-running operation.",
      method: "PUT",
      path:
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCrossConnections/{crossConnectionName}",
      operationId: "ExpressRouteCrossConnections_CreateOrUpdate",
      inputSchema: createOrUpdateCrossConnectionSchema,
      handler: (input) =>
        run(createOrUpdateCrossConnectionSchema, input, (p) =>
          client.createOrUpdateExpressRouteCrossConnection(
            {
              subscriptionId: p.subscriptionId,
              resourceGroupName: p.resourceGroupName,
              crossConnectionName: p.crossConnectionName,
              apiVersion: p.apiVersion,
            },
            p.body
          )
        ),
    },
    {
      name: "express_route_cross_connection_peerings_list",
      description:
        "Gets all peerings in a specified ExpressRouteCrossConnection (GET .../expressRouteCrossConnections/{crossConnectionName}/peerings).",
      method: "GET",
      path:
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCrossConnections/{crossConnectionName}/peerings",
      operationId: "ExpressRouteCrossConnectionPeerings_List",
      inputSchema: crossConnectionSchema,
      handler: (input) =>
        run(crossConnectionSchema, input, (p) =>
          client.listExpressRouteCrossConnectionPeerings({
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            crossConnectionName: p.crossConnectionName,
            apiVersion: p.apiVersion,
          })
        ),
    },
    {
      name: "express_route_cross_connection_peerings_delete",
      description:
        "Deletes the specified peering from the ExpressRouteCrossConnection (DELETE .../peerings/{peeringName}); long-running operation.",
      method: "DELETE",
      path:
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCrossConnections/{crossConnectionName}/peerings/{peeringName}",
      operationId: "ExpressRouteCrossConnectionPeerings_Delete",
      inputSchema: peeringSchema,
      handler: (input) =>
        run(peeringSchema, input, (p) =>
          client.deleteExpressRouteCrossConnectionPeering({
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            crossConnectionName: p.crossConnectionName,
            peeringName: p.peeringName,
            apiVersion: p.apiVersion,
          })
        ),
    },
    {
      name: "express_route_cross_connection_peerings_get",
      description:
        "Gets the specified peering for the ExpressRouteCrossConnection (GET .../peerings/{peeringName}).",
      method: "GET",
      path:
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCrossConnections/{crossConnectionName}/peerings/{peeringName}",
      operationId: "ExpressRouteCrossConnectionPeerings_Get",
      inputSchema: peeringSchema,
      handler: (input) =>
        run(peeringSchema, input, (p) =>
          client.getExpressRouteCrossConnectionPeering({
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            crossConnectionName: p.crossConnectionName,
            peeringName: p.peeringName,
            apiVersion: p.apiVersion,
          })
        ),
    },
    {
      name: "express_route_cross_connection_peerings_create_or_update",
      description:
        "Creates or updates a peering in the specified ExpressRouteCrossConnection (PUT .../peerings/{peeringName}); long-running operation.",
      method: "PUT",
      path:
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCrossConnections/{crossConnectionName}/peerings/{peeringName}",
      operationId: "ExpressRouteCrossConnectionPeerings_CreateOrUpdate",
      inputSchema: createOrUpdatePeeringSchema,
      handler: (input) =>
        run(createOrUpdatePeeringSchema, input, (p) =>
          client.createOrUpdateExpressRouteCrossConnectionPeering(
            {
              subscriptionId: p.subscriptionId,
              resourceGroupName: p.resourceGroupName,
              crossConnectionName: p.crossConnectionName,
              peeringName: p.peeringName,
              apiVersion: p.apiVersion,
            },
            p.body
          )
        ),
    },
    {
      name: "express_route_cross_connections_list_arp_table",
      description:
        "Gets the currently advertised ARP table associated with the express route cross connection (POST .../peerings/{peeringName}/arpTables/{devicePath}); long-running operation.",
      method: "POST",
      path:
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCrossConnections/{crossConnectionName}/peerings/{peeringName}/arpTables/{devicePath}",
      operationId: "ExpressRouteCrossConnections_ListArpTable",
      inputSchema: devicePathSchema,
      handler: (input) =>
        run(devicePathSchema, input, (p) =>
          client.listExpressRouteCrossConnectionArpTable({
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            crossConnectionName: p.crossConnectionName,
            peeringName: p.peeringName,
            devicePath: p.devicePath,
            apiVersion: p.apiVersion,
          })
        ),
    },
    {
      name: "express_route_cross_connections_list_routes_table",
      description:
        "Gets the currently advertised routes table associated with the express route cross connection (POST .../routeTables/{devicePath}); long-running operation.",
      method: "POST",
      path:
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCrossConnections/{crossConnectionName}/peerings/{peeringName}/routeTables/{devicePath}",
      operationId: "ExpressRouteCrossConnections_ListRoutesTable",
      inputSchema: devicePathSchema,
      handler: (input) =>
        run(devicePathSchema, input, (p) =>
          client.listExpressRouteCrossConnectionRoutesTable({
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            crossConnectionName: p.crossConnectionName,
            peeringName: p.peeringName,
            devicePath: p.devicePath,
            apiVersion: p.apiVersion,
          })
        ),
    },
    {
      name: "express_route_cross_connections_list_routes_table_summary",
      description:
        "Gets the route table summary associated with the express route cross connection (POST .../routeTablesSummary/{devicePath}); long-running operation.",
      method: "POST",
      path:
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCrossConnections/{crossConnectionName}/peerings/{peeringName}/routeTablesSummary/{devicePath}",
      operationId: "ExpressRouteCrossConnections_ListRoutesTableSummary",
      inputSchema: devicePathSchema,
      handler: (input) =>
        run(devicePathSchema, input, (p) =>
          client.listExpressRouteCrossConnectionRoutesTableSummary({
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            crossConnectionName: p.crossConnectionName,
            peeringName: p.peeringName,
            devicePath: p.devicePath,
            apiVersion: p.apiVersion,
          })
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
