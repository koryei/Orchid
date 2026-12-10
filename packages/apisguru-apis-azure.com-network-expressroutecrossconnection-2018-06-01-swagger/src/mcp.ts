import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  type ClientOptions,
  type ExpressRouteCrossConnection,
  type ExpressRouteCrossConnectionPeering,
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

/** Semantic MCP server exposing every operation of the ExpressRoute API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME =
  "apisguru-apis-azure.com-network-expressroutecrossconnection-2018-06-01-swagger";
const SERVER_VERSION = "0.0.1";

const apiVersionField = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version override (default 2018-06-01).");

const subscriptionSchema = z
  .object({
    subscriptionId: z.string().min(1).describe("The Azure subscription id."),
    apiVersion: apiVersionField,
  })
  .strict();

const resourceGroupSchema = z
  .object({
    subscriptionId: z.string().min(1).describe("The Azure subscription id."),
    resourceGroupName: z.string().min(1).describe("The name of the resource group."),
    apiVersion: apiVersionField,
  })
  .strict();

const crossConnectionSchema = z
  .object({
    subscriptionId: z.string().min(1).describe("The Azure subscription id."),
    resourceGroupName: z.string().min(1).describe("The name of the resource group."),
    crossConnectionName: z
      .string()
      .min(1)
      .describe("The name of the ExpressRouteCrossConnection (service key of the circuit)."),
    apiVersion: apiVersionField,
  })
  .strict();

const peeringSchema = crossConnectionSchema
  .extend({
    peeringName: z.string().min(1).describe("The name of the peering."),
  })
  .strict();

const devicePathSchema = peeringSchema
  .extend({
    devicePath: z.string().min(1).describe("The path of the device, e.g. primary."),
  })
  .strict();

const tagsBodySchema = z
  .object({
    tags: z.record(z.string()).optional().describe("Resource tags."),
  })
  .strict();

const updateTagsSchema = crossConnectionSchema.extend({ body: tagsBodySchema }).strict();

const peeringPropertiesSchema = z
  .object({
    azureASN: z.number().int().optional(),
    gatewayManagerEtag: z.string().optional(),
    ipv6PeeringConfig: z.record(z.unknown()).optional(),
    lastModifiedBy: z.string().optional(),
    microsoftPeeringConfig: z.record(z.unknown()).optional(),
    peerASN: z.number().int().optional(),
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

const connectionPropertiesSchema = z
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
  .strict();

const connectionBodySchema = z
  .object({
    etag: z.string().optional(),
    id: z.string().optional(),
    location: z.string().optional(),
    name: z.string().optional(),
    properties: connectionPropertiesSchema.optional(),
    tags: z.record(z.string()).optional(),
    type: z.string().optional(),
  })
  .strict();

const createOrUpdateConnectionSchema = crossConnectionSchema
  .extend({ body: connectionBodySchema })
  .strict();

const createOrUpdatePeeringSchema = peeringSchema
  .extend({ body: peeringBodySchema })
  .strict();

function textResult(data: unknown): McpToolResult {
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

function endpoint(operationId: string): { method: string; path: string } {
  const found = SDK_ENDPOINTS.find((entry) => entry.operationId === operationId);
  if (!found) {
    throw new Error(`Unknown operation: ${operationId}`);
  }
  return { method: found.method, path: found.path };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "express_route_cross_connections_list",
      description: "Retrieve all ExpressRoute cross connections in a subscription.",
      ...endpoint("ExpressRouteCrossConnections_List"),
      operationId: "ExpressRouteCrossConnections_List",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, async (parsed) =>
          client.listCrossConnections(
            { subscriptionId: parsed.subscriptionId },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "express_route_cross_connections_list_by_resource_group",
      description: "Retrieve all ExpressRoute cross connections in a resource group.",
      ...endpoint("ExpressRouteCrossConnections_ListByResourceGroup"),
      operationId: "ExpressRouteCrossConnections_ListByResourceGroup",
      inputSchema: resourceGroupSchema,
      handler: (input) =>
        run(resourceGroupSchema, input, async (parsed) =>
          client.listCrossConnectionsByResourceGroup(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "express_route_cross_connections_get",
      description: "Get details about the specified ExpressRoute cross connection.",
      ...endpoint("ExpressRouteCrossConnections_Get"),
      operationId: "ExpressRouteCrossConnections_Get",
      inputSchema: crossConnectionSchema,
      handler: (input) =>
        run(crossConnectionSchema, input, async (parsed) =>
          client.getCrossConnection(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              crossConnectionName: parsed.crossConnectionName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "express_route_cross_connections_update_tags",
      description: "Update the tags of an ExpressRoute cross connection.",
      ...endpoint("ExpressRouteCrossConnections_UpdateTags"),
      operationId: "ExpressRouteCrossConnections_UpdateTags",
      inputSchema: updateTagsSchema,
      handler: (input) =>
        run(updateTagsSchema, input, async (parsed) =>
          client.updateCrossConnectionTags(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              crossConnectionName: parsed.crossConnectionName,
              body: parsed.body,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "express_route_cross_connections_create_or_update",
      description: "Create or update the specified ExpressRoute cross connection.",
      ...endpoint("ExpressRouteCrossConnections_CreateOrUpdate"),
      operationId: "ExpressRouteCrossConnections_CreateOrUpdate",
      inputSchema: createOrUpdateConnectionSchema,
      handler: (input) =>
        run(createOrUpdateConnectionSchema, input, async (parsed) =>
          client.createOrUpdateCrossConnection(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              crossConnectionName: parsed.crossConnectionName,
              body: parsed.body as ExpressRouteCrossConnection,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "express_route_cross_connection_peerings_list",
      description: "Get all peerings in a specified ExpressRoute cross connection.",
      ...endpoint("ExpressRouteCrossConnectionPeerings_List"),
      operationId: "ExpressRouteCrossConnectionPeerings_List",
      inputSchema: crossConnectionSchema,
      handler: (input) =>
        run(crossConnectionSchema, input, async (parsed) =>
          client.listPeerings(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              crossConnectionName: parsed.crossConnectionName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "express_route_cross_connection_peerings_get",
      description: "Get the specified peering for the ExpressRoute cross connection.",
      ...endpoint("ExpressRouteCrossConnectionPeerings_Get"),
      operationId: "ExpressRouteCrossConnectionPeerings_Get",
      inputSchema: peeringSchema,
      handler: (input) =>
        run(peeringSchema, input, async (parsed) =>
          client.getPeering(
            {
              subscriptionId: parsed.subscriptionId,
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
      description: "Create or update a peering in the specified ExpressRoute cross connection.",
      ...endpoint("ExpressRouteCrossConnectionPeerings_CreateOrUpdate"),
      operationId: "ExpressRouteCrossConnectionPeerings_CreateOrUpdate",
      inputSchema: createOrUpdatePeeringSchema,
      handler: (input) =>
        run(createOrUpdatePeeringSchema, input, async (parsed) =>
          client.createOrUpdatePeering(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              crossConnectionName: parsed.crossConnectionName,
              peeringName: parsed.peeringName,
              body: parsed.body as ExpressRouteCrossConnectionPeering,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "express_route_cross_connection_peerings_delete",
      description: "Delete the specified peering from the ExpressRoute cross connection.",
      ...endpoint("ExpressRouteCrossConnectionPeerings_Delete"),
      operationId: "ExpressRouteCrossConnectionPeerings_Delete",
      inputSchema: peeringSchema,
      handler: (input) =>
        run(peeringSchema, input, async (parsed) => {
          await client.deletePeering(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              crossConnectionName: parsed.crossConnectionName,
              peeringName: parsed.peeringName,
            },
            { apiVersion: parsed.apiVersion }
          );
          return { deleted: parsed.peeringName };
        }),
    },
    {
      name: "express_route_cross_connections_list_arp_table",
      description: "Get the currently advertised ARP table of a cross connection peering.",
      ...endpoint("ExpressRouteCrossConnections_ListArpTable"),
      operationId: "ExpressRouteCrossConnections_ListArpTable",
      inputSchema: devicePathSchema,
      handler: (input) =>
        run(devicePathSchema, input, async (parsed) =>
          client.listArpTable(
            {
              subscriptionId: parsed.subscriptionId,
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
      description: "Get the currently advertised routes table of a cross connection peering.",
      ...endpoint("ExpressRouteCrossConnections_ListRoutesTable"),
      operationId: "ExpressRouteCrossConnections_ListRoutesTable",
      inputSchema: devicePathSchema,
      handler: (input) =>
        run(devicePathSchema, input, async (parsed) =>
          client.listRoutesTable(
            {
              subscriptionId: parsed.subscriptionId,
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
      description: "Get the route table summary of a cross connection peering.",
      ...endpoint("ExpressRouteCrossConnections_ListRoutesTableSummary"),
      operationId: "ExpressRouteCrossConnections_ListRoutesTableSummary",
      inputSchema: devicePathSchema,
      handler: (input) =>
        run(devicePathSchema, input, async (parsed) =>
          client.listRoutesTableSummary(
            {
              subscriptionId: parsed.subscriptionId,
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

export type { ClientOptions, ExpressRouteCrossConnection, ExpressRouteCrossConnectionPeering };
