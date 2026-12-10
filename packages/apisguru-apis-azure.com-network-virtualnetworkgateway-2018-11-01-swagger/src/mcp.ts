/**
 * Semantic MCP server for the Azure Network Management API (2018-11-01)
 * virtual network gateway surface.
 *
 * Every OpenAPI operation is exposed as an MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import type { NamedScopeParams, NetworkClient, ScopeParams } from "./client";
import { NetworkClient as NetworkClientImpl } from "./client";

/** Resource-group scope: every Azure Network operation is scoped this way. */
export const scopeSchema = z
  .object({
    /** Azure subscription id; falls back to the client default when omitted. */
    subscriptionId: z.string().min(1).optional(),
    /** The name of the resource group. */
    resourceGroupName: z.string().min(1),
  })
  .strict();

/** Tags-only body accepted by the PATCH operations. */
export const tagsObjectSchema = z
  .object({
    tags: z.record(z.string()).optional(),
  })
  .strict();

/** Scope of a virtual network gateway connection. */
export const connectionScopeSchema = z
  .object({
    subscriptionId: z.string().min(1).optional(),
    resourceGroupName: z.string().min(1),
    virtualNetworkGatewayConnectionName: z.string().min(1),
  })
  .strict();

/** Scope of a local network gateway. */
export const localNetworkGatewayScopeSchema = z
  .object({
    subscriptionId: z.string().min(1).optional(),
    resourceGroupName: z.string().min(1),
    localNetworkGatewayName: z.string().min(1),
  })
  .strict();

/** Scope of a virtual network gateway. */
export const virtualNetworkGatewayScopeSchema = z
  .object({
    subscriptionId: z.string().min(1).optional(),
    resourceGroupName: z.string().min(1),
    virtualNetworkGatewayName: z.string().min(1),
  })
  .strict();

const subResourceSchema = z
  .object({
    id: z.string().optional(),
  })
  .strict();

const bgpSettingsSchema = z
  .object({
    asn: z.number().int().optional(),
    bgpPeeringAddress: z.string().optional(),
    peerWeight: z.number().int().optional(),
  })
  .strict();

