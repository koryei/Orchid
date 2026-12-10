import { z } from "zod";
import {
  ApiError,
  ExpressRouteCircuitClient,
  type AuthorizationListResult,
  type ExpressRouteCircuit,
  type ExpressRouteCircuitAuthorization,
  type ExpressRouteCircuitConnection,
  type ExpressRouteCircuitConnectionListResult,
  type ExpressRouteCircuitListResult,
  type ExpressRouteCircuitPeering,
  type ExpressRouteCircuitPeeringListResult,
  type ExpressRouteCircuitStats,
  type ExpressRouteCircuitsArpTableListResult,
  type ExpressRouteCircuitsRoutesTableListResult,
  type ExpressRouteCircuitsRoutesTableSummaryListResult,
  type ExpressRouteServiceProviderListResult,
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

/** Semantic MCP server exposing every operation of the ExpressRoute circuit API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-expressroutecircuit-2018-10-01-swagger";
const SERVER_VERSION = "0.0.1";

const CIRCUIT_BASE = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits";

const subscriptionIdSchema = z.string().min(1).describe("The subscription credentials which uniquely identify the Microsoft Azure subscription.");
const resourceGroupNameSchema = z.string().min(1).describe("The name of the resource group.");
const circuitNameSchema = z.string().min(1).describe("The name of the express route circuit.");
const authorizationNameSchema = z.string().min(1).describe("The name of the authorization.");
const peeringNameSchema = z.string().min(1).describe("The name of the peering.");
const connectionNameSchema = z.string().min(1).describe("The name of the express route circuit connection.");
const devicePathSchema = z.string().min(1).describe("The path of the device.");
const apiVersionSchema = z.string().optional().describe("Client API version override; defaults to 2018-10-01.");

const tagsObjectSchema: z.ZodType<TagsObject> = z
  .object({ tags: z.record(z.string()).optional().describe("Resource tags.") })
  .strict();

const subResourceSchema = z.object({ id: z.string().optional().describe("Resource ID.") }).strict();

const circuitStatsSchema = z
  .object({
    primarybytesIn: z.number().optional(),
    primarybytesOut: z.number().optional(),
    secondarybytesIn: z.number().optional(),
    secondarybytesOut: z.number().optional(),
  })
  .strict();

const peeringConfigSchema = z
  .object({
    advertisedCommunities: z.array(z.string()).optional(),
    advertisedPublicPrefixes: z.array(z.string()).optional(),
    advertisedPublicPrefixesState: z.string().optional(),
    customerASN: z.number().optional(),
    legacyMode: z.number().optional(),
    routingRegistryName: z.string().optional(),
  })
  .strict();

const connectionPropertiesSchema = z
  .object({
    addressPrefix: z.string().optional().describe("/29 IP address space to carve out Customer addresses for tunnels."),
    authorizationKey: z.string().optional().describe("The authorization key."),
    expressRouteCircuitPeering: subResourceSchema.optional(),
    peerExpressRouteCircuitPeering: subResourceSchema.optional(),
  })
  .strict();

const circuitAuthorizationSchema: z.ZodType<ExpressRouteCircuitAuthorization> = z
  .object({
    etag: z.string().optional(),
    id: z.string().optional(),
    name: z.string().optional(),
    properties: z
      .object({
        authorizationKey: z.string().optional(),
        authorizationUseStatus: z.enum(["Available", "InUse"]).optional(),
        provisioningState: z.string().optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const circuitPeeringSchema: z.ZodType<ExpressRouteCircuitPeering> = z
  .object({
    etag: z.string().optional(),
    id: z.string().optional(),
    name: z.string().optional(),
    properties: z
      .object({
        azureASN: z.number().optional(),
        connections: z
          .array(
            z
              .object({
                etag: z.string().optional(),
                id: z.string().optional(),
                name: z.string().optional(),
                properties: connectionPropertiesSchema.optional(),
              })
              .strict()
          )
          .optional(),
        expressRouteConnection: subResourceSchema.optional(),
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
        peerASN: z.number().optional(),
        peeringType: z.enum(["AzurePublicPeering", "AzurePrivatePeering", "MicrosoftPeering"]).optional(),
        primaryAzurePort: z.string().optional(),
        primaryPeerAddressPrefix: z.string().optional(),
        provisioningState: z.string().optional(),
        secondaryAzurePort: z.string().optional(),
        secondaryPeerAddressPrefix: z.string().optional(),
        sharedKey: z.string().optional(),
        state: z.enum(["Disabled", "Enabled"]).optional(),
        stats: circuitStatsSchema.optional(),
        vlanId: z.number().optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const circuitConnectionSchema: z.ZodType<ExpressRouteCircuitConnection> = z
  .object({
    etag: z.string().optional(),
    id: z.string().optional(),
    name: z.string().optional(),
    properties: connectionPropertiesSchema.optional(),
  })
  .strict();

const circuitSchema: z.ZodType<ExpressRouteCircuit> = z
  .object({
    etag: z.string().optional(),
    id: z.string().optional(),
    location: z.string().optional(),
    name: z.string().optional(),
    tags: z.record(z.string()).optional(),
    type: z.string().optional(),
    sku: z
      .object({
        family: z.enum(["UnlimitedData", "MeteredData"]).optional(),
        name: z.string().optional(),
        tier: z.enum(["Standard", "Premium", "Basic"]).optional(),
      })
      .strict()
      .optional(),
    properties: z
      .object({
        allowClassicOperations: z.boolean().optional(),
        allowGlobalReach: z.boolean().optional(),
        authorizations: z.array(circuitAuthorizationSchema).optional(),
        bandwidthInGbps: z.number().optional(),
        circuitProvisioningState: z.string().optional(),
        expressRoutePort: subResourceSchema.optional(),
        gatewayManagerEtag: z.string().optional(),
        peerings: z.array(circuitPeeringSchema).optional(),
        provisioningState: z.string().optional(),
        serviceKey: z.string().optional(),
        serviceProviderNotes: z.string().optional(),
        serviceProviderProperties: z
          .object({
            bandwidthInMbps: z.number().optional(),
            peeringLocation: z.string().optional(),
            serviceProviderName: z.string().optional(),
          })
          .strict()
          .optional(),
        serviceProviderProvisioningState: z
          .enum(["NotProvisioned", "Provisioning", "Provisioned", "Deprovisioning"])
          .optional(),
        stag: z.number().optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const subscriptionScopeSchema = z.object({ subscriptionId: subscriptionIdSchema, apiVersion: apiVersionSchema }).strict();

const circuitScopeSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    circuitName: circuitNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const authorizationScopeSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    circuitName: circuitNameSchema,
    authorizationName: authorizationNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const peeringScopeSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    circuitName: circuitNameSchema,
    peeringName: peeringNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const deviceScopeSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    circuitName: circuitNameSchema,
    peeringName: peeringNameSchema,
    devicePath: devicePathSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const connectionScopeSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    circuitName: circuitNameSchema,
    peeringName: peeringNameSchema,
    connectionName: connectionNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const circuitWithTagsSchema = circuitScopeSchema.extend({ body: tagsObjectSchema.describe("Tags object for patch operations.") }).strict();

const circuitWithBodySchema = circuitScopeSchema
  .extend({ body: circuitSchema.describe("Parameters supplied to the create or update express route circuit operation.") })
  .strict();

const authorizationWithBodySchema = authorizationScopeSchema
  .extend({ body: circuitAuthorizationSchema.describe("Parameters supplied to create or update an authorization.") })
  .strict();

const peeringWithBodySchema = peeringScopeSchema
  .extend({ body: circuitPeeringSchema.describe("Parameters supplied to create or update a peering.") })
  .strict();

const connectionWithBodySchema = connectionScopeSchema
  .extend({ body: circuitConnectionSchema.describe("Parameters supplied to create or update a circuit connection.") })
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
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: ExpressRouteCircuitClient): readonly McpTool[] {
  return [
    {
      name: "express_route_circuits_list_all",
      description: "Gets all the express route circuits in a subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteCircuits",
      operationId: "ExpressRouteCircuits_ListAll",
      inputSchema: subscriptionScopeSchema,
      handler: (input) =>
        run(
          subscriptionScopeSchema,
          input,
          async (parsed): Promise<ExpressRouteCircuitListResult> =>
            client.listAllExpressRouteCircuits(parsed.subscriptionId)
        ),
    },
    {
      name: "express_route_service_providers_list",
      description: "Gets all the available express route service providers.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteServiceProviders",
      operationId: "ExpressRouteServiceProviders_List",
      inputSchema: subscriptionScopeSchema,
      handler: (input) =>
        run(
          subscriptionScopeSchema,
          input,
          async (parsed): Promise<ExpressRouteServiceProviderListResult> =>
            client.listExpressRouteServiceProviders(parsed.subscriptionId)
        ),
    },
    {
      name: "express_route_circuits_list",
      description: "Gets all the express route circuits in a resource group.",
      method: "GET",
      path: CIRCUIT_BASE,
      operationId: "ExpressRouteCircuits_List",
      inputSchema: circuitScopeSchema,
      handler: (input) =>
        run(
          circuitScopeSchema,
          input,
          async (parsed): Promise<ExpressRouteCircuitListResult> =>
            client.listExpressRouteCircuits(parsed.subscriptionId, parsed.resourceGroupName)
        ),
    },
    {
      name: "express_route_circuits_delete",
      description: "Deletes the specified express route circuit.",
      method: "DELETE",
      path: `${CIRCUIT_BASE}/{circuitName}`,
      operationId: "ExpressRouteCircuits_Delete",
      inputSchema: circuitScopeSchema,
      handler: (input) =>
        run(circuitScopeSchema, input, async (parsed): Promise<null> => {
          await client.deleteExpressRouteCircuit(parsed.subscriptionId, parsed.resourceGroupName, parsed.circuitName);
          return null;
        }),
    },
    {
      name: "express_route_circuits_get",
      description: "Gets information about the specified express route circuit.",
      method: "GET",
      path: `${CIRCUIT_BASE}/{circuitName}`,
      operationId: "ExpressRouteCircuits_Get",
      inputSchema: circuitScopeSchema,
      handler: (input) =>
        run(
          circuitScopeSchema,
          input,
          async (parsed): Promise<ExpressRouteCircuit> =>
            client.getExpressRouteCircuit(parsed.subscriptionId, parsed.resourceGroupName, parsed.circuitName)
        ),
    },
    {
      name: "express_route_circuits_update_tags",
      description: "Updates an express route circuit tags.",
      method: "PATCH",
      path: `${CIRCUIT_BASE}/{circuitName}`,
      operationId: "ExpressRouteCircuits_UpdateTags",
      inputSchema: circuitWithTagsSchema,
      handler: (input) =>
        run(
          circuitWithTagsSchema,
          input,
          async (parsed): Promise<ExpressRouteCircuit> =>
            client.updateExpressRouteCircuitTags(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.circuitName,
              parsed.body
            )
        ),
    },
    {
      name: "express_route_circuits_create_or_update",
      description: "Creates or updates an express route circuit.",
      method: "PUT",
      path: `${CIRCUIT_BASE}/{circuitName}`,
      operationId: "ExpressRouteCircuits_CreateOrUpdate",
      inputSchema: circuitWithBodySchema,
      handler: (input) =>
        run(
          circuitWithBodySchema,
          input,
          async (parsed): Promise<ExpressRouteCircuit> =>
            client.createOrUpdateExpressRouteCircuit(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.circuitName,
              parsed.body
            )
        ),
    },
    {
      name: "express_route_circuit_authorizations_list",
      description: "Gets all authorizations in an express route circuit.",
      method: "GET",
      path: `${CIRCUIT_BASE}/{circuitName}/authorizations`,
      operationId: "ExpressRouteCircuitAuthorizations_List",
      inputSchema: circuitScopeSchema,
      handler: (input) =>
        run(
          circuitScopeSchema,
          input,
          async (parsed): Promise<AuthorizationListResult> =>
            client.listExpressRouteCircuitAuthorizations(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.circuitName
            )
        ),
    },
    {
      name: "express_route_circuit_authorizations_delete",
      description: "Deletes the specified authorization from the specified express route circuit.",
      method: "DELETE",
      path: `${CIRCUIT_BASE}/{circuitName}/authorizations/{authorizationName}`,
      operationId: "ExpressRouteCircuitAuthorizations_Delete",
      inputSchema: authorizationScopeSchema,
      handler: (input) =>
        run(authorizationScopeSchema, input, async (parsed): Promise<null> => {
          await client.deleteExpressRouteCircuitAuthorization(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.circuitName,
            parsed.authorizationName
          );
          return null;
        }),
    },
    {
      name: "express_route_circuit_authorizations_get",
      description: "Gets the specified authorization from the specified express route circuit.",
      method: "GET",
      path: `${CIRCUIT_BASE}/{circuitName}/authorizations/{authorizationName}`,
      operationId: "ExpressRouteCircuitAuthorizations_Get",
      inputSchema: authorizationScopeSchema,
      handler: (input) =>
        run(
          authorizationScopeSchema,
          input,
          async (parsed): Promise<ExpressRouteCircuitAuthorization> =>
            client.getExpressRouteCircuitAuthorization(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.circuitName,
              parsed.authorizationName
            )
        ),
    },
    {
      name: "express_route_circuit_authorizations_create_or_update",
      description: "Creates or updates an authorization in the specified express route circuit.",
      method: "PUT",
      path: `${CIRCUIT_BASE}/{circuitName}/authorizations/{authorizationName}`,
      operationId: "ExpressRouteCircuitAuthorizations_CreateOrUpdate",
      inputSchema: authorizationWithBodySchema,
      handler: (input) =>
        run(
          authorizationWithBodySchema,
          input,
          async (parsed): Promise<ExpressRouteCircuitAuthorization> =>
            client.createOrUpdateExpressRouteCircuitAuthorization(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.circuitName,
              parsed.authorizationName,
              parsed.body
            )
        ),
    },
    {
      name: "express_route_circuit_peerings_list",
      description: "Gets all peerings in a specified express route circuit.",
      method: "GET",
      path: `${CIRCUIT_BASE}/{circuitName}/peerings`,
      operationId: "ExpressRouteCircuitPeerings_List",
      inputSchema: circuitScopeSchema,
      handler: (input) =>
        run(
          circuitScopeSchema,
          input,
          async (parsed): Promise<ExpressRouteCircuitPeeringListResult> =>
            client.listExpressRouteCircuitPeerings(parsed.subscriptionId, parsed.resourceGroupName, parsed.circuitName)
        ),
    },
    {
      name: "express_route_circuit_peerings_delete",
      description: "Deletes the specified peering from the specified express route circuit.",
      method: "DELETE",
      path: `${CIRCUIT_BASE}/{circuitName}/peerings/{peeringName}`,
      operationId: "ExpressRouteCircuitPeerings_Delete",
      inputSchema: peeringScopeSchema,
      handler: (input) =>
        run(peeringScopeSchema, input, async (parsed): Promise<null> => {
          await client.deleteExpressRouteCircuitPeering(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.circuitName,
            parsed.peeringName
          );
          return null;
        }),
    },
    {
      name: "express_route_circuit_peerings_get",
      description: "Gets the specified peering for the express route circuit.",
      method: "GET",
      path: `${CIRCUIT_BASE}/{circuitName}/peerings/{peeringName}`,
      operationId: "ExpressRouteCircuitPeerings_Get",
      inputSchema: peeringScopeSchema,
      handler: (input) =>
        run(
          peeringScopeSchema,
          input,
          async (parsed): Promise<ExpressRouteCircuitPeering> =>
            client.getExpressRouteCircuitPeering(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.circuitName,
              parsed.peeringName
            )
        ),
    },
    {
      name: "express_route_circuit_peerings_create_or_update",
      description: "Creates or updates a peering in the specified express route circuits.",
      method: "PUT",
      path: `${CIRCUIT_BASE}/{circuitName}/peerings/{peeringName}`,
      operationId: "ExpressRouteCircuitPeerings_CreateOrUpdate",
      inputSchema: peeringWithBodySchema,
      handler: (input) =>
        run(
          peeringWithBodySchema,
          input,
          async (parsed): Promise<ExpressRouteCircuitPeering> =>
            client.createOrUpdateExpressRouteCircuitPeering(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.circuitName,
              parsed.peeringName,
              parsed.body
            )
        ),
    },
    {
      name: "express_route_circuits_list_arp_table",
      description: "Gets the currently advertised ARP table associated with the express route circuit in a resource group.",
      method: "POST",
      path: `${CIRCUIT_BASE}/{circuitName}/peerings/{peeringName}/arpTables/{devicePath}`,
      operationId: "ExpressRouteCircuits_ListArpTable",
      inputSchema: deviceScopeSchema,
      handler: (input) =>
        run(
          deviceScopeSchema,
          input,
          async (parsed): Promise<ExpressRouteCircuitsArpTableListResult> =>
            client.listArpTable(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.circuitName,
              parsed.peeringName,
              parsed.devicePath
            )
        ),
    },
    {
      name: "express_route_circuit_connections_list",
      description: "Gets all global reach connections associated with a private peering in an express route circuit.",
      method: "GET",
      path: `${CIRCUIT_BASE}/{circuitName}/peerings/{peeringName}/connections`,
      operationId: "ExpressRouteCircuitConnections_List",
      inputSchema: peeringScopeSchema,
      handler: (input) =>
        run(
          peeringScopeSchema,
          input,
          async (parsed): Promise<ExpressRouteCircuitConnectionListResult> =>
            client.listExpressRouteCircuitConnections(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.circuitName,
              parsed.peeringName
            )
        ),
    },
    {
      name: "express_route_circuit_connections_delete",
      description: "Deletes the specified Express Route Circuit Connection from the specified express route circuit.",
      method: "DELETE",
      path: `${CIRCUIT_BASE}/{circuitName}/peerings/{peeringName}/connections/{connectionName}`,
      operationId: "ExpressRouteCircuitConnections_Delete",
      inputSchema: connectionScopeSchema,
      handler: (input) =>
        run(connectionScopeSchema, input, async (parsed): Promise<null> => {
          await client.deleteExpressRouteCircuitConnection(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.circuitName,
            parsed.peeringName,
            parsed.connectionName
          );
          return null;
        }),
    },
    {
      name: "express_route_circuit_connections_get",
      description: "Gets the specified Express Route Circuit Connection from the specified express route circuit.",
      method: "GET",
      path: `${CIRCUIT_BASE}/{circuitName}/peerings/{peeringName}/connections/{connectionName}`,
      operationId: "ExpressRouteCircuitConnections_Get",
      inputSchema: connectionScopeSchema,
      handler: (input) =>
        run(
          connectionScopeSchema,
          input,
          async (parsed): Promise<ExpressRouteCircuitConnection> =>
            client.getExpressRouteCircuitConnection(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.circuitName,
              parsed.peeringName,
              parsed.connectionName
            )
        ),
    },
    {
      name: "express_route_circuit_connections_create_or_update",
      description: "Creates or updates a Express Route Circuit Connection in the specified express route circuits.",
      method: "PUT",
      path: `${CIRCUIT_BASE}/{circuitName}/peerings/{peeringName}/connections/{connectionName}`,
      operationId: "ExpressRouteCircuitConnections_CreateOrUpdate",
      inputSchema: connectionWithBodySchema,
      handler: (input) =>
        run(
          connectionWithBodySchema,
          input,
          async (parsed): Promise<ExpressRouteCircuitConnection> =>
            client.createOrUpdateExpressRouteCircuitConnection(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.circuitName,
              parsed.peeringName,
              parsed.connectionName,
              parsed.body
            )
        ),
    },
    {
      name: "express_route_circuits_list_routes_table",
      description: "Gets the currently advertised routes table associated with the express route circuit in a resource group.",
      method: "POST",
      path: `${CIRCUIT_BASE}/{circuitName}/peerings/{peeringName}/routeTables/{devicePath}`,
      operationId: "ExpressRouteCircuits_ListRoutesTable",
      inputSchema: deviceScopeSchema,
      handler: (input) =>
        run(
          deviceScopeSchema,
          input,
          async (parsed): Promise<ExpressRouteCircuitsRoutesTableListResult> =>
            client.listRoutesTable(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.circuitName,
              parsed.peeringName,
              parsed.devicePath
            )
        ),
    },
    {
      name: "express_route_circuits_list_routes_table_summary",
      description: "Gets the currently advertised routes table summary associated with the express route circuit in a resource group.",
      method: "POST",
      path: `${CIRCUIT_BASE}/{circuitName}/peerings/{peeringName}/routeTablesSummary/{devicePath}`,
      operationId: "ExpressRouteCircuits_ListRoutesTableSummary",
      inputSchema: deviceScopeSchema,
      handler: (input) =>
        run(
          deviceScopeSchema,
          input,
          async (parsed): Promise<ExpressRouteCircuitsRoutesTableSummaryListResult> =>
            client.listRoutesTableSummary(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.circuitName,
              parsed.peeringName,
              parsed.devicePath
            )
        ),
    },
    {
      name: "express_route_circuits_get_peering_stats",
      description: "Gets all stats from an express route circuit in a resource group.",
      method: "GET",
      path: `${CIRCUIT_BASE}/{circuitName}/peerings/{peeringName}/stats`,
      operationId: "ExpressRouteCircuits_GetPeeringStats",
      inputSchema: peeringScopeSchema,
      handler: (input) =>
        run(
          peeringScopeSchema,
          input,
          async (parsed): Promise<ExpressRouteCircuitStats> =>
            client.getPeeringStats(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.circuitName,
              parsed.peeringName
            )
        ),
    },
    {
      name: "express_route_circuits_get_stats",
      description: "Gets all the stats from an express route circuit in a resource group.",
      method: "GET",
      path: `${CIRCUIT_BASE}/{circuitName}/stats`,
      operationId: "ExpressRouteCircuits_GetStats",
      inputSchema: circuitScopeSchema,
      handler: (input) =>
        run(
          circuitScopeSchema,
          input,
          async (parsed): Promise<ExpressRouteCircuitStats> =>
            client.getStats(parsed.subscriptionId, parsed.resourceGroupName, parsed.circuitName)
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: ExpressRouteCircuitClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new ExpressRouteCircuitClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new ExpressRouteCircuitClient());
