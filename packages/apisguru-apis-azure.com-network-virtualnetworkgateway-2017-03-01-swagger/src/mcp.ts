import { z } from "zod";
import { VirtualNetworkGatewayClient, type ClientOptions } from "./client.js";

const resourceIdSchema = z.object({ id: z.string().optional().describe("Resource ID.") }).strict();

const addressSpaceSchema = z
  .object({
    addressPrefixes: z.array(z.string()).optional().describe("A list of address blocks in CIDR notation."),
  })
  .strict();

const bgpSettingsSchema = z
  .object({
    asn: z.number().int().optional().describe("The BGP speaker's ASN."),
    bgpPeeringAddress: z.string().optional().describe("The BGP peering address and BGP identifier."),
    peerWeight: z.number().int().optional().describe("The weight added to routes learned from this speaker."),
  })
  .strict();

const ipConfigurationSchema = z
  .object({
    id: z.string().optional().describe("Resource ID."),
    name: z.string().optional().describe("The name of the resource."),
    properties: z
      .object({
        privateIPAllocationMethod: z.enum(["Static", "Dynamic"]).optional(),
        publicIPAddress: resourceIdSchema.optional(),
        subnet: resourceIdSchema.optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const skuSchema = z
  .object({
    capacity: z.number().int().optional().describe("The capacity."),
    name: z.string().optional().describe("Gateway SKU name."),
    tier: z.string().optional().describe("Gateway SKU tier."),
  })
  .strict();

const vpnClientRevokedCertificateSchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    properties: z
      .object({ thumbprint: z.string().optional().describe("The revoked certificate thumbprint.") })
      .strict()
      .optional(),
  })
  .strict();

const vpnClientRootCertificateSchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    properties: z.object({ publicCertData: z.string().describe("The certificate public data.") }).strict(),
  })
  .strict();

const vpnClientConfigurationSchema = z
  .object({
    vpnClientAddressPool: addressSpaceSchema.optional(),
    vpnClientRevokedCertificates: z.array(vpnClientRevokedCertificateSchema).optional(),
    vpnClientRootCertificates: z.array(vpnClientRootCertificateSchema).optional(),
  })
  .strict();

const resourceFieldsSchema = z.object({
  id: z.string().optional().describe("Resource ID."),
  location: z.string().optional().describe("Resource location."),
  name: z.string().optional().describe("Resource name."),
  tags: z.record(z.string()).optional().describe("Resource tags."),
  type: z.string().optional().describe("Resource type."),
  etag: z.string().optional().describe("A unique read-only string that changes whenever the resource is updated."),
});