const addressSpaceSchema = z
  .object({
    addressPrefixes: z.array(z.string()).optional(),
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

const vpnClientRevokedCertificateSchema = z
  .object({
    etag: z.string().optional(),
    id: z.string().optional(),
    name: z.string().optional(),
    properties: z
      .object({
        provisioningState: z.string().optional(),
        thumbprint: z.string().optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const vpnClientRootCertificateSchema = z
  .object({
    etag: z.string().optional(),
    id: z.string().optional(),
    name: z.string().optional(),
    properties: z
      .object({
        provisioningState: z.string().optional(),
        publicCertData: z.string(),
      })
      .strict(),
  })
  .strict();

const vpnClientConfigurationSchema = z
  .object({
    radiusServerAddress: z.string().optional(),
    radiusServerSecret: z.string().optional(),
    vpnClientAddressPool: addressSpaceSchema.optional(),
    vpnClientIpsecPolicies: z.array(ipsecPolicySchema).optional(),
    vpnClientProtocols: z.array(z.enum(["IkeV2", "SSTP", "OpenVPN"])).optional(),
    vpnClientRevokedCertificates: z.array(vpnClientRevokedCertificateSchema).optional(),
    vpnClientRootCertificates: z.array(vpnClientRootCertificateSchema).optional(),
  })
  .strict();

const resourceFields = {
  id: z.string().optional(),
  location: z.string().optional(),
  name: z.string().optional(),
  tags: z.record(z.string()).optional(),
  type: z.string().optional(),
};

/** Local network gateway resource body. */
export const localNetworkGatewaySchema = z
  .object({
    ...resourceFields,
    etag: z.string().optional(),
    properties: z
      .object({
        bgpSettings: bgpSettingsSchema.optional(),
        gatewayIpAddress: z.string().optional(),
        localNetworkAddressSpace: addressSpaceSchema.optional(),
        provisioningState: z.string().optional(),
        resourceGuid: z.string().optional(),
      })
      .strict(),
  })
  .strict();

const virtualNetworkGatewaySkuSchema = z
  .object({
    capacity: z.number().int().optional(),
    name: z.string().optional(),
    tier: z.string().optional(),
  })
  .strict();

const gatewayIpConfigurationSchema = z
  .object({
    etag: z.string().optional(),
    id: z.string().optional(),
    name: z.string().optional(),
    properties: z
      .object({
        privateIPAllocationMethod: z.enum(["Static", "Dynamic"]).optional(),
        provisioningState: z.string().optional(),
        publicIPAddress: subResourceSchema.optional(),
        subnet: subResourceSchema.optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

/** Virtual network gateway resource body. */
export const virtualNetworkGatewaySchema = z
  .object({
    ...resourceFields,
    etag: z.string().optional(),
    properties: z
      .object({
        activeActive: z.boolean().optional(),
        bgpSettings: bgpSettingsSchema.optional(),
        enableBgp: z.boolean().optional(),
        gatewayDefaultSite: subResourceSchema.optional(),
        gatewayType: z.enum(["Vpn", "ExpressRoute"]).optional(),
        ipConfigurations: z.array(gatewayIpConfigurationSchema).optional(),
        provisioningState: z.string().optional(),
        resourceGuid: z.string().optional(),
        sku: virtualNetworkGatewaySkuSchema.optional(),
        vpnClientConfiguration: vpnClientConfigurationSchema.optional(),
        vpnType: z.enum(["PolicyBased", "RouteBased"]).optional(),
      })
      .strict(),
  })
  .strict();

/** Virtual network gateway connection resource body. */
export const virtualNetworkGatewayConnectionSchema = z
  .object({
    ...resourceFields,
    etag: z.string().optional(),
    properties: z
      .object({
        authorizationKey: z.string().optional(),
        connectionProtocol: z.enum(["IKEv2", "IKEv1"]).optional(),
        connectionStatus: z.enum(["Unknown", "Connecting", "Connected", "NotConnected"]).optional(),
        connectionType: z.enum(["IPsec", "Vnet2Vnet", "ExpressRoute", "VPNClient"]),
        egressBytesTransferred: z.number().int().optional(),
        enableBgp: z.boolean().optional(),
        expressRouteGatewayBypass: z.boolean().optional(),
        ingressBytesTransferred: z.number().int().optional(),
        ipsecPolicies: z.array(ipsecPolicySchema).optional(),
        localNetworkGateway2: localNetworkGatewaySchema.optional(),
        peer: subResourceSchema.optional(),
        provisioningState: z.string().optional(),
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

/** Shared key payload. */
export const connectionSharedKeySchema = z
  .object({
    id: z.string().optional(),
    value: z.string(),
  })
  .strict();

/** Reset shared key payload (length between 1 and 128). */
export const connectionResetSharedKeySchema = z
  .object({
    keyLength: z.number().int().min(1).max(128),
  })
  .strict();

/** VPN device configuration script parameters. */
export const vpnDeviceScriptParametersSchema = z
  .object({
    deviceFamily: z.string().optional(),
    firmwareVersion: z.string().optional(),
    vendor: z.string().optional(),
  })
  .strict();

/** VPN client package generation parameters. */
export const vpnClientParametersSchema = z
  .object({
    authenticationMethod: z.enum(["EAPTLS", "EAPMSCHAPv2"]).optional(),
    clientRootCertificates: z.array(z.string()).optional(),
    processorArchitecture: z.enum(["Amd64", "X86"]).optional(),
    radiusServerAuthCertificate: z.string().optional(),
  })
  .strict();

/** VPN client IPsec parameters. */
export const vpnClientIpsecParametersSchema = ipsecPolicySchema;

/** A single MCP tool definition. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  /** HTTP method of the underlying OpenAPI operation. */
  readonly method: string;
  /** Path template of the underlying OpenAPI operation. */
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<unknown, z.ZodTypeDef, unknown>;
  /** Executes the tool against a configured SDK client. */
  readonly handler: (client: NetworkClient, args: unknown) => Promise<unknown>;
}

interface ToolDefinition<S extends z.ZodTypeAny> {
  name: string;
  description: string;
  method: string;
  path: string;
  operationId: string;
  schema: S;
  run: (client: NetworkClient, args: z.output<S>) => Promise<unknown>;
}

function defineTool<S extends z.ZodTypeAny>(def: ToolDefinition<S>): McpTool {
  return {
    name: def.name,
    description: def.description,
    method: def.method,
    path: def.path,
    operationId: def.operationId,
    inputSchema: def.schema,
    handler: (client, args) => def.run(client, def.schema.parse(args)),
  };
}

function scopeOf(p: z.output<typeof scopeSchema>): ScopeParams {
  return { subscriptionId: p.subscriptionId, resourceGroupName: p.resourceGroupName };
}

function connectionOf(p: z.output<typeof connectionScopeSchema>): NamedScopeParams {
  return {
    subscriptionId: p.subscriptionId,
    resourceGroupName: p.resourceGroupName,
    name: p.virtualNetworkGatewayConnectionName,
  };
}

function localGatewayOf(p: z.output<typeof localNetworkGatewayScopeSchema>): NamedScopeParams {
  return {
    subscriptionId: p.subscriptionId,
    resourceGroupName: p.resourceGroupName,
    name: p.localNetworkGatewayName,
  };
}

function gatewayOf(p: z.output<typeof virtualNetworkGatewayScopeSchema>): NamedScopeParams {
  return {
    subscriptionId: p.subscriptionId,
    resourceGroupName: p.resourceGroupName,
    name: p.virtualNetworkGatewayName,
  };
}

const NET = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network";
const CONNECTIONS = `${NET}/connections`;
const CONNECTION = `${CONNECTIONS}/{virtualNetworkGatewayConnectionName}`;
const LOCAL_GATEWAYS = `${NET}/localNetworkGateways`;
const LOCAL_GATEWAY = `${LOCAL_GATEWAYS}/{localNetworkGatewayName}`;
const GATEWAYS = `${NET}/virtualNetworkGateways`;
const GATEWAY = `${GATEWAYS}/{virtualNetworkGatewayName}`;

/** Manifest of every MCP tool exposed by this server. */
export const MCP_TOOLS: readonly McpTool[] = [
  defineTool({
    name: "virtual_network_gateway_connections_list",
    description: "Lists every virtual network gateway connection in a resource group.",
    method: "GET",
    path: CONNECTIONS,
    operationId: "VirtualNetworkGatewayConnections_List",
    schema: scopeSchema,
    run: (client, args) => client.listConnections(scopeOf(args)),
  }),
  defineTool({
    name: "virtual_network_gateway_connections_delete",
    description: "Deletes the specified virtual network gateway connection.",
    method: "DELETE",
    path: CONNECTION,
    operationId: "VirtualNetworkGatewayConnections_Delete",
    schema: connectionScopeSchema,
    run: (client, args) => client.deleteConnection(connectionOf(args)),
  }),
  defineTool({
    name: "virtual_network_gateway_connections_get",
    description: "Gets the specified virtual network gateway connection by resource group.",
    method: "GET",
    path: CONNECTION,
    operationId: "VirtualNetworkGatewayConnections_Get",
    schema: connectionScopeSchema,
    run: (client, args) => client.getConnection(connectionOf(args)),
  }),
  defineTool({
    name: "virtual_network_gateway_connections_update_tags",
    description: "Updates the tags of a virtual network gateway connection.",
    method: "PATCH",
    path: CONNECTION,
    operationId: "VirtualNetworkGatewayConnections_UpdateTags",
    schema: connectionScopeSchema.merge(z.object({ body: tagsObjectSchema }).strict()),
    run: (client, args) => client.updateConnectionTags(connectionOf(args), args.body),
  }),
  defineTool({
    name: "virtual_network_gateway_connections_create_or_update",
    description: "Creates or updates a virtual network gateway connection in the specified resource group.",
    method: "PUT",
    path: CONNECTION,
    operationId: "VirtualNetworkGatewayConnections_CreateOrUpdate",
    schema: connectionScopeSchema.merge(z.object({ body: virtualNetworkGatewayConnectionSchema }).strict()),
    run: (client, args) => client.createOrUpdateConnection(connectionOf(args), args.body),
  }),
  defineTool({
    name: "virtual_network_gateway_connections_get_shared_key",
    description: "Retrieves the shared key of a virtual network gateway connection.",
    method: "GET",
    path: `${CONNECTION}/sharedkey`,
    operationId: "VirtualNetworkGatewayConnections_GetSharedKey",
    schema: connectionScopeSchema,
    run: (client, args) => client.getConnectionSharedKey(connectionOf(args)),
  }),
  defineTool({
    name: "virtual_network_gateway_connections_set_shared_key",
    description: "Sets the shared key of a virtual network gateway connection.",
    method: "PUT",
    path: `${CONNECTION}/sharedkey`,
    operationId: "VirtualNetworkGatewayConnections_SetSharedKey",
    schema: connectionScopeSchema.merge(z.object({ body: connectionSharedKeySchema }).strict()),
    run: (client, args) => client.setConnectionSharedKey(connectionOf(args), args.body),
  }),
  defineTool({
    name: "virtual_network_gateway_connections_reset_shared_key",
    description: "Resets the shared key of a virtual network gateway connection.",
    method: "POST",
    path: `${CONNECTION}/sharedkey/reset`,
    operationId: "VirtualNetworkGatewayConnections_ResetSharedKey",
    schema: connectionScopeSchema.merge(z.object({ body: connectionResetSharedKeySchema }).strict()),
    run: (client, args) => client.resetConnectionSharedKey(connectionOf(args), args.body),
  }),
  defineTool({
    name: "virtual_network_gateways_vpn_device_configuration_script",
    description: "Gets an XML representation of the VPN device configuration script.",
    method: "POST",
    path: `${CONNECTION}/vpndeviceconfigurationscript`,
    operationId: "VirtualNetworkGateways_VpnDeviceConfigurationScript",
    schema: connectionScopeSchema.merge(z.object({ body: vpnDeviceScriptParametersSchema }).strict()),
    run: (client, args) => client.vpnDeviceConfigurationScript(connectionOf(args), args.body),
  }),
  defineTool({
    name: "local_network_gateways_list",
    description: "Gets all the local network gateways in a resource group.",
    method: "GET",
    path: LOCAL_GATEWAYS,
    operationId: "LocalNetworkGateways_List",
    schema: scopeSchema,
    run: (client, args) => client.listLocalNetworkGateways(scopeOf(args)),
  }),
  defineTool({
    name: "local_network_gateways_delete",
    description: "Deletes the specified local network gateway.",
    method: "DELETE",
    path: LOCAL_GATEWAY,
    operationId: "LocalNetworkGateways_Delete",
    schema: localNetworkGatewayScopeSchema,
    run: (client, args) => client.deleteLocalNetworkGateway(localGatewayOf(args)),
  }),
  defineTool({
    name: "local_network_gateways_get",
    description: "Gets the specified local network gateway in a resource group.",
    method: "GET",
    path: LOCAL_GATEWAY,
    operationId: "LocalNetworkGateways_Get",
    schema: localNetworkGatewayScopeSchema,
    run: (client, args) => client.getLocalNetworkGateway(localGatewayOf(args)),
  }),
  defineTool({
    name: "local_network_gateways_update_tags",
    description: "Updates the tags of a local network gateway.",
    method: "PATCH",
    path: LOCAL_GATEWAY,
    operationId: "LocalNetworkGateways_UpdateTags",
    schema: localNetworkGatewayScopeSchema.merge(z.object({ body: tagsObjectSchema }).strict()),
    run: (client, args) => client.updateLocalNetworkGatewayTags(localGatewayOf(args), args.body),
  }),
  defineTool({
    name: "local_network_gateways_create_or_update",
    description: "Creates or updates a local network gateway in the specified resource group.",
    method: "PUT",
    path: LOCAL_GATEWAY,
    operationId: "LocalNetworkGateways_CreateOrUpdate",
    schema: localNetworkGatewayScopeSchema.merge(z.object({ body: localNetworkGatewaySchema }).strict()),
    run: (client, args) => client.createOrUpdateLocalNetworkGateway(localGatewayOf(args), args.body),
  }),
  defineTool({
    name: "virtual_network_gateways_list",
    description: "Gets all virtual network gateways in a resource group.",
    method: "GET",
    path: GATEWAYS,
    operationId: "VirtualNetworkGateways_List",
    schema: scopeSchema,
    run: (client, args) => client.listVirtualNetworkGateways(scopeOf(args)),
  }),
  defineTool({
    name: "virtual_network_gateways_delete",
    description: "Deletes the specified virtual network gateway.",
    method: "DELETE",
    path: GATEWAY,
    operationId: "VirtualNetworkGateways_Delete",
    schema: virtualNetworkGatewayScopeSchema,
    run: (client, args) => client.deleteVirtualNetworkGateway(gatewayOf(args)),
  }),
  defineTool({
    name: "virtual_network_gateways_get",
    description: "Gets the specified virtual network gateway by resource group.",
    method: "GET",
    path: GATEWAY,
    operationId: "VirtualNetworkGateways_Get",
    schema: virtualNetworkGatewayScopeSchema,
    run: (client, args) => client.getVirtualNetworkGateway(gatewayOf(args)),
  }),
  defineTool({
    name: "virtual_network_gateways_update_tags",
    description: "Updates the tags of a virtual network gateway.",
    method: "PATCH",
    path: GATEWAY,
    operationId: "VirtualNetworkGateways_UpdateTags",
    schema: virtualNetworkGatewayScopeSchema.merge(z.object({ body: tagsObjectSchema }).strict()),
    run: (client, args) => client.updateVirtualNetworkGatewayTags(gatewayOf(args), args.body),
  }),
  defineTool({
    name: "virtual_network_gateways_create_or_update",
    description: "Creates or updates a virtual network gateway in the specified resource group.",
    method: "PUT",
    path: GATEWAY,
    operationId: "VirtualNetworkGateways_CreateOrUpdate",
    schema: virtualNetworkGatewayScopeSchema.merge(z.object({ body: virtualNetworkGatewaySchema }).strict()),
    run: (client, args) => client.createOrUpdateVirtualNetworkGateway(gatewayOf(args), args.body),
  }),
  defineTool({
    name: "virtual_network_gateways_list_connections",
    description: "Gets all the connections in a virtual network gateway.",
    method: "GET",
    path: `${GATEWAY}/connections`,
    operationId: "VirtualNetworkGateways_ListConnections",
    schema: virtualNetworkGatewayScopeSchema,
    run: (client, args) => client.listGatewayConnections(gatewayOf(args)),
  }),
  defineTool({
    name: "virtual_network_gateways_generate_vpn_client_package",
    description: "Generates a VPN client package for a P2S client of the virtual network gateway.",
    method: "POST",
    path: `${GATEWAY}/generatevpnclientpackage`,
    operationId: "VirtualNetworkGateways_Generatevpnclientpackage",
    schema: virtualNetworkGatewayScopeSchema.merge(z.object({ body: vpnClientParametersSchema }).strict()),
    run: (client, args) => client.generateVpnClientPackage(gatewayOf(args), args.body),
  }),
  defineTool({
    name: "virtual_network_gateways_generate_vpn_profile",
    description: "Generates a VPN profile for a P2S client of the virtual network gateway.",
    method: "POST",
    path: `${GATEWAY}/generatevpnprofile`,
    operationId: "VirtualNetworkGateways_GenerateVpnProfile",
    schema: virtualNetworkGatewayScopeSchema.merge(z.object({ body: vpnClientParametersSchema }).strict()),
    run: (client, args) => client.generateVpnProfile(gatewayOf(args), args.body),
  }),
  defineTool({
    name: "virtual_network_gateways_get_advertised_routes",
    description: "Retrieves the routes the virtual network gateway is advertising to a peer.",
    method: "POST",
    path: `${GATEWAY}/getAdvertisedRoutes`,
    operationId: "VirtualNetworkGateways_GetAdvertisedRoutes",
    schema: virtualNetworkGatewayScopeSchema.merge(z.object({ peer: z.string().min(1) }).strict()),
    run: (client, args) => client.getAdvertisedRoutes(gatewayOf(args), { peer: args.peer }),
  }),
  defineTool({
    name: "virtual_network_gateways_get_bgp_peer_status",
    description: "Retrieves the status of all BGP peers of the virtual network gateway.",
    method: "POST",
    path: `${GATEWAY}/getBgpPeerStatus`,
    operationId: "VirtualNetworkGateways_GetBgpPeerStatus",
    schema: virtualNetworkGatewayScopeSchema.merge(z.object({ peer: z.string().optional() }).strict()),
    run: (client, args) => client.getBgpPeerStatus(gatewayOf(args), { peer: args.peer }),
  }),
  defineTool({
    name: "virtual_network_gateways_get_learned_routes",
    description: "Retrieves the routes the virtual network gateway has learned, including BGP routes.",
    method: "POST",
    path: `${GATEWAY}/getLearnedRoutes`,
    operationId: "VirtualNetworkGateways_GetLearnedRoutes",
    schema: virtualNetworkGatewayScopeSchema,
    run: (client, args) => client.getLearnedRoutes(gatewayOf(args)),
  }),
  defineTool({
    name: "virtual_network_gateways_get_vpnclient_ipsec_parameters",
    description: "Retrieves the VPN client IPsec policy for a P2S client of the virtual network gateway.",
    method: "POST",
    path: `${GATEWAY}/getvpnclientipsecparameters`,
    operationId: "VirtualNetworkGateways_GetVpnclientIpsecParameters",
    schema: virtualNetworkGatewayScopeSchema,
    run: (client, args) => client.getVpnClientIpsecParameters(gatewayOf(args)),
  }),
  defineTool({
    name: "virtual_network_gateways_get_vpn_profile_package_url",
    description: "Gets a pre-generated VPN profile package URL for a P2S client of the gateway.",
    method: "POST",
    path: `${GATEWAY}/getvpnprofilepackageurl`,
    operationId: "VirtualNetworkGateways_GetVpnProfilePackageUrl",
    schema: virtualNetworkGatewayScopeSchema,
    run: (client, args) => client.getVpnProfilePackageUrl(gatewayOf(args)),
  }),
  defineTool({
    name: "virtual_network_gateways_reset",
    description: "Resets the primary of the virtual network gateway in the specified resource group.",
    method: "POST",
    path: `${GATEWAY}/reset`,
    operationId: "VirtualNetworkGateways_Reset",
    schema: virtualNetworkGatewayScopeSchema.merge(z.object({ gatewayVip: z.string().optional() }).strict()),
    run: (client, args) => client.resetVirtualNetworkGateway(gatewayOf(args), { gatewayVip: args.gatewayVip }),
  }),
  defineTool({
    name: "virtual_network_gateways_reset_vpn_client_shared_key",
    description: "Resets the VPN client shared key of the virtual network gateway.",
    method: "POST",
    path: `${GATEWAY}/resetvpnclientsharedkey`,
    operationId: "VirtualNetworkGateways_ResetVpnClientSharedKey",
    schema: virtualNetworkGatewayScopeSchema,
    run: (client, args) => client.resetVpnClientSharedKey(gatewayOf(args)),
  }),
  defineTool({
    name: "virtual_network_gateways_set_vpnclient_ipsec_parameters",
    description: "Sets the VPN client IPsec policy for a P2S client of the virtual network gateway.",
    method: "POST",
    path: `${GATEWAY}/setvpnclientipsecparameters`,
    operationId: "VirtualNetworkGateways_SetVpnclientIpsecParameters",
    schema: virtualNetworkGatewayScopeSchema.merge(z.object({ body: vpnClientIpsecParametersSchema }).strict()),
    run: (client, args) => client.setVpnClientIpsecParameters(gatewayOf(args), args.body),
  }),
  defineTool({
    name: "virtual_network_gateways_supported_vpn_devices",
    description: "Gets an XML representation of the supported VPN devices for the gateway.",
    method: "POST",
    path: `${GATEWAY}/supportedvpndevices`,
    operationId: "VirtualNetworkGateways_SupportedVpnDevices",
    schema: virtualNetworkGatewayScopeSchema,
    run: (client, args) => client.supportedVpnDevices(gatewayOf(args)),
  }),
];

/** Look up a tool by its MCP name. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Validate tool arguments and run the matching handler. */
export async function callTool(client: NetworkClient, name: string, args: unknown): Promise<unknown> {
  const tool = findTool(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(client, args);
}

/** A minimal MCP server facade bound to one SDK client. */
export interface McpServer {
  readonly tools: readonly McpTool[];
  callTool(name: string, args: unknown): Promise<unknown>;
}

/** Create an MCP server bound to the given client (or a default one). */
export function createMcpServer(client: NetworkClient = new NetworkClientImpl()): McpServer {
  return {
    tools: MCP_TOOLS,
    callTool: (name, args) => callTool(client, name, args),
  };
}
