import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type AuthorizationListResult,
  type ClientOptions,
  type ExpressRouteCircuit,
  type ExpressRouteCircuitAuthorization,
  type ExpressRouteCircuitConnection,
  type ExpressRouteCircuitListResult,
  type ExpressRouteCircuitPeering,
  type ExpressRouteCircuitPeeringListResult,
  type ExpressRouteCircuitStats,
  type ExpressRouteCircuitsArpTableListResult,
  type ExpressRouteCircuitsRoutesTableListResult,
  type ExpressRouteCircuitsRoutesTableSummaryListResult,
  type ExpressRouteServiceProviderListResult,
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

/** Semantic MCP server exposing every operation of the ExpressRoute Circuit API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-expressroutecircuit-2018-08-01-swagger";
const SERVER_VERSION = "0.0.1";

const CIRCUITS =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits";
const CIRCUIT = `${CIRCUITS}/{circuitName}`;
const AUTHORIZATIONS = `${CIRCUIT}/authorizations`;
const AUTHORIZATION = `${AUTHORIZATIONS}/{authorizationName}`;
const PEERINGS = `${CIRCUIT}/peerings`;
const PEERING = `${PEERINGS}/{peeringName}`;
const CONNECTION = `${PEERING}/connections/{connectionName}`;
const ARP_TABLE = `${PEERING}/arpTables/{devicePath}`;
const ROUTES_TABLE = `${PEERING}/routeTables/{devicePath}`;
const ROUTES_TABLE_SUMMARY = `${PEERING}/routeTablesSummary/{devicePath}`;
const PEERING_STATS = `${PEERING}/stats`;
const CIRCUIT_STATS = `${CIRCUIT}/stats`;
const SUBSCRIPTION_CIRCUITS =
  "/subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteCircuits";
const SERVICE_PROVIDERS =
  "/subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteServiceProviders";

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version query parameter, e.g. 2018-08-01");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("Subscription credentials which uniquely identify the Microsoft Azure subscription");

const resourceGroupNameSchema = z.string().min(1).describe("The name of the resource group");

const circuitNameSchema = z.string().min(1).describe("The name of the express route circuit");

const peeringNameSchema = z.string().min(1).describe("The name of the peering");

const devicePathSchema = z.string().min(1).describe("The path of the device");

const tagsSchema = z.record(z.string()).describe("Resource tags");

const subscriptionSchema = z
  .object({ subscriptionId: subscriptionIdSchema, apiVersion: apiVersionSchema })
  .strict();

const resourceGroupSchema = subscriptionSchema.extend({ resourceGroupName: resourceGroupNameSchema });

const circuitSchema = resourceGroupSchema.extend({ circuitName: circuitNameSchema });

const authorizationSchema = circuitSchema.extend({
  authorizationName: z.string().min(1).describe("The name of the authorization"),
});

const peeringSchema = circuitSchema.extend({ peeringName: peeringNameSchema });

const devicePathParamsSchema = peeringSchema.extend({ devicePath: devicePathSchema });

const connectionSchema = peeringSchema.extend({
  connectionName: z.string().min(1).describe("The name of the express route circuit connection"),
});

const circuitBodySchema = z
  .object({
    location: z.string().optional().describe("Resource location"),
    tags: tagsSchema.optional(),
    sku: z
      .object({
        family: z.enum(["UnlimitedData", "MeteredData"]).optional(),
        name: z.string().optional(),
        tier: z.enum(["Standard", "Premium", "Basic"]).optional(),
      })
      .optional()
      .describe("Contains SKU in an ExpressRouteCircuit"),
    properties: z
      .object({
        allowClassicOperations: z.boolean().optional(),
        allowGlobalReach: z.boolean().optional(),
        bandwidthInGbps: z.number().optional(),
        circuitProvisioningState: z.string().optional(),
        serviceKey: z.string().optional(),
        serviceProviderNotes: z.string().optional(),
        serviceProviderProperties: z
          .object({
            bandwidthInMbps: z.number().int().optional(),
            peeringLocation: z.string().optional(),
            serviceProviderName: z.string().optional(),
          })
          .optional(),
        serviceProviderProvisioningState: z
          .enum(["NotProvisioned", "Provisioning", "Provisioned", "Deprovisioning"])
          .optional(),
      })
      .optional()
      .describe("Properties of ExpressRouteCircuit"),
  })
  .describe("ExpressRouteCircuit resource payload");

const tagsBodySchema = z
  .object({ tags: tagsSchema.optional() })
  .describe("Tags object for patch operations");

const peeringConfigSchema = z.object({
  advertisedCommunities: z.array(z.string()).optional(),
  advertisedPublicPrefixes: z.array(z.string()).optional(),
  advertisedPublicPrefixesState: z
    .enum(["NotConfigured", "Configuring", "Configured", "ValidationNeeded"])
    .optional(),
  customerASN: z.number().int().optional(),
  legacyMode: z.number().int().optional(),
  routingRegistryName: z.string().optional(),
});

const authorizationBodySchema = z
  .object({
    name: z.string().optional(),
    properties: z
      .object({
        authorizationKey: z.string().optional(),
        authorizationUseStatus: z.enum(["Available", "InUse"]).optional(),
      })
      .optional(),
  })
  .describe("ExpressRouteCircuitAuthorization resource payload");

const peeringBodySchema = z
  .object({
    name: z.string().optional(),
    properties: z
      .object({
        azureASN: z.number().int().optional(),
        gatewayManagerEtag: z.string().optional(),
        lastModifiedBy: z.string().optional(),
        microsoftPeeringConfig: peeringConfigSchema.optional(),
        peerASN: z.number().int().min(1).max(4294967295).optional(),
        peeringType: z
          .enum(["AzurePublicPeering", "AzurePrivatePeering", "MicrosoftPeering"])
          .optional(),
        primaryAzurePort: z.string().optional(),
        primaryPeerAddressPrefix: z.string().optional(),
        secondaryAzurePort: z.string().optional(),
        secondaryPeerAddressPrefix: z.string().optional(),
        sharedKey: z.string().optional(),
        state: z.enum(["Disabled", "Enabled"]).optional(),
        vlanId: z.number().int().optional(),
      })
      .optional(),
  })
  .describe("ExpressRouteCircuitPeering resource payload");

const connectionBodySchema = z
  .object({
    name: z.string().optional(),
    properties: z
      .object({
        addressPrefix: z.string().optional(),
        authorizationKey: z.string().optional(),
        expressRouteCircuitPeering: z.object({ id: z.string().optional() }).optional(),
        peerExpressRouteCircuitPeering: z.object({ id: z.string().optional() }).optional(),
      })
      .optional(),
  })
  .describe("ExpressRouteCircuitConnection resource payload");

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
    return {
      content: [{ type: "text", text: `Invalid input: ${detail.join("; ")}` }],
      isError: true,
    };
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

interface ToolSpec<Schema extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  readonly execute: (input: z.infer<Schema>) => Promise<unknown>;
}

function mk<Schema extends z.ZodTypeAny>(spec: ToolSpec<Schema>): McpTool<Schema> {
  return {
    name: spec.name,
    description: spec.description,
    method: spec.method,
    path: spec.path,
    operationId: spec.operationId,
    inputSchema: spec.inputSchema,
    handler: (input: unknown) => run(spec.inputSchema, input, spec.execute),
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    mk({
      name: "express_route_circuits_list_all",
      description: `Gets all the express route circuits in a subscription from GET ${SUBSCRIPTION_CIRCUITS}.`,
      method: "GET",
      path: SUBSCRIPTION_CIRCUITS,
      operationId: "ExpressRouteCircuits_ListAll",
      inputSchema: subscriptionSchema,
      execute: async (input): Promise<ExpressRouteCircuitListResult> =>
        client.expressRouteCircuitsListAll(input),
    }),
    mk({
      name: "express_route_service_providers_list",
      description: `Gets all the available express route service providers from GET ${SERVICE_PROVIDERS}.`,
      method: "GET",
      path: SERVICE_PROVIDERS,
      operationId: "ExpressRouteServiceProviders_List",
      inputSchema: subscriptionSchema,
      execute: async (input): Promise<ExpressRouteServiceProviderListResult> =>
        client.expressRouteServiceProvidersList(input),
    }),
    mk({
      name: "express_route_circuits_list",
      description: `Gets all the express route circuits in a resource group from GET ${CIRCUITS}.`,
      method: "GET",
      path: CIRCUITS,
      operationId: "ExpressRouteCircuits_List",
      inputSchema: resourceGroupSchema,
      execute: async (input): Promise<ExpressRouteCircuitListResult> =>
        client.expressRouteCircuitsList(input),
    }),
    mk({
      name: "express_route_circuits_get",
      description: `Gets information about the specified express route circuit from GET ${CIRCUIT}.`,
      method: "GET",
      path: CIRCUIT,
      operationId: "ExpressRouteCircuits_Get",
      inputSchema: circuitSchema,
      execute: async (input): Promise<ExpressRouteCircuit> => client.expressRouteCircuitsGet(input),
    }),
    mk({
      name: "express_route_circuits_create_or_update",
      description: `Creates or updates an express route circuit from PUT ${CIRCUIT}.`,
      method: "PUT",
      path: CIRCUIT,
      operationId: "ExpressRouteCircuits_CreateOrUpdate",
      inputSchema: circuitSchema.extend({ body: circuitBodySchema }),
      execute: async (input): Promise<ExpressRouteCircuit> =>
        client.expressRouteCircuitsCreateOrUpdate(input, input.body),
    }),
    mk({
      name: "express_route_circuits_update_tags",
      description: `Updates an express route circuit tags from PATCH ${CIRCUIT}.`,
      method: "PATCH",
      path: CIRCUIT,
      operationId: "ExpressRouteCircuits_UpdateTags",
      inputSchema: circuitSchema.extend({ body: tagsBodySchema }),
      execute: async (input): Promise<ExpressRouteCircuit> =>
        client.expressRouteCircuitsUpdateTags(input, input.body),
    }),
    mk({
      name: "express_route_circuits_delete",
      description: `Deletes the specified express route circuit from DELETE ${CIRCUIT}.`,
      method: "DELETE",
      path: CIRCUIT,
      operationId: "ExpressRouteCircuits_Delete",
      inputSchema: circuitSchema,
      execute: async (input): Promise<void> => client.expressRouteCircuitsDelete(input),
    }),
    mk({
      name: "express_route_circuits_get_stats",
      description: `Gets all the stats from an express route circuit in a resource group from GET ${CIRCUIT_STATS}.`,
      method: "GET",
      path: CIRCUIT_STATS,
      operationId: "ExpressRouteCircuits_GetStats",
      inputSchema: circuitSchema,
      execute: async (input): Promise<ExpressRouteCircuitStats> =>
        client.expressRouteCircuitsGetStats(input),
    }),
    mk({
      name: "express_route_circuit_authorizations_list",
      description: `Gets all authorizations in an express route circuit from GET ${AUTHORIZATIONS}.`,
      method: "GET",
      path: AUTHORIZATIONS,
      operationId: "ExpressRouteCircuitAuthorizations_List",
      inputSchema: circuitSchema,
      execute: async (input): Promise<AuthorizationListResult> =>
        client.expressRouteCircuitAuthorizationsList(input),
    }),
    mk({
      name: "express_route_circuit_authorizations_get",
      description: `Gets the specified authorization from the specified express route circuit from GET ${AUTHORIZATION}.`,
      method: "GET",
      path: AUTHORIZATION,
      operationId: "ExpressRouteCircuitAuthorizations_Get",
      inputSchema: authorizationSchema,
      execute: async (input): Promise<ExpressRouteCircuitAuthorization> =>
        client.expressRouteCircuitAuthorizationsGet(input),
    }),
    mk({
      name: "express_route_circuit_authorizations_create_or_update",
      description: `Creates or updates an authorization in the specified express route circuit from PUT ${AUTHORIZATION}.`,
      method: "PUT",
      path: AUTHORIZATION,
      operationId: "ExpressRouteCircuitAuthorizations_CreateOrUpdate",
      inputSchema: authorizationSchema.extend({ body: authorizationBodySchema }),
      execute: async (input): Promise<ExpressRouteCircuitAuthorization> =>
        client.expressRouteCircuitAuthorizationsCreateOrUpdate(input, input.body),
    }),
    mk({
      name: "express_route_circuit_authorizations_delete",
      description: `Deletes the specified authorization from the specified express route circuit from DELETE ${AUTHORIZATION}.`,
      method: "DELETE",
      path: AUTHORIZATION,
      operationId: "ExpressRouteCircuitAuthorizations_Delete",
      inputSchema: authorizationSchema,
      execute: async (input): Promise<void> =>
        client.expressRouteCircuitAuthorizationsDelete(input),
    }),
    mk({
      name: "express_route_circuit_peerings_list",
      description: `Gets all peerings in a specified express route circuit from GET ${PEERINGS}.`,
      method: "GET",
      path: PEERINGS,
      operationId: "ExpressRouteCircuitPeerings_List",
      inputSchema: circuitSchema,
      execute: async (input): Promise<ExpressRouteCircuitPeeringListResult> =>
        client.expressRouteCircuitPeeringsList(input),
    }),
    mk({
      name: "express_route_circuit_peerings_get",
      description: `Gets the specified peering for the express route circuit from GET ${PEERING}.`,
      method: "GET",
      path: PEERING,
      operationId: "ExpressRouteCircuitPeerings_Get",
      inputSchema: peeringSchema,
      execute: async (input): Promise<ExpressRouteCircuitPeering> =>
        client.expressRouteCircuitPeeringsGet(input),
    }),
    mk({
      name: "express_route_circuit_peerings_create_or_update",
      description: `Creates or updates a peering in the specified express route circuits from PUT ${PEERING}.`,
      method: "PUT",
      path: PEERING,
      operationId: "ExpressRouteCircuitPeerings_CreateOrUpdate",
      inputSchema: peeringSchema.extend({ body: peeringBodySchema }),
      execute: async (input): Promise<ExpressRouteCircuitPeering> =>
        client.expressRouteCircuitPeeringsCreateOrUpdate(input, input.body),
    }),
    mk({
      name: "express_route_circuit_peerings_delete",
      description: `Deletes the specified peering from the specified express route circuit from DELETE ${PEERING}.`,
      method: "DELETE",
      path: PEERING,
      operationId: "ExpressRouteCircuitPeerings_Delete",
      inputSchema: peeringSchema,
      execute: async (input): Promise<void> => client.expressRouteCircuitPeeringsDelete(input),
    }),
    mk({
      name: "express_route_circuits_get_peering_stats",
      description: `Gets all stats from an express route circuit peering in a resource group from GET ${PEERING_STATS}.`,
      method: "GET",
      path: PEERING_STATS,
      operationId: "ExpressRouteCircuits_GetPeeringStats",
      inputSchema: peeringSchema,
      execute: async (input): Promise<ExpressRouteCircuitStats> =>
        client.expressRouteCircuitsGetPeeringStats(input),
    }),
    mk({
      name: "express_route_circuits_list_arp_table",
      description: `Gets the currently advertised ARP table associated with the express route circuit from POST ${ARP_TABLE}.`,
      method: "POST",
      path: ARP_TABLE,
      operationId: "ExpressRouteCircuits_ListArpTable",
      inputSchema: devicePathParamsSchema,
      execute: async (input): Promise<ExpressRouteCircuitsArpTableListResult> =>
        client.expressRouteCircuitsListArpTable(input),
    }),
    mk({
      name: "express_route_circuits_list_routes_table",
      description: `Gets the currently advertised routes table associated with the express route circuit from POST ${ROUTES_TABLE}.`,
      method: "POST",
      path: ROUTES_TABLE,
      operationId: "ExpressRouteCircuits_ListRoutesTable",
      inputSchema: devicePathParamsSchema,
      execute: async (input): Promise<ExpressRouteCircuitsRoutesTableListResult> =>
        client.expressRouteCircuitsListRoutesTable(input),
    }),
    mk({
      name: "express_route_circuits_list_routes_table_summary",
      description: `Gets the currently advertised routes table summary associated with the express route circuit from POST ${ROUTES_TABLE_SUMMARY}.`,
      method: "POST",
      path: ROUTES_TABLE_SUMMARY,
      operationId: "ExpressRouteCircuits_ListRoutesTableSummary",
      inputSchema: devicePathParamsSchema,
      execute: async (input): Promise<ExpressRouteCircuitsRoutesTableSummaryListResult> =>
        client.expressRouteCircuitsListRoutesTableSummary(input),
    }),
    mk({
      name: "express_route_circuit_connections_get",
      description: `Gets the specified Express Route Circuit Connection from GET ${CONNECTION}.`,
      method: "GET",
      path: CONNECTION,
      operationId: "ExpressRouteCircuitConnections_Get",
      inputSchema: connectionSchema,
      execute: async (input): Promise<ExpressRouteCircuitConnection> =>
        client.expressRouteCircuitConnectionsGet(input),
    }),
    mk({
      name: "express_route_circuit_connections_create_or_update",
      description: `Creates or updates a Express Route Circuit Connection from PUT ${CONNECTION}.`,
      method: "PUT",
      path: CONNECTION,
      operationId: "ExpressRouteCircuitConnections_CreateOrUpdate",
      inputSchema: connectionSchema.extend({ body: connectionBodySchema }),
      execute: async (input): Promise<ExpressRouteCircuitConnection> =>
        client.expressRouteCircuitConnectionsCreateOrUpdate(input, input.body),
    }),
    mk({
      name: "express_route_circuit_connections_delete",
      description: `Deletes the specified Express Route Circuit Connection from DELETE ${CONNECTION}.`,
      method: "DELETE",
      path: CONNECTION,
      operationId: "ExpressRouteCircuitConnections_Delete",
      inputSchema: connectionSchema,
      execute: async (input): Promise<void> => client.expressRouteCircuitConnectionsDelete(input),
    }),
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