const virtualNetworkGatewaySchema = z
  .object({
    ...resourceFieldsSchema.shape,
    properties: z
      .object({
        activeActive: z.boolean().optional().describe("ActiveActive flag."),
        bgpSettings: bgpSettingsSchema.optional(),
        enableBgp: z.boolean().optional(),
        gatewayDefaultSite: resourceIdSchema.optional(),
        gatewayType: z.enum(["Vpn", "ExpressRoute"]).optional(),
        ipConfigurations: z.array(ipConfigurationSchema).optional(),
        provisioningState: z.string().optional().describe("The provisioning state of the resource."),
        resourceGuid: z.string().optional(),
        sku: skuSchema.optional(),
        vpnClientConfiguration: vpnClientConfigurationSchema.optional(),
        vpnType: z.enum(["PolicyBased", "RouteBased"]).optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const localNetworkGatewaySchema = z
  .object({
    ...resourceFieldsSchema.shape,
    properties: z
      .object({
        bgpSettings: bgpSettingsSchema.optional(),
        gatewayIpAddress: z.string().optional().describe("IP address of local network gateway."),
        localNetworkAddressSpace: addressSpaceSchema.optional(),
        provisioningState: z.string().optional().describe("The provisioning state of the resource."),
        resourceGuid: z.string().optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const ipsecPolicySchema = z
  .object({
    dhGroup: z.string(),
    ikeEncryption: z.string(),
    ikeIntegrity: z.string(),
    ipsecEncryption: z.string(),
    ipsecIntegrity: z.string(),
    pfsGroup: z.string(),
    saDataSizeKilobytes: z.number().int(),
    saLifeTimeSeconds: z.number().int(),
  })
  .strict();

const virtualNetworkGatewayConnectionSchema = z
  .object({
    ...resourceFieldsSchema.shape,
    properties: z
      .object({
        authorizationKey: z.string().optional(),
        connectionType: z.enum(["IPsec", "Vnet2Vnet", "ExpressRoute", "VPNClient"]),
        enableBgp: z.boolean().optional(),
        ipsecPolicies: z.array(ipsecPolicySchema).optional(),
        localNetworkGateway2: localNetworkGatewaySchema.optional(),
        peer: resourceIdSchema.optional(),
        provisioningState: z.string().optional().describe("The provisioning state of the resource."),
        resourceGuid: z.string().optional(),
        routingWeight: z.number().int().optional(),
        sharedKey: z.string().optional(),
        usePolicyBasedTrafficSelectors: z.boolean().optional(),
        virtualNetworkGateway1: virtualNetworkGatewaySchema,
        virtualNetworkGateway2: virtualNetworkGatewaySchema.optional(),
      })
      .strict(),
  })
  .strict();

const connectionSharedKeySchema = z
  .object({ value: z.string().describe("The virtual network connection shared key value.") })
  .strict();

const connectionResetSharedKeySchema = z
  .object({
    keyLength: z
      .number()
      .int()
      .min(1)
      .max(128)
      .describe("The virtual network connection reset shared key length, between 1 and 128."),
  })
  .strict();

const vpnClientParametersSchema = z
  .object({
    processorArchitecture: z.enum(["Amd64", "X86"]).describe("VPN client processor architecture."),
  })
  .strict();

const subscriptionId = z.string().min(1).describe("The Azure subscription ID.");
const resourceGroupName = z.string().min(1).describe("The name of the resource group.");
const virtualNetworkGatewayConnectionName = z
  .string()
  .min(1)
  .describe("The name of the virtual network gateway connection.");
const localNetworkGatewayName = z.string().min(1).describe("The name of the local network gateway.");
const virtualNetworkGatewayName = z.string().min(1).describe("The name of the virtual network gateway.");

function baseFields(): { subscriptionId: typeof subscriptionId; resourceGroupName: typeof resourceGroupName } {
  return { subscriptionId, resourceGroupName };
}

export const ConnectionsListInput = z.object(baseFields()).strict();
export const ConnectionsDeleteInput = z.object({ ...baseFields(), virtualNetworkGatewayConnectionName }).strict();
export const ConnectionsGetInput = z.object({ ...baseFields(), virtualNetworkGatewayConnectionName }).strict();
export const ConnectionsCreateOrUpdateInput = z
  .object({
    ...baseFields(),
    virtualNetworkGatewayConnectionName,
    body: virtualNetworkGatewayConnectionSchema.describe("Parameters supplied to the create or update operation."),
  })
  .strict();
export const ConnectionsGetSharedKeyInput = z
  .object({ ...baseFields(), virtualNetworkGatewayConnectionName })
  .strict();
export const ConnectionsSetSharedKeyInput = z
  .object({
    ...baseFields(),
    virtualNetworkGatewayConnectionName,
    body: connectionSharedKeySchema.describe("Parameters supplied to the set shared key operation."),
  })
  .strict();
export const ConnectionsResetSharedKeyInput = z
  .object({
    ...baseFields(),
    virtualNetworkGatewayConnectionName,
    body: connectionResetSharedKeySchema.describe("Parameters supplied to the reset shared key operation."),
  })
  .strict();
export const LocalNetworkGatewaysListInput = z.object(baseFields()).strict();
export const LocalNetworkGatewaysDeleteInput = z.object({ ...baseFields(), localNetworkGatewayName }).strict();
export const LocalNetworkGatewaysGetInput = z.object({ ...baseFields(), localNetworkGatewayName }).strict();
export const LocalNetworkGatewaysCreateOrUpdateInput = z
  .object({
    ...baseFields(),
    localNetworkGatewayName,
    body: localNetworkGatewaySchema.describe("Parameters supplied to the create or update operation."),
  })
  .strict();
export const VirtualNetworkGatewaysListInput = z.object(baseFields()).strict();
export const VirtualNetworkGatewaysDeleteInput = z.object({ ...baseFields(), virtualNetworkGatewayName }).strict();
export const VirtualNetworkGatewaysGetInput = z.object({ ...baseFields(), virtualNetworkGatewayName }).strict();
export const VirtualNetworkGatewaysCreateOrUpdateInput = z
  .object({
    ...baseFields(),
    virtualNetworkGatewayName,
    body: virtualNetworkGatewaySchema.describe("Parameters supplied to the create or update operation."),
  })
  .strict();
export const VirtualNetworkGatewaysGenerateVpnClientPackageInput = z
  .object({
    ...baseFields(),
    virtualNetworkGatewayName,
    body: vpnClientParametersSchema.describe("Parameters supplied to the generate VPN client package operation."),
  })
  .strict();
export const VirtualNetworkGatewaysGetAdvertisedRoutesInput = z
  .object({
    ...baseFields(),
    virtualNetworkGatewayName,
    peer: z.string().min(1).describe("The IP address of the peer."),
  })
  .strict();
export const VirtualNetworkGatewaysGetBgpPeerStatusInput = z
  .object({
    ...baseFields(),
    virtualNetworkGatewayName,
    peer: z.string().min(1).optional().describe("The IP address of the peer to retrieve the status of."),
  })
  .strict();
export const VirtualNetworkGatewaysGetLearnedRoutesInput = z
  .object({ ...baseFields(), virtualNetworkGatewayName })
  .strict();
export const VirtualNetworkGatewaysResetInput = z
  .object({
    ...baseFields(),
    virtualNetworkGatewayName,
    gatewayVip: z
      .string()
      .min(1)
      .optional()
      .describe(
        "Virtual network gateway VIP address supplied to the begin reset of the active-active feature enabled gateway."
      ),
  })
  .strict();

export interface McpTool<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<TOutput>;
}

const CONNECTIONS =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/connections";
const CONNECTION = `${CONNECTIONS}/{virtualNetworkGatewayConnectionName}`;
const LOCAL_GATEWAYS =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/localNetworkGateways";
const LOCAL_GATEWAY = `${LOCAL_GATEWAYS}/{localNetworkGatewayName}`;
const GATEWAYS =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways";
const GATEWAY = `${GATEWAYS}/{virtualNetworkGatewayName}`;

export function createTools(options: ClientOptions = {}): McpTool<unknown, unknown>[] {
  const client = new VirtualNetworkGatewayClient(options);
  return [
    {
      name: "network_virtual_network_gateway_connections_list",
      description: "Retrieves all the virtual network gateway connections created in a resource group.",
      method: "GET",
      path: CONNECTIONS,
      operationId: "VirtualNetworkGatewayConnections_List",
      inputSchema: ConnectionsListInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ConnectionsListInput.parse(input);
        return client.listConnections(parsed);
      },
    },
    {
      name: "network_virtual_network_gateway_connections_delete",
      description: "Deletes the specified virtual network Gateway connection.",
      method: "DELETE",
      path: CONNECTION,
      operationId: "VirtualNetworkGatewayConnections_Delete",
      inputSchema: ConnectionsDeleteInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ConnectionsDeleteInput.parse(input);
        await client.deleteConnection(parsed);
        return { deleted: true };
      },
    },
    {
      name: "network_virtual_network_gateway_connections_get",
      description: "Gets the specified virtual network gateway connection by resource group.",
      method: "GET",
      path: CONNECTION,
      operationId: "VirtualNetworkGatewayConnections_Get",
      inputSchema: ConnectionsGetInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ConnectionsGetInput.parse(input);
        return client.getConnection(parsed);
      },
    },
    {
      name: "network_virtual_network_gateway_connections_create_or_update",
      description: "Creates or updates a virtual network gateway connection in the specified resource group.",
      method: "PUT",
      path: CONNECTION,
      operationId: "VirtualNetworkGatewayConnections_CreateOrUpdate",
      inputSchema: ConnectionsCreateOrUpdateInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ConnectionsCreateOrUpdateInput.parse(input);
        return client.createOrUpdateConnection(parsed);
      },
    },
    {
      name: "network_virtual_network_gateway_connections_get_shared_key",
      description: "Retrieves the shared key of a virtual network gateway connection.",
      method: "GET",
      path: `${CONNECTION}/sharedkey`,
      operationId: "VirtualNetworkGatewayConnections_GetSharedKey",
      inputSchema: ConnectionsGetSharedKeyInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ConnectionsGetSharedKeyInput.parse(input);
        return client.getConnectionSharedKey(parsed);
      },
    },
    {
      name: "network_virtual_network_gateway_connections_set_shared_key",
      description: "Sets the shared key of a virtual network gateway connection.",
      method: "PUT",
      path: `${CONNECTION}/sharedkey`,
      operationId: "VirtualNetworkGatewayConnections_SetSharedKey",
      inputSchema: ConnectionsSetSharedKeyInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ConnectionsSetSharedKeyInput.parse(input);
        return client.setConnectionSharedKey(parsed);
      },
    },
    {
      name: "network_virtual_network_gateway_connections_reset_shared_key",
      description: "Resets the shared key of a virtual network gateway connection.",
      method: "POST",
      path: `${CONNECTION}/sharedkey/reset`,
      operationId: "VirtualNetworkGatewayConnections_ResetSharedKey",
      inputSchema: ConnectionsResetSharedKeyInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ConnectionsResetSharedKeyInput.parse(input);
        return client.resetConnectionSharedKey(parsed);
      },
    },
    {
      name: "network_local_network_gateways_list",
      description: "Gets all the local network gateways in a resource group.",
      method: "GET",
      path: LOCAL_GATEWAYS,
      operationId: "LocalNetworkGateways_List",
      inputSchema: LocalNetworkGatewaysListInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = LocalNetworkGatewaysListInput.parse(input);
        return client.listLocalNetworkGateways(parsed);
      },
    },
    {
      name: "network_local_network_gateways_delete",
      description: "Deletes the specified local network gateway.",
      method: "DELETE",
      path: LOCAL_GATEWAY,
      operationId: "LocalNetworkGateways_Delete",
      inputSchema: LocalNetworkGatewaysDeleteInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = LocalNetworkGatewaysDeleteInput.parse(input);
        await client.deleteLocalNetworkGateway(parsed);
        return { deleted: true };
      },
    },
    {
      name: "network_local_network_gateways_get",
      description: "Gets the specified local network gateway in a resource group.",
      method: "GET",
      path: LOCAL_GATEWAY,
      operationId: "LocalNetworkGateways_Get",
      inputSchema: LocalNetworkGatewaysGetInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = LocalNetworkGatewaysGetInput.parse(input);
        return client.getLocalNetworkGateway(parsed);
      },
    },
    {
      name: "network_local_network_gateways_create_or_update",
      description: "Creates or updates a local network gateway in the specified resource group.",
      method: "PUT",
      path: LOCAL_GATEWAY,
      operationId: "LocalNetworkGateways_CreateOrUpdate",
      inputSchema: LocalNetworkGatewaysCreateOrUpdateInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = LocalNetworkGatewaysCreateOrUpdateInput.parse(input);
        return client.createOrUpdateLocalNetworkGateway(parsed);
      },
    },
    {
      name: "network_virtual_network_gateways_list",
      description: "Gets all virtual network gateways by resource group.",
      method: "GET",
      path: GATEWAYS,
      operationId: "VirtualNetworkGateways_List",
      inputSchema: VirtualNetworkGatewaysListInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = VirtualNetworkGatewaysListInput.parse(input);
        return client.listVirtualNetworkGateways(parsed);
      },
    },
    {
      name: "network_virtual_network_gateways_delete",
      description: "Deletes the specified virtual network gateway.",
      method: "DELETE",
      path: GATEWAY,
      operationId: "VirtualNetworkGateways_Delete",
      inputSchema: VirtualNetworkGatewaysDeleteInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = VirtualNetworkGatewaysDeleteInput.parse(input);
        await client.deleteVirtualNetworkGateway(parsed);
        return { deleted: true };
      },
    },
    {
      name: "network_virtual_network_gateways_get",
      description: "Gets the specified virtual network gateway by resource group.",
      method: "GET",
      path: GATEWAY,
      operationId: "VirtualNetworkGateways_Get",
      inputSchema: VirtualNetworkGatewaysGetInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = VirtualNetworkGatewaysGetInput.parse(input);
        return client.getVirtualNetworkGateway(parsed);
      },
    },
    {
      name: "network_virtual_network_gateways_create_or_update",
      description: "Creates or updates a virtual network gateway in the specified resource group.",
      method: "PUT",
      path: GATEWAY,
      operationId: "VirtualNetworkGateways_CreateOrUpdate",
      inputSchema: VirtualNetworkGatewaysCreateOrUpdateInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = VirtualNetworkGatewaysCreateOrUpdateInput.parse(input);
        return client.createOrUpdateVirtualNetworkGateway(parsed);
      },
    },
    {
      name: "network_virtual_network_gateways_generate_vpn_client_package",
      description: "Generates a VPN client package for a P2S client of the virtual network gateway.",
      method: "POST",
      path: `${GATEWAY}/generatevpnclientpackage`,
      operationId: "VirtualNetworkGateways_Generatevpnclientpackage",
      inputSchema: VirtualNetworkGatewaysGenerateVpnClientPackageInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = VirtualNetworkGatewaysGenerateVpnClientPackageInput.parse(input);
        const url = await client.generateVpnClientPackage(parsed);
        return { vpnClientPackageUrl: url };
      },
    },
    {
      name: "network_virtual_network_gateways_get_advertised_routes",
      description: "Retrieves the routes the virtual network gateway is advertising to the specified peer.",
      method: "POST",
      path: `${GATEWAY}/getAdvertisedRoutes`,
      operationId: "VirtualNetworkGateways_GetAdvertisedRoutes",
      inputSchema: VirtualNetworkGatewaysGetAdvertisedRoutesInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = VirtualNetworkGatewaysGetAdvertisedRoutesInput.parse(input);
        return client.getAdvertisedRoutes(parsed);
      },
    },
    {
      name: "network_virtual_network_gateways_get_bgp_peer_status",
      description: "Retrieves the status of all BGP peers of the virtual network gateway.",
      method: "POST",
      path: `${GATEWAY}/getBgpPeerStatus`,
      operationId: "VirtualNetworkGateways_GetBgpPeerStatus",
      inputSchema: VirtualNetworkGatewaysGetBgpPeerStatusInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = VirtualNetworkGatewaysGetBgpPeerStatusInput.parse(input);
        return client.getBgpPeerStatus(parsed);
      },
    },
    {
      name: "network_virtual_network_gateways_get_learned_routes",
      description: "Retrieves the routes the virtual network gateway has learned, including BGP peers.",
      method: "POST",
      path: `${GATEWAY}/getLearnedRoutes`,
      operationId: "VirtualNetworkGateways_GetLearnedRoutes",
      inputSchema: VirtualNetworkGatewaysGetLearnedRoutesInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = VirtualNetworkGatewaysGetLearnedRoutesInput.parse(input);
        return client.getLearnedRoutes(parsed);
      },
    },
    {
      name: "network_virtual_network_gateways_reset",
      description: "Resets the primary of the virtual network gateway in the specified resource group.",
      method: "POST",
      path: `${GATEWAY}/reset`,
      operationId: "VirtualNetworkGateways_Reset",
      inputSchema: VirtualNetworkGatewaysResetInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = VirtualNetworkGatewaysResetInput.parse(input);
        return client.resetVirtualNetworkGateway(parsed);
      },
    },
  ];
}

export const MCP_TOOLS: readonly McpTool<unknown, unknown>[] = createTools();

export function findTool(name: string): McpTool<unknown, unknown> | undefined {
  return MCP_TOOLS.find((entry) => entry.name === name);
}
