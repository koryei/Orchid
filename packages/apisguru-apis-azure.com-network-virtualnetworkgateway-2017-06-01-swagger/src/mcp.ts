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
  type VirtualNetworkGatewayListConnectionsResult,
  type VirtualNetworkGatewayListResult,
  type VpnClientParameters,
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

/** Semantic MCP server exposing every operation of the Azure gateway API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-virtualnetworkgateway-2017-06-01-swagger";
const SERVER_VERSION = "0.0.1";

const SUBSCRIPTION_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network";

const resourceGroupShape = {
  subscriptionId: z.string().min(1).optional().describe("Azure subscription id (defaults to the client value)"),
  resourceGroupName: z.string().min(1).describe("The name of the resource group"),
};

const connectionShape = {
  ...resourceGroupShape,
  virtualNetworkGatewayConnectionName: z.string().min(1).describe("The name of the virtual network gateway connection"),
};

const localGatewayShape = {
  ...resourceGroupShape,
  localNetworkGatewayName: z.string().min(1).describe("The name of the local network gateway"),
};

const gatewayShape = {
  ...resourceGroupShape,
  virtualNetworkGatewayName: z.string().min(1).describe("The name of the virtual network gateway"),
};

const idReference = z.object({ id: z.string().min(1).optional() }).strict();

const bgpSettings = z
  .object({
    asn: z.number().int().optional(),
    bgpPeeringAddress: z.string().optional(),
    peerWeight: z.number().int().optional(),
  })
  .strict();

const addressSpace = z.object({ addressPrefixes: z.array(z.string()).optional() }).strict();

const identityFields = {
  id: z.string().optional(),
  name: z.string().optional(),
  type: z.string().optional(),
  location: z.string().optional(),
  etag: z.string().optional(),
  tags: z.record(z.string()).optional(),
};

const localNetworkGatewayBody = z
  .object({
    ...identityFields,
    properties: z
      .object({
        bgpSettings: bgpSettings.optional(),
        gatewayIpAddress: z.string().optional(),
        localNetworkAddressSpace: addressSpace.optional(),
        provisioningState: z.string().optional(),
        resourceGuid: z.string().optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const ipsecPolicy = z
  .object({
    dhGroup: z.string().optional(),
    ikeEncryption: z.string().optional(),
    ikeIntegrity: z.string().optional(),
    ipsecEncryption: z.string().optional(),
    ipsecIntegrity: z.string().optional(),
    pfsGroup: z.string().optional(),
    saDataSizeKilobytes: z.number().int().optional(),
    saLifeTimeSeconds: z.number().int().optional(),
  })
  .strict();

const gatewayBody = z
  .object({
    ...identityFields,
    properties: z
      .object({
        activeActive: z.boolean().optional(),
        bgpSettings: bgpSettings.optional(),
        enableBgp: z.boolean().optional(),
        gatewayDefaultSite: idReference.optional(),
        gatewayType: z.string().optional(),
        ipConfigurations: z
          .array(
            z
              .object({
                id: z.string().optional(),
                name: z.string().optional(),
                etag: z.string().optional(),
                properties: z
                  .object({
                    privateIPAllocationMethod: z.string().optional(),
                    provisioningState: z.string().optional(),
                    publicIPAddress: idReference.optional(),
                    subnet: idReference.optional(),
                  })
                  .strict()
                  .optional(),
              })
              .strict()
          )
          .optional(),
        provisioningState: z.string().optional(),
        resourceGuid: z.string().optional(),
        sku: z
          .object({
            capacity: z.number().int().optional(),
            name: z.string().optional(),
            tier: z.string().optional(),
          })
          .strict()
          .optional(),
        vpnClientConfiguration: z
          .object({
            radiusServerAddress: z.string().optional(),
            radiusServerSecret: z.string().optional(),
            vpnClientAddressPool: addressSpace.optional(),
            vpnClientProtocols: z.array(z.string()).optional(),
          })
          .strict()
          .optional(),
        vpnType: z.string().optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const connectionBody = z
  .object({
    ...identityFields,
    properties: z
      .object({
        authorizationKey: z.string().optional(),
        connectionType: z.string().optional(),
        enableBgp: z.boolean().optional(),
        ipsecPolicies: z.array(ipsecPolicy).optional(),
        localNetworkGateway2: localNetworkGatewayBody.optional(),
        peer: idReference.optional(),
        routingWeight: z.number().int().optional(),
        sharedKey: z.string().optional(),
        usePolicyBasedTrafficSelectors: z.boolean().optional(),
        virtualNetworkGateway1: gatewayBody.optional(),
        virtualNetworkGateway2: gatewayBody.optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const sharedKeyBody = z.object({ value: z.string() }).strict();
const resetSharedKeyBody = z.object({ keyLength: z.number().int().min(1).max(128) }).strict();

const vpnClientParametersBody = z
  .object({
    authenticationMethod: z.string().optional(),
    clientRootCertificates: z.array(z.string()).optional(),
    processorArchitecture: z.string().optional(),
    radiusServerAuthCertificate: z.string().optional(),
  })
  .strict();

const listConnectionsSchema = z.object({ ...resourceGroupShape }).strict();
const connectionSchema = z.object({ ...connectionShape }).strict();
const setConnectionSchema = z.object({ ...connectionShape, body: connectionBody }).strict();
const sharedKeySchema = z.object({ ...connectionShape }).strict();
const setSharedKeySchema = z.object({ ...connectionShape, body: sharedKeyBody }).strict();
const resetSharedKeySchema = z.object({ ...connectionShape, body: resetSharedKeyBody }).strict();
const listLocalGatewaysSchema = z.object({ ...resourceGroupShape }).strict();
const localGatewaySchema = z.object({ ...localGatewayShape }).strict();
const putLocalGatewaySchema = z.object({ ...localGatewayShape, body: localNetworkGatewayBody }).strict();
const listGatewaysSchema = z.object({ ...resourceGroupShape }).strict();
const gatewaySchema = z.object({ ...gatewayShape }).strict();
const putGatewaySchema = z.object({ ...gatewayShape, body: gatewayBody }).strict();
const listGatewayConnectionsSchema = z.object({ ...gatewayShape }).strict();
const generatePackageSchema = z.object({ ...gatewayShape, body: vpnClientParametersBody }).strict();
const generateProfileSchema = z.object({ ...gatewayShape, body: vpnClientParametersBody }).strict();
const advertisedRoutesSchema = z.object({ ...gatewayShape, peer: z.string().min(1) }).strict();
const bgpPeerStatusSchema = z.object({ ...gatewayShape, peer: z.string().min(1).optional() }).strict();
const learnedRoutesSchema = z.object({ ...gatewayShape }).strict();
const resetGatewaySchema = z.object({ ...gatewayShape, gatewayVip: z.string().min(1).optional() }).strict();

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
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "virtual_network_gateway_connections_list",
      description: `List virtual network gateway connections in a resource group (GET ${SUBSCRIPTION_PATH}/connections).`,
      method: "GET",
      path: `${SUBSCRIPTION_PATH}/connections`,
      operationId: "VirtualNetworkGatewayConnections_List",
      inputSchema: listConnectionsSchema,
      handler: (input) =>
        run(listConnectionsSchema, input, async (parsed): Promise<VirtualNetworkGatewayConnectionListResult> =>
          client.listConnections(parsed)
        ),
    },
    {
      name: "virtual_network_gateway_connections_delete",
      description: `Delete a virtual network gateway connection (DELETE ${SUBSCRIPTION_PATH}/connections/{virtualNetworkGatewayConnectionName}).`,
      method: "DELETE",
      path: `${SUBSCRIPTION_PATH}/connections/{virtualNetworkGatewayConnectionName}`,
      operationId: "VirtualNetworkGatewayConnections_Delete",
      inputSchema: connectionSchema,
      handler: (input) =>
        run(connectionSchema, input, async (parsed): Promise<string> => {
          await client.deleteConnection(parsed);
          return "deleted";
        }),
    },
    {
      name: "virtual_network_gateway_connections_get",
      description: `Get a virtual network gateway connection (GET ${SUBSCRIPTION_PATH}/connections/{virtualNetworkGatewayConnectionName}).`,
      method: "GET",
      path: `${SUBSCRIPTION_PATH}/connections/{virtualNetworkGatewayConnectionName}`,
      operationId: "VirtualNetworkGatewayConnections_Get",
      inputSchema: connectionSchema,
      handler: (input) =>
        run(connectionSchema, input, async (parsed): Promise<VirtualNetworkGatewayConnection> =>
          client.getConnection(parsed)
        ),
    },
    {
      name: "virtual_network_gateway_connections_create_or_update",
      description: `Create or update a virtual network gateway connection (PUT ${SUBSCRIPTION_PATH}/connections/{virtualNetworkGatewayConnectionName}).`,
      method: "PUT",
      path: `${SUBSCRIPTION_PATH}/connections/{virtualNetworkGatewayConnectionName}`,
      operationId: "VirtualNetworkGatewayConnections_CreateOrUpdate",
      inputSchema: setConnectionSchema,
      handler: (input) =>
        run(setConnectionSchema, input, async (parsed): Promise<VirtualNetworkGatewayConnection> =>
          client.createOrUpdateConnection(parsed, parsed.body)
        ),
    },
    {
      name: "virtual_network_gateway_connections_get_shared_key",
      description: `Get the shared key of a connection (GET ${SUBSCRIPTION_PATH}/connections/{virtualNetworkGatewayConnectionName}/sharedkey).`,
      method: "GET",
      path: `${SUBSCRIPTION_PATH}/connections/{virtualNetworkGatewayConnectionName}/sharedkey`,
      operationId: "VirtualNetworkGatewayConnections_GetSharedKey",
      inputSchema: sharedKeySchema,
      handler: (input) =>
        run(sharedKeySchema, input, async (parsed): Promise<ConnectionSharedKey> =>
          client.getConnectionSharedKey(parsed)
        ),
    },
    {
      name: "virtual_network_gateway_connections_set_shared_key",
      description: `Set the shared key of a connection (PUT ${SUBSCRIPTION_PATH}/connections/{virtualNetworkGatewayConnectionName}/sharedkey).`,
      method: "PUT",
      path: `${SUBSCRIPTION_PATH}/connections/{virtualNetworkGatewayConnectionName}/sharedkey`,
      operationId: "VirtualNetworkGatewayConnections_SetSharedKey",
      inputSchema: setSharedKeySchema,
      handler: (input) =>
        run(setSharedKeySchema, input, async (parsed): Promise<ConnectionSharedKey> =>
          client.setConnectionSharedKey(parsed, parsed.body)
        ),
    },
    {
      name: "virtual_network_gateway_connections_reset_shared_key",
      description: `Reset the shared key of a connection (POST ${SUBSCRIPTION_PATH}/connections/{virtualNetworkGatewayConnectionName}/sharedkey/reset).`,
      method: "POST",
      path: `${SUBSCRIPTION_PATH}/connections/{virtualNetworkGatewayConnectionName}/sharedkey/reset`,
      operationId: "VirtualNetworkGatewayConnections_ResetSharedKey",
      inputSchema: resetSharedKeySchema,
      handler: (input) =>
        run(resetSharedKeySchema, input, async (parsed): Promise<ConnectionResetSharedKey> =>
          client.resetConnectionSharedKey(parsed, parsed.body)
        ),
    },
    {
      name: "local_network_gateways_list",
      description: `List local network gateways in a resource group (GET ${SUBSCRIPTION_PATH}/localNetworkGateways).`,
      method: "GET",
      path: `${SUBSCRIPTION_PATH}/localNetworkGateways`,
      operationId: "LocalNetworkGateways_List",
      inputSchema: listLocalGatewaysSchema,
      handler: (input) =>
        run(listLocalGatewaysSchema, input, async (parsed): Promise<LocalNetworkGatewayListResult> =>
          client.listLocalNetworkGateways(parsed)
        ),
    },
    {
      name: "local_network_gateways_delete",
      description: `Delete a local network gateway (DELETE ${SUBSCRIPTION_PATH}/localNetworkGateways/{localNetworkGatewayName}).`,
      method: "DELETE",
      path: `${SUBSCRIPTION_PATH}/localNetworkGateways/{localNetworkGatewayName}`,
      operationId: "LocalNetworkGateways_Delete",
      inputSchema: localGatewaySchema,
      handler: (input) =>
        run(localGatewaySchema, input, async (parsed): Promise<string> => {
          await client.deleteLocalNetworkGateway(parsed);
          return "deleted";
        }),
    },
    {
      name: "local_network_gateways_get",
      description: `Get a local network gateway (GET ${SUBSCRIPTION_PATH}/localNetworkGateways/{localNetworkGatewayName}).`,
      method: "GET",
      path: `${SUBSCRIPTION_PATH}/localNetworkGateways/{localNetworkGatewayName}`,
      operationId: "LocalNetworkGateways_Get",
      inputSchema: localGatewaySchema,
      handler: (input) =>
        run(localGatewaySchema, input, async (parsed): Promise<LocalNetworkGateway> =>
          client.getLocalNetworkGateway(parsed)
        ),
    },
    {
      name: "local_network_gateways_create_or_update",
      description: `Create or update a local network gateway (PUT ${SUBSCRIPTION_PATH}/localNetworkGateways/{localNetworkGatewayName}).`,
      method: "PUT",
      path: `${SUBSCRIPTION_PATH}/localNetworkGateways/{localNetworkGatewayName}`,
      operationId: "LocalNetworkGateways_CreateOrUpdate",
      inputSchema: putLocalGatewaySchema,
      handler: (input) =>
        run(putLocalGatewaySchema, input, async (parsed): Promise<LocalNetworkGateway> =>
          client.createOrUpdateLocalNetworkGateway(parsed, parsed.body)
        ),
    },
    {
      name: "virtual_network_gateways_list",
      description: `List virtual network gateways in a resource group (GET ${SUBSCRIPTION_PATH}/virtualNetworkGateways).`,
      method: "GET",
      path: `${SUBSCRIPTION_PATH}/virtualNetworkGateways`,
      operationId: "VirtualNetworkGateways_List",
      inputSchema: listGatewaysSchema,
      handler: (input) =>
        run(listGatewaysSchema, input, async (parsed): Promise<VirtualNetworkGatewayListResult> =>
          client.listVirtualNetworkGateways(parsed)
        ),
    },
    {
      name: "virtual_network_gateways_delete",
      description: `Delete a virtual network gateway (DELETE ${SUBSCRIPTION_PATH}/virtualNetworkGateways/{virtualNetworkGatewayName}).`,
      method: "DELETE",
      path: `${SUBSCRIPTION_PATH}/virtualNetworkGateways/{virtualNetworkGatewayName}`,
      operationId: "VirtualNetworkGateways_Delete",
      inputSchema: gatewaySchema,
      handler: (input) =>
        run(gatewaySchema, input, async (parsed): Promise<string> => {
          await client.deleteVirtualNetworkGateway(parsed);
          return "deleted";
        }),
    },
    {
      name: "virtual_network_gateways_get",
      description: `Get a virtual network gateway (GET ${SUBSCRIPTION_PATH}/virtualNetworkGateways/{virtualNetworkGatewayName}).`,
      method: "GET",
      path: `${SUBSCRIPTION_PATH}/virtualNetworkGateways/{virtualNetworkGatewayName}`,
      operationId: "VirtualNetworkGateways_Get",
      inputSchema: gatewaySchema,
      handler: (input) =>
        run(gatewaySchema, input, async (parsed): Promise<VirtualNetworkGateway> =>
          client.getVirtualNetworkGateway(parsed)
        ),
    },
    {
      name: "virtual_network_gateways_create_or_update",
      description: `Create or update a virtual network gateway (PUT ${SUBSCRIPTION_PATH}/virtualNetworkGateways/{virtualNetworkGatewayName}).`,
      method: "PUT",
      path: `${SUBSCRIPTION_PATH}/virtualNetworkGateways/{virtualNetworkGatewayName}`,
      operationId: "VirtualNetworkGateways_CreateOrUpdate",
      inputSchema: putGatewaySchema,
      handler: (input) =>
        run(putGatewaySchema, input, async (parsed): Promise<VirtualNetworkGateway> =>
          client.createOrUpdateVirtualNetworkGateway(parsed, parsed.body)
        ),
    },
    {
      name: "virtual_network_gateways_list_connections",
      description: `List connections of a virtual network gateway (GET ${SUBSCRIPTION_PATH}/virtualNetworkGateways/{virtualNetworkGatewayName}/connections).`,
      method: "GET",
      path: `${SUBSCRIPTION_PATH}/virtualNetworkGateways/{virtualNetworkGatewayName}/connections`,
      operationId: "VirtualNetworkGateways_ListConnections",
      inputSchema: listGatewayConnectionsSchema,
      handler: (input) =>
        run(listGatewayConnectionsSchema, input, async (parsed): Promise<VirtualNetworkGatewayListConnectionsResult> =>
          client.listVirtualNetworkGatewayConnections(parsed)
        ),
    },
    {
      name: "virtual_network_gateways_generatevpnclientpackage",
      description: `Generate a VPN client package (POST ${SUBSCRIPTION_PATH}/virtualNetworkGateways/{virtualNetworkGatewayName}/generatevpnclientpackage).`,
      method: "POST",
      path: `${SUBSCRIPTION_PATH}/virtualNetworkGateways/{virtualNetworkGatewayName}/generatevpnclientpackage`,
      operationId: "VirtualNetworkGateways_Generatevpnclientpackage",
      inputSchema: generatePackageSchema,
      handler: (input) =>
        run(generatePackageSchema, input, async (parsed): Promise<string> =>
          client.generateVpnClientPackage(parsed, parsed.body as VpnClientParameters)
        ),
    },
    {
      name: "virtual_network_gateways_generate_vpn_profile",
      description: `Generate a VPN profile (POST ${SUBSCRIPTION_PATH}/virtualNetworkGateways/{virtualNetworkGatewayName}/generatevpnprofile).`,
      method: "POST",
      path: `${SUBSCRIPTION_PATH}/virtualNetworkGateways/{virtualNetworkGatewayName}/generatevpnprofile`,
      operationId: "VirtualNetworkGateways_GenerateVpnProfile",
      inputSchema: generateProfileSchema,
      handler: (input) =>
        run(generateProfileSchema, input, async (parsed): Promise<string> =>
          client.generateVpnProfile(parsed, parsed.body as VpnClientParameters)
        ),
    },
    {
      name: "virtual_network_gateways_get_advertised_routes",
      description: `List routes advertised to a peer (POST ${SUBSCRIPTION_PATH}/virtualNetworkGateways/{virtualNetworkGatewayName}/getAdvertisedRoutes).`,
      method: "POST",
      path: `${SUBSCRIPTION_PATH}/virtualNetworkGateways/{virtualNetworkGatewayName}/getAdvertisedRoutes`,
      operationId: "VirtualNetworkGateways_GetAdvertisedRoutes",
      inputSchema: advertisedRoutesSchema,
      handler: (input) =>
        run(advertisedRoutesSchema, input, async (parsed): Promise<GatewayRouteListResult> =>
          client.getAdvertisedRoutes(parsed, { peer: parsed.peer })
        ),
    },
    {
      name: "virtual_network_gateways_get_bgp_peer_status",
      description: `Retrieve BGP peer status (POST ${SUBSCRIPTION_PATH}/virtualNetworkGateways/{virtualNetworkGatewayName}/getBgpPeerStatus).`,
      method: "POST",
      path: `${SUBSCRIPTION_PATH}/virtualNetworkGateways/{virtualNetworkGatewayName}/getBgpPeerStatus`,
      operationId: "VirtualNetworkGateways_GetBgpPeerStatus",
      inputSchema: bgpPeerStatusSchema,
      handler: (input) =>
        run(bgpPeerStatusSchema, input, async (parsed): Promise<BgpPeerStatusListResult> =>
          client.getBgpPeerStatus(parsed, { peer: parsed.peer })
        ),
    },
    {
      name: "virtual_network_gateways_get_learned_routes",
      description: `List learned routes (POST ${SUBSCRIPTION_PATH}/virtualNetworkGateways/{virtualNetworkGatewayName}/getLearnedRoutes).`,
      method: "POST",
      path: `${SUBSCRIPTION_PATH}/virtualNetworkGateways/{virtualNetworkGatewayName}/getLearnedRoutes`,
      operationId: "VirtualNetworkGateways_GetLearnedRoutes",
      inputSchema: learnedRoutesSchema,
      handler: (input) =>
        run(learnedRoutesSchema, input, async (parsed): Promise<GatewayRouteListResult> =>
          client.getLearnedRoutes(parsed)
        ),
    },
    {
      name: "virtual_network_gateways_reset",
      description: `Reset the primary of a virtual network gateway (POST ${SUBSCRIPTION_PATH}/virtualNetworkGateways/{virtualNetworkGatewayName}/reset).`,
      method: "POST",
      path: `${SUBSCRIPTION_PATH}/virtualNetworkGateways/{virtualNetworkGatewayName}/reset`,
      operationId: "VirtualNetworkGateways_Reset",
      inputSchema: resetGatewaySchema,
      handler: (input) =>
        run(resetGatewaySchema, input, async (parsed): Promise<VirtualNetworkGateway> =>
          client.resetVirtualNetworkGateway(parsed, { gatewayVip: parsed.gatewayVip })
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
