import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type BgpPeerStatusListResult,
  type ClientOptions,
  type ConnectionResetSharedKey,
  type ConnectionSharedKey,
  type GatewayRouteListResult,
  type LocalNetworkGateway,
  type LocalNetworkGatewayListResult,
  type VirtualNetworkGateway,
  type VirtualNetworkGatewayConnection,
  type VirtualNetworkGatewayConnectionListResult,
  type VirtualNetworkGatewayListResult,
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

/** Semantic MCP server exposing every operation of the Azure Network Virtual Network Gateway API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-virtualnetworkgateway-2016-12-01-swagger";
const SERVER_VERSION = "0.0.1";

const CONNECTIONS =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/connections";
const CONNECTION = `${CONNECTIONS}/{virtualNetworkGatewayConnectionName}`;
const LOCAL_GATEWAYS =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/localNetworkGateways";
const LOCAL_GATEWAY = `${LOCAL_GATEWAYS}/{localNetworkGatewayName}`;
const GATEWAYS =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways";
const GATEWAY = `${GATEWAYS}/{virtualNetworkGatewayName}`;

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("The subscription credentials which uniquely identify the Microsoft Azure subscription");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version override (defaults to 2016-12-01)");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w.()]+$/)
  .describe("The name of the resource group");

const connectionNameSchema = z
  .string()
  .min(1)
  .max(80)
  .regex(/^[-\w.()]+$/)
  .describe("The name of the virtual network gateway connection");

const localGatewayNameSchema = z
  .string()
  .min(1)
  .max(80)
  .regex(/^[-\w.()]+$/)
  .describe("The name of the local network gateway");

const gatewayNameSchema = z
  .string()
  .min(1)
  .max(80)
  .regex(/^[-\w.()]+$/)
  .describe("The name of the virtual network gateway");

const peerSchema = z.string().min(1).describe("The IP address of the peer");

const gatewayVipSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Virtual network gateway vip address supplied to the begin reset of the active-active feature enabled gateway");

const subResourceSchema = z.object({ id: z.string().optional().describe("Resource ID") }).strict();

const addressSpaceSchema = z
  .object({ addressPrefixes: z.array(z.string()).optional().describe("CIDR address blocks") })
  .strict();

const bgpSettingsSchema = z
  .object({
    asn: z.number().int().optional(),
    bgpPeeringAddress: z.string().optional(),
    peerWeight: z.number().int().optional(),
  })
  .strict();

const skuSchema = z
  .object({
    capacity: z.number().int().min(0).optional(),
    name: z.enum(["Basic", "HighPerformance", "Standard", "UltraPerformance"]).optional(),
    tier: z.enum(["Basic", "HighPerformance", "Standard", "UltraPerformance"]).optional(),
  })
  .strict();

const ipConfigurationSchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    properties: z
      .object({
        privateIPAllocationMethod: z.enum(["Static", "Dynamic"]).optional(),
        publicIPAddress: subResourceSchema.optional(),
        subnet: subResourceSchema.optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const vpnClientRevokedCertificateSchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    properties: z.object({ thumbprint: z.string().optional() }).strict().optional(),
  })
  .strict();

const vpnClientRootCertificateSchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    properties: z.object({ publicCertData: z.string().min(1) }).strict(),
  })
  .strict();

const vpnClientConfigurationSchema = z
  .object({
    vpnClientAddressPool: addressSpaceSchema.optional(),
    vpnClientRevokedCertificates: z.array(vpnClientRevokedCertificateSchema).optional(),
    vpnClientRootCertificates: z.array(vpnClientRootCertificateSchema).optional(),
  })
  .strict();

const virtualNetworkGatewayPropertiesSchema = z
  .object({
    activeActive: z.boolean().optional(),
    bgpSettings: bgpSettingsSchema.optional(),
    enableBgp: z.boolean().optional(),
    gatewayDefaultSite: subResourceSchema.optional(),
    gatewayType: z.enum(["Vpn", "ExpressRoute"]).optional(),
    ipConfigurations: z.array(ipConfigurationSchema).optional(),
    resourceGuid: z.string().optional(),
    sku: skuSchema.optional(),
    vpnClientConfiguration: vpnClientConfigurationSchema.optional(),
    vpnType: z.enum(["PolicyBased", "RouteBased"]).optional(),
  })
  .strict();

const virtualNetworkGatewaySchema = z
  .object({
    id: z.string().optional(),
    location: z.string().min(1).describe("Resource location"),
    tags: z.record(z.string()).optional().describe("Resource tags"),
    properties: virtualNetworkGatewayPropertiesSchema,
  })
  .strict();

const localNetworkGatewaySchema = z
  .object({
    id: z.string().optional(),
    location: z.string().min(1).describe("Resource location"),
    tags: z.record(z.string()).optional().describe("Resource tags"),
    properties: z
      .object({
        bgpSettings: bgpSettingsSchema.optional(),
        gatewayIpAddress: z.string().optional(),
        localNetworkAddressSpace: addressSpaceSchema.optional(),
        resourceGuid: z.string().optional(),
      })
      .strict(),
  })
  .strict();

const connectionPropertiesSchema = z
  .object({
    authorizationKey: z.string().optional(),
    connectionType: z.enum(["IPsec", "Vnet2Vnet", "ExpressRoute", "VPNClient"]),
    enableBgp: z.boolean().optional(),
    localNetworkGateway2: localNetworkGatewaySchema.optional(),
    peer: subResourceSchema.optional(),
    resourceGuid: z.string().optional(),
    routingWeight: z.number().int().optional(),
    sharedKey: z.string().optional(),
    virtualNetworkGateway1: virtualNetworkGatewaySchema,
    virtualNetworkGateway2: virtualNetworkGatewaySchema.optional(),
  })
  .strict();

const connectionSchema = z
  .object({
    id: z.string().optional(),
    location: z.string().min(1).describe("Resource location"),
    tags: z.record(z.string()).optional().describe("Resource tags"),
    properties: connectionPropertiesSchema,
  })
  .strict();

const connectionSharedKeySchema = z
  .object({ value: z.string().min(1).describe("The virtual network connection shared key value") })
  .strict();

const connectionResetSharedKeySchema = z
  .object({ keyLength: z.number().int().min(1).max(128).describe("Reset shared key length, between 1 and 128") })
  .strict();

const vpnClientParametersSchema = z
  .object({ ProcessorArchitecture: z.enum(["Amd64", "X86"]) })
  .strict();

const resourceGroupOnlySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const connectionOnlySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    virtualNetworkGatewayConnectionName: connectionNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const connectionCreateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    virtualNetworkGatewayConnectionName: connectionNameSchema,
    parameters: connectionSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const connectionSharedKeySetSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    virtualNetworkGatewayConnectionName: connectionNameSchema,
    parameters: connectionSharedKeySchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const connectionSharedKeyResetSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    virtualNetworkGatewayConnectionName: connectionNameSchema,
    parameters: connectionResetSharedKeySchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const localGatewayOnlySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    localNetworkGatewayName: localGatewayNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const localGatewayCreateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    localNetworkGatewayName: localGatewayNameSchema,
    parameters: localNetworkGatewaySchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const gatewayOnlySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    virtualNetworkGatewayName: gatewayNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const gatewayCreateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    virtualNetworkGatewayName: gatewayNameSchema,
    parameters: virtualNetworkGatewaySchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const generateVpnClientPackageSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    virtualNetworkGatewayName: gatewayNameSchema,
    parameters: vpnClientParametersSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const advertisedRoutesSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    virtualNetworkGatewayName: gatewayNameSchema,
    peer: peerSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const bgpPeerStatusSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    virtualNetworkGatewayName: gatewayNameSchema,
    peer: peerSchema.optional(),
    apiVersion: apiVersionSchema,
  })
  .strict();

const gatewayResetSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    virtualNetworkGatewayName: gatewayNameSchema,
    gatewayVip: gatewayVipSchema,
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
      name: "connections_list",
      description: "Retrieves all the virtual network gateway connections created in a resource group.",
      method: "GET",
      path: CONNECTIONS,
      operationId: "VirtualNetworkGatewayConnections_List",
      inputSchema: resourceGroupOnlySchema,
      handler: (input) =>
        run(
          resourceGroupOnlySchema,
          input,
          async (parsed): Promise<VirtualNetworkGatewayConnectionListResult> =>
            client.listConnections(parsed.resourceGroupName, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "connections_delete",
      description: "Deletes the specified virtual network gateway connection (long running operation).",
      method: "DELETE",
      path: CONNECTION,
      operationId: "VirtualNetworkGatewayConnections_Delete",
      inputSchema: connectionOnlySchema,
      handler: (input) =>
        run(connectionOnlySchema, input, async (parsed): Promise<null> => {
          await client.deleteConnection(
            {
              resourceGroupName: parsed.resourceGroupName,
              virtualNetworkGatewayConnectionName: parsed.virtualNetworkGatewayConnectionName,
            },
            { apiVersion: parsed.apiVersion }
          );
          return null;
        }),
    },
    {
      name: "connections_get",
      description: "Gets the specified virtual network gateway connection by resource group.",
      method: "GET",
      path: CONNECTION,
      operationId: "VirtualNetworkGatewayConnections_Get",
      inputSchema: connectionOnlySchema,
      handler: (input) =>
        run(
          connectionOnlySchema,
          input,
          async (parsed): Promise<VirtualNetworkGatewayConnection> =>
            client.getConnection(
              {
                resourceGroupName: parsed.resourceGroupName,
                virtualNetworkGatewayConnectionName: parsed.virtualNetworkGatewayConnectionName,
              },
              { apiVersion: parsed.apiVersion }
            )
        ),
    },
    {
      name: "connections_create_or_update",
      description: "Creates or updates a virtual network gateway connection in the specified resource group.",
      method: "PUT",
      path: CONNECTION,
      operationId: "VirtualNetworkGatewayConnections_CreateOrUpdate",
      inputSchema: connectionCreateSchema,
      handler: (input) =>
        run(
          connectionCreateSchema,
          input,
          async (parsed): Promise<VirtualNetworkGatewayConnection> =>
            client.createOrUpdateConnection(
              {
                resourceGroupName: parsed.resourceGroupName,
                virtualNetworkGatewayConnectionName: parsed.virtualNetworkGatewayConnectionName,
              },
              parsed.parameters,
              { apiVersion: parsed.apiVersion }
            )
        ),
    },
    {
      name: "connections_get_shared_key",
      description: "Retrieves the shared key of the specified virtual network gateway connection.",
      method: "GET",
      path: `${CONNECTION}/sharedkey`,
      operationId: "VirtualNetworkGatewayConnections_GetSharedKey",
      inputSchema: connectionOnlySchema,
      handler: (input) =>
        run(
          connectionOnlySchema,
          input,
          async (parsed): Promise<ConnectionSharedKey> =>
            client.getSharedKey(
              {
                resourceGroupName: parsed.resourceGroupName,
                virtualNetworkGatewayConnectionName: parsed.virtualNetworkGatewayConnectionName,
              },
              { apiVersion: parsed.apiVersion }
            )
        ),
    },
    {
      name: "connections_set_shared_key",
      description: "Sets the shared key of the specified virtual network gateway connection.",
      method: "PUT",
      path: `${CONNECTION}/sharedkey`,
      operationId: "VirtualNetworkGatewayConnections_SetSharedKey",
      inputSchema: connectionSharedKeySetSchema,
      handler: (input) =>
        run(
          connectionSharedKeySetSchema,
          input,
          async (parsed): Promise<ConnectionSharedKey> =>
            client.setSharedKey(
              {
                resourceGroupName: parsed.resourceGroupName,
                virtualNetworkGatewayConnectionName: parsed.virtualNetworkGatewayConnectionName,
              },
              parsed.parameters,
              { apiVersion: parsed.apiVersion }
            )
        ),
    },
    {
      name: "connections_reset_shared_key",
      description: "Resets the shared key of the specified virtual network gateway connection.",
      method: "POST",
      path: `${CONNECTION}/sharedkey/reset`,
      operationId: "VirtualNetworkGatewayConnections_ResetSharedKey",
      inputSchema: connectionSharedKeyResetSchema,
      handler: (input) =>
        run(
          connectionSharedKeyResetSchema,
          input,
          async (parsed): Promise<ConnectionResetSharedKey> =>
            client.resetSharedKey(
              {
                resourceGroupName: parsed.resourceGroupName,
                virtualNetworkGatewayConnectionName: parsed.virtualNetworkGatewayConnectionName,
              },
              parsed.parameters,
              { apiVersion: parsed.apiVersion }
            )
        ),
    },
    {
      name: "local_network_gateways_list",
      description: "Gets all the local network gateways in a resource group.",
      method: "GET",
      path: LOCAL_GATEWAYS,
      operationId: "LocalNetworkGateways_List",
      inputSchema: resourceGroupOnlySchema,
      handler: (input) =>
        run(
          resourceGroupOnlySchema,
          input,
          async (parsed): Promise<LocalNetworkGatewayListResult> =>
            client.listLocalNetworkGateways(parsed.resourceGroupName, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "local_network_gateways_delete",
      description: "Deletes the specified local network gateway (long running operation).",
      method: "DELETE",
      path: LOCAL_GATEWAY,
      operationId: "LocalNetworkGateways_Delete",
      inputSchema: localGatewayOnlySchema,
      handler: (input) =>
        run(localGatewayOnlySchema, input, async (parsed): Promise<null> => {
          await client.deleteLocalNetworkGateway(
            {
              resourceGroupName: parsed.resourceGroupName,
              localNetworkGatewayName: parsed.localNetworkGatewayName,
            },
            { apiVersion: parsed.apiVersion }
          );
          return null;
        }),
    },
    {
      name: "local_network_gateways_get",
      description: "Gets the specified local network gateway in a resource group.",
      method: "GET",
      path: LOCAL_GATEWAY,
      operationId: "LocalNetworkGateways_Get",
      inputSchema: localGatewayOnlySchema,
      handler: (input) =>
        run(
          localGatewayOnlySchema,
          input,
          async (parsed): Promise<LocalNetworkGateway> =>
            client.getLocalNetworkGateway(
              {
                resourceGroupName: parsed.resourceGroupName,
                localNetworkGatewayName: parsed.localNetworkGatewayName,
              },
              { apiVersion: parsed.apiVersion }
            )
        ),
    },
    {
      name: "local_network_gateways_create_or_update",
      description: "Creates or updates a local network gateway in the specified resource group.",
      method: "PUT",
      path: LOCAL_GATEWAY,
      operationId: "LocalNetworkGateways_CreateOrUpdate",
      inputSchema: localGatewayCreateSchema,
      handler: (input) =>
        run(
          localGatewayCreateSchema,
          input,
          async (parsed): Promise<LocalNetworkGateway> =>
            client.createOrUpdateLocalNetworkGateway(
              {
                resourceGroupName: parsed.resourceGroupName,
                localNetworkGatewayName: parsed.localNetworkGatewayName,
              },
              parsed.parameters,
              { apiVersion: parsed.apiVersion }
            )
        ),
    },
    {
      name: "virtual_network_gateways_list",
      description: "Gets all virtual network gateways by resource group.",
      method: "GET",
      path: GATEWAYS,
      operationId: "VirtualNetworkGateways_List",
      inputSchema: resourceGroupOnlySchema,
      handler: (input) =>
        run(
          resourceGroupOnlySchema,
          input,
          async (parsed): Promise<VirtualNetworkGatewayListResult> =>
            client.listVirtualNetworkGateways(parsed.resourceGroupName, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "virtual_network_gateways_delete",
      description: "Deletes the specified virtual network gateway (long running operation).",
      method: "DELETE",
      path: GATEWAY,
      operationId: "VirtualNetworkGateways_Delete",
      inputSchema: gatewayOnlySchema,
      handler: (input) =>
        run(gatewayOnlySchema, input, async (parsed): Promise<null> => {
          await client.deleteVirtualNetworkGateway(
            {
              resourceGroupName: parsed.resourceGroupName,
              virtualNetworkGatewayName: parsed.virtualNetworkGatewayName,
            },
            { apiVersion: parsed.apiVersion }
          );
          return null;
        }),
    },
    {
      name: "virtual_network_gateways_get",
      description: "Gets the specified virtual network gateway by resource group.",
      method: "GET",
      path: GATEWAY,
      operationId: "VirtualNetworkGateways_Get",
      inputSchema: gatewayOnlySchema,
      handler: (input) =>
        run(
          gatewayOnlySchema,
          input,
          async (parsed): Promise<VirtualNetworkGateway> =>
            client.getVirtualNetworkGateway(
              {
                resourceGroupName: parsed.resourceGroupName,
                virtualNetworkGatewayName: parsed.virtualNetworkGatewayName,
              },
              { apiVersion: parsed.apiVersion }
            )
        ),
    },
    {
      name: "virtual_network_gateways_create_or_update",
      description: "Creates or updates a virtual network gateway in the specified resource group.",
      method: "PUT",
      path: GATEWAY,
      operationId: "VirtualNetworkGateways_CreateOrUpdate",
      inputSchema: gatewayCreateSchema,
      handler: (input) =>
        run(
          gatewayCreateSchema,
          input,
          async (parsed): Promise<VirtualNetworkGateway> =>
            client.createOrUpdateVirtualNetworkGateway(
              {
                resourceGroupName: parsed.resourceGroupName,
                virtualNetworkGatewayName: parsed.virtualNetworkGatewayName,
              },
              parsed.parameters,
              { apiVersion: parsed.apiVersion }
            )
        ),
    },
    {
      name: "virtual_network_gateways_generate_vpn_client_package",
      description: "Generates a VPN client package for the P2S client of the virtual network gateway.",
      method: "POST",
      path: `${GATEWAY}/generatevpnclientpackage`,
      operationId: "VirtualNetworkGateways_Generatevpnclientpackage",
      inputSchema: generateVpnClientPackageSchema,
      handler: (input) =>
        run(
          generateVpnClientPackageSchema,
          input,
          async (parsed): Promise<string> =>
            client.generateVpnClientPackage(
              {
                resourceGroupName: parsed.resourceGroupName,
                virtualNetworkGatewayName: parsed.virtualNetworkGatewayName,
              },
              parsed.parameters,
              { apiVersion: parsed.apiVersion }
            )
        ),
    },
    {
      name: "virtual_network_gateways_get_advertised_routes",
      description: "Retrieves the routes the virtual network gateway is advertising to the specified peer.",
      method: "POST",
      path: `${GATEWAY}/getAdvertisedRoutes`,
      operationId: "VirtualNetworkGateways_GetAdvertisedRoutes",
      inputSchema: advertisedRoutesSchema,
      handler: (input) =>
        run(
          advertisedRoutesSchema,
          input,
          async (parsed): Promise<GatewayRouteListResult> =>
            client.getAdvertisedRoutes(
              {
                resourceGroupName: parsed.resourceGroupName,
                virtualNetworkGatewayName: parsed.virtualNetworkGatewayName,
              },
              parsed.peer,
              { apiVersion: parsed.apiVersion }
            )
        ),
    },
    {
      name: "virtual_network_gateways_get_bgp_peer_status",
      description: "Retrieves the status of all BGP peers of the virtual network gateway.",
      method: "POST",
      path: `${GATEWAY}/getBgpPeerStatus`,
      operationId: "VirtualNetworkGateways_GetBgpPeerStatus",
      inputSchema: bgpPeerStatusSchema,
      handler: (input) =>
        run(
          bgpPeerStatusSchema,
          input,
          async (parsed): Promise<BgpPeerStatusListResult> =>
            client.getBgpPeerStatus(
              {
                resourceGroupName: parsed.resourceGroupName,
                virtualNetworkGatewayName: parsed.virtualNetworkGatewayName,
              },
              parsed.peer,
              { apiVersion: parsed.apiVersion }
            )
        ),
    },
    {
      name: "virtual_network_gateways_get_learned_routes",
      description: "Retrieves the routes the virtual network gateway has learned, including BGP peers.",
      method: "POST",
      path: `${GATEWAY}/getLearnedRoutes`,
      operationId: "VirtualNetworkGateways_GetLearnedRoutes",
      inputSchema: gatewayOnlySchema,
      handler: (input) =>
        run(
          gatewayOnlySchema,
          input,
          async (parsed): Promise<GatewayRouteListResult> =>
            client.getLearnedRoutes(
              {
                resourceGroupName: parsed.resourceGroupName,
                virtualNetworkGatewayName: parsed.virtualNetworkGatewayName,
              },
              { apiVersion: parsed.apiVersion }
            )
        ),
    },
    {
      name: "virtual_network_gateways_reset",
      description: "Resets the primary of the virtual network gateway in the specified resource group.",
      method: "POST",
      path: `${GATEWAY}/reset`,
      operationId: "VirtualNetworkGateways_Reset",
      inputSchema: gatewayResetSchema,
      handler: (input) =>
        run(
          gatewayResetSchema,
          input,
          async (parsed): Promise<VirtualNetworkGateway> =>
            client.resetVirtualNetworkGateway(
              {
                resourceGroupName: parsed.resourceGroupName,
                virtualNetworkGatewayName: parsed.virtualNetworkGatewayName,
              },
              parsed.gatewayVip,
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

export type { ClientOptions };
