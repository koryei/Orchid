import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type AuthorizationListResult,
  type ClientOptions,
  type ExpressRouteCircuit,
  type ExpressRouteCircuitAuthorization,
  type ExpressRouteCircuitListResult,
  type ExpressRouteCircuitPeering,
  type ExpressRouteCircuitPeeringListResult,
  type ExpressRouteCircuitStats,
  type ExpressRouteCircuitsArpTableListResult,
  type ExpressRouteCircuitsRoutesTableListResult,
  type ExpressRouteCircuitsRoutesTableSummaryListResult,
  type ExpressRouteServiceProviderListResult,
  type LroResult,
  type RequestOptions,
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

/** Semantic MCP server exposing every operation of the Azure express route circuit API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-expressroutecircuit-2017-08-01-swagger";
const SERVER_VERSION = "2017-08-01";

const subscriptionIdField = z
  .string()
  .min(1)
  .optional()
  .describe(
    "The Azure subscription id; defaults to the subscription configured on the client instance."
  );

const subscriptionScopeSchema = z.object({ subscriptionId: subscriptionIdField }).strict();

const resourceGroupScopeSchema = subscriptionScopeSchema
  .extend({ resourceGroupName: z.string().min(1).describe("The name of the resource group.") })
  .strict();

const circuitScopeSchema = resourceGroupScopeSchema
  .extend({ circuitName: z.string().min(1).describe("The name of the express route circuit.") })
  .strict();

const authorizationScopeSchema = circuitScopeSchema
  .extend({ authorizationName: z.string().min(1).describe("The name of the authorization.") })
  .strict();

const peeringScopeSchema = circuitScopeSchema
  .extend({ peeringName: z.string().min(1).describe("The name of the peering.") })
  .strict();

const deviceScopeSchema = peeringScopeSchema
  .extend({ devicePath: z.string().min(1).describe("The path of the device.") })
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

const statsSchema = z
  .object({
    primarybytesIn: z.number().int().optional(),
    primarybytesOut: z.number().int().optional(),
    secondarybytesIn: z.number().int().optional(),
    secondarybytesOut: z.number().int().optional(),
  })
  .strict();

const authorizationBodySchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    etag: z.string().optional(),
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

const peeringBodySchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    etag: z.string().optional(),
    properties: z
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
        provisioningState: z.string().optional(),
        secondaryAzurePort: z.string().optional(),
        secondaryPeerAddressPrefix: z.string().optional(),
        sharedKey: z.string().optional(),
        state: z.enum(["Disabled", "Enabled"]).optional(),
        stats: statsSchema.optional(),
        vlanId: z.number().int().optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const circuitBodySchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    location: z.string().optional(),
    tags: z.record(z.string()).optional(),
    etag: z.string().optional(),
    sku: z
      .object({
        name: z.string().optional(),
        tier: z.enum(["Standard", "Premium"]).optional(),
        family: z.enum(["UnlimitedData", "MeteredData"]).optional(),
      })
      .strict()
      .optional(),
    properties: z
      .object({
        allowClassicOperations: z.boolean().optional(),
        authorizations: z.array(authorizationBodySchema).optional(),
        circuitProvisioningState: z.string().optional(),
        gatewayManagerEtag: z.string().optional(),
        peerings: z.array(peeringBodySchema).optional(),
        provisioningState: z.string().optional(),
        serviceKey: z.string().optional(),
        serviceProviderNotes: z.string().optional(),
        serviceProviderProperties: z
          .object({
            bandwidthInMbps: z.number().int().optional(),
            peeringLocation: z.string().optional(),
            serviceProviderName: z.string().optional(),
          })
          .strict()
          .optional(),
        serviceProviderProvisioningState: z
          .enum(["NotProvisioned", "Provisioning", "Provisioned", "Deprovisioning"])
          .optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const circuitPutSchema = circuitScopeSchema.extend({ body: circuitBodySchema }).strict();
const authorizationPutSchema = authorizationScopeSchema
  .extend({ body: authorizationBodySchema })
  .strict();
const peeringPutSchema = peeringScopeSchema.extend({ body: peeringBodySchema }).strict();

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
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(parsed.error);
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
      name: "express_route_circuits_list_all",
      description:
        "Gets all the express route circuits in a subscription. OpenAPI operation ExpressRouteCircuits_ListAll.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteCircuits",
      operationId: "ExpressRouteCircuits_ListAll",
      inputSchema: subscriptionScopeSchema,
      handler: (input) =>
        run(subscriptionScopeSchema, input, (parsed): Promise<ExpressRouteCircuitListResult> =>
          client.expressRouteCircuitsListAll(parsed)
        ),
    },
    {
      name: "express_route_service_providers_list",
      description:
        "Gets all the available express route service providers. OpenAPI operation ExpressRouteServiceProviders_List.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteServiceProviders",
      operationId: "ExpressRouteServiceProviders_List",
      inputSchema: subscriptionScopeSchema,
      handler: (input) =>
        run(subscriptionScopeSchema, input, (parsed): Promise<ExpressRouteServiceProviderListResult> =>
          client.expressRouteServiceProvidersList(parsed)
        ),
    },
    {
      name: "express_route_circuits_list",
      description:
        "Gets all the express route circuits in a resource group. OpenAPI operation ExpressRouteCircuits_List.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits",
      operationId: "ExpressRouteCircuits_List",
      inputSchema: resourceGroupScopeSchema,
      handler: (input) =>
        run(resourceGroupScopeSchema, input, (parsed): Promise<ExpressRouteCircuitListResult> =>
          client.expressRouteCircuitsList(parsed)
        ),
    },
    {
      name: "express_route_circuits_get",
      description:
        "Gets information about the specified express route circuit. OpenAPI operation ExpressRouteCircuits_Get.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}",
      operationId: "ExpressRouteCircuits_Get",
      inputSchema: circuitScopeSchema,
      handler: (input) =>
        run(circuitScopeSchema, input, (parsed): Promise<ExpressRouteCircuit> =>
          client.expressRouteCircuitsGet(parsed)
        ),
    },
    {
      name: "express_route_circuits_create_or_update",
      description:
        "Creates or updates an express route circuit. OpenAPI operation ExpressRouteCircuits_CreateOrUpdate.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}",
      operationId: "ExpressRouteCircuits_CreateOrUpdate",
      inputSchema: circuitPutSchema,
      handler: (input) =>
        run(circuitPutSchema, input, (parsed): Promise<LroResult<ExpressRouteCircuit>> =>
          client.expressRouteCircuitsCreateOrUpdate(parsed)
        ),
    },
    {
      name: "express_route_circuits_delete",
      description: "Deletes the specified express route circuit. OpenAPI operation ExpressRouteCircuits_Delete.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}",
      operationId: "ExpressRouteCircuits_Delete",
      inputSchema: circuitScopeSchema,
      handler: (input) =>
        run(circuitScopeSchema, input, (parsed): Promise<LroResult<ExpressRouteCircuit>> =>
          client.expressRouteCircuitsDelete(parsed)
        ),
    },
    {
      name: "express_route_circuit_authorizations_list",
      description:
        "Gets all authorizations in an express route circuit. OpenAPI operation ExpressRouteCircuitAuthorizations_List.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/authorizations",
      operationId: "ExpressRouteCircuitAuthorizations_List",
      inputSchema: circuitScopeSchema,
      handler: (input) =>
        run(circuitScopeSchema, input, (parsed): Promise<AuthorizationListResult> =>
          client.expressRouteCircuitAuthorizationsList(parsed)
        ),
    },
    {
      name: "express_route_circuit_authorizations_get",
      description:
        "Gets the specified authorization from the specified express route circuit. OpenAPI operation ExpressRouteCircuitAuthorizations_Get.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/authorizations/{authorizationName}",
      operationId: "ExpressRouteCircuitAuthorizations_Get",
      inputSchema: authorizationScopeSchema,
      handler: (input) =>
        run(authorizationScopeSchema, input, (parsed): Promise<ExpressRouteCircuitAuthorization> =>
          client.expressRouteCircuitAuthorizationsGet(parsed)
        ),
    },
    {
      name: "express_route_circuit_authorizations_create_or_update",
      description:
        "Creates or updates an authorization in the specified express route circuit. OpenAPI operation ExpressRouteCircuitAuthorizations_CreateOrUpdate.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/authorizations/{authorizationName}",
      operationId: "ExpressRouteCircuitAuthorizations_CreateOrUpdate",
      inputSchema: authorizationPutSchema,
      handler: (input) =>
        run(authorizationPutSchema, input, (parsed): Promise<LroResult<ExpressRouteCircuitAuthorization>> =>
          client.expressRouteCircuitAuthorizationsCreateOrUpdate(parsed)
        ),
    },
    {
      name: "express_route_circuit_authorizations_delete",
      description:
        "Deletes the specified authorization from the specified express route circuit. OpenAPI operation ExpressRouteCircuitAuthorizations_Delete.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/authorizations/{authorizationName}",
      operationId: "ExpressRouteCircuitAuthorizations_Delete",
      inputSchema: authorizationScopeSchema,
      handler: (input) =>
        run(authorizationScopeSchema, input, (parsed): Promise<LroResult<ExpressRouteCircuitAuthorization>> =>
          client.expressRouteCircuitAuthorizationsDelete(parsed)
        ),
    },
    {
      name: "express_route_circuit_peerings_list",
      description:
        "Gets all peerings in a specified express route circuit. OpenAPI operation ExpressRouteCircuitPeerings_List.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/peerings",
      operationId: "ExpressRouteCircuitPeerings_List",
      inputSchema: circuitScopeSchema,
      handler: (input) =>
        run(circuitScopeSchema, input, (parsed): Promise<ExpressRouteCircuitPeeringListResult> =>
          client.expressRouteCircuitPeeringsList(parsed)
        ),
    },
    {
      name: "express_route_circuit_peerings_get",
      description:
        "Gets the specified peering from the specified express route circuit. OpenAPI operation ExpressRouteCircuitPeerings_Get.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/peerings/{peeringName}",
      operationId: "ExpressRouteCircuitPeerings_Get",
      inputSchema: peeringScopeSchema,
      handler: (input) =>
        run(peeringScopeSchema, input, (parsed): Promise<ExpressRouteCircuitPeering> =>
          client.expressRouteCircuitPeeringsGet(parsed)
        ),
    },
    {
      name: "express_route_circuit_peerings_create_or_update",
      description:
        "Creates or updates a peering in the specified express route circuit. OpenAPI operation ExpressRouteCircuitPeerings_CreateOrUpdate.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/peerings/{peeringName}",
      operationId: "ExpressRouteCircuitPeerings_CreateOrUpdate",
      inputSchema: peeringPutSchema,
      handler: (input) =>
        run(peeringPutSchema, input, (parsed): Promise<LroResult<ExpressRouteCircuitPeering>> =>
          client.expressRouteCircuitPeeringsCreateOrUpdate(parsed)
        ),
    },
    {
      name: "express_route_circuit_peerings_delete",
      description:
        "Deletes the specified peering from the specified express route circuit. OpenAPI operation ExpressRouteCircuitPeerings_Delete.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/peerings/{peeringName}",
      operationId: "ExpressRouteCircuitPeerings_Delete",
      inputSchema: peeringScopeSchema,
      handler: (input) =>
        run(peeringScopeSchema, input, (parsed): Promise<LroResult<ExpressRouteCircuitPeering>> =>
          client.expressRouteCircuitPeeringsDelete(parsed)
        ),
    },
    {
      name: "express_route_circuits_list_arp_table",
      description:
        "Gets the currently advertised ARP table associated with the express route circuit. OpenAPI operation ExpressRouteCircuits_ListArpTable.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/peerings/{peeringName}/arpTables/{devicePath}",
      operationId: "ExpressRouteCircuits_ListArpTable",
      inputSchema: deviceScopeSchema,
      handler: (input) =>
        run(deviceScopeSchema, input, (parsed): Promise<LroResult<ExpressRouteCircuitsArpTableListResult>> =>
          client.expressRouteCircuitsListArpTable(parsed)
        ),
    },
    {
      name: "express_route_circuits_list_routes_table",
      description:
        "Gets the currently advertised routes table associated with the express route circuit. OpenAPI operation ExpressRouteCircuits_ListRoutesTable.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/peerings/{peeringName}/routeTables/{devicePath}",
      operationId: "ExpressRouteCircuits_ListRoutesTable",
      inputSchema: deviceScopeSchema,
      handler: (input) =>
        run(deviceScopeSchema, input, (parsed): Promise<LroResult<ExpressRouteCircuitsRoutesTableListResult>> =>
          client.expressRouteCircuitsListRoutesTable(parsed)
        ),
    },
    {
      name: "express_route_circuits_list_routes_table_summary",
      description:
        "Gets the currently advertised routes table summary associated with the express route circuit. OpenAPI operation ExpressRouteCircuits_ListRoutesTableSummary.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/peerings/{peeringName}/routeTablesSummary/{devicePath}",
      operationId: "ExpressRouteCircuits_ListRoutesTableSummary",
      inputSchema: deviceScopeSchema,
      handler: (input) =>
        run(
          deviceScopeSchema,
          input,
          (parsed): Promise<LroResult<ExpressRouteCircuitsRoutesTableSummaryListResult>> =>
            client.expressRouteCircuitsListRoutesTableSummary(parsed)
        ),
    },
    {
      name: "express_route_circuits_get_peering_stats",
      description:
        "Gets all stats from an express route circuit peering in a resource group. OpenAPI operation ExpressRouteCircuits_GetPeeringStats.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/peerings/{peeringName}/stats",
      operationId: "ExpressRouteCircuits_GetPeeringStats",
      inputSchema: peeringScopeSchema,
      handler: (input) =>
        run(peeringScopeSchema, input, (parsed): Promise<ExpressRouteCircuitStats> =>
          client.expressRouteCircuitsGetPeeringStats(parsed)
        ),
    },
    {
      name: "express_route_circuits_get_stats",
      description:
        "Gets all the stats from an express route circuit in a resource group. OpenAPI operation ExpressRouteCircuits_GetStats.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/stats",
      operationId: "ExpressRouteCircuits_GetStats",
      inputSchema: circuitScopeSchema,
      handler: (input) =>
        run(circuitScopeSchema, input, (parsed): Promise<ExpressRouteCircuitStats> =>
          client.expressRouteCircuitsGetStats(parsed)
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

export type { ClientOptions, RequestOptions };
