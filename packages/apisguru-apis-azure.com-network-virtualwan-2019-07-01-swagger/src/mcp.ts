import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type GetVpnSitesConfigurationRequest,
  type P2SVpnGateway,
  type P2SVpnProfileParameters,
  type P2SVpnServerConfiguration,
  type TagsObject,
  type VirtualHub,
  type VirtualWAN,
  type VpnConnection,
  type VpnGateway,
  type VpnSite,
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

/** Semantic MCP server exposing every operation of the Azure VirtualWAN API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-virtualwan-2019-07-01-swagger";
const SERVER_VERSION = "0.0.1";

const SUB = "/subscriptions/{subscriptionId}";
const RG = `${SUB}/resourceGroups/{resourceGroupName}`;
const NET = `${RG}/providers/Microsoft.Network`;
const SUB_NET = `${SUB}/providers/Microsoft.Network`;
const P2S = `${NET}/p2svpnGateways`;
const HUB = `${NET}/virtualHubs`;
const WAN = `${NET}/virtualWans`;
const VPN_GW = `${NET}/vpnGateways`;
const VPN_SITE = `${NET}/vpnSites`;

const subscriptionId = z
  .string()
  .min(1)
  .optional()
  .describe("The subscription credentials which uniquely identify the Microsoft Azure subscription");

const resourceGroupName = z.string().min(1).describe("The resource group name");

const gatewayName = z.string().min(1).describe("The name of the gateway");

const virtualHubName = z.string().min(1).describe("The name of the VirtualHub");

const connectionName = z.string().min(1).describe("The name of the vpn connection");

const linkConnectionName = z.string().min(1).describe("The name of the vpn site link connection");

const virtualWANName = z.string().min(1).describe("The name of the VirtualWAN");

const virtualWanName = z.string().min(1).describe("The name of the VirtualWan");

const p2SVpnServerConfigurationName = z
  .string()
  .min(1)
  .describe("The name of the P2SVpnServerConfiguration");

const vpnSiteName = z.string().min(1).describe("The name of the VpnSite");

const vpnSiteLinkName = z.string().min(1).describe("The name of the VpnSiteLink");

const subResource = z
  .object({ id: z.string().optional().describe("Resource ID") })
  .strict()
  .describe("Reference to another subresource");

const addressSpace = z
  .object({ addressPrefixes: z.array(z.string()).optional() })
  .strict()
  .describe("AddressSpace contains an array of IP address ranges");

const tags = z.record(z.string()).describe("Resource tags");

const tagsObject = z.object({ tags: tags.optional() }).strict().describe("Tags object for patch operations");

const bgpSettings = z
  .object({
    asn: z.number().int().optional(),
    bgpPeeringAddress: z.string().optional(),
    peerWeight: z.number().int().optional(),
  })
  .strict();

const ipsecPolicy = z
  .object({
    saLifeTimeSeconds: z.number().int(),
    saDataSizeKilobytes: z.number().int(),
    ipsecEncryption: z.string(),
    ipsecIntegrity: z.string(),
    ikeEncryption: z.string(),
    ikeIntegrity: z.string(),
    dhGroup: z.string(),
    pfsGroup: z.string(),
  })
  .strict();

const hubConnectionProperties = z
  .object({
    allowHubToRemoteVnetTransit: z.boolean().optional(),
    allowRemoteVnetToUseHubVnetGateways: z.boolean().optional(),
    enableInternetSecurity: z.boolean().optional(),
    remoteVirtualNetwork: subResource.optional(),
  })
  .strict();

const hubConnectionBody = z
  .object({
    name: z.string().optional(),
    properties: hubConnectionProperties.optional(),
  })
  .strict();

const p2sGatewayProperties = z
  .object({
    customRoutes: addressSpace.optional(),
    p2SVpnServerConfiguration: subResource.optional(),
    virtualHub: subResource.optional(),
    vpnClientAddressPool: addressSpace.optional(),
    vpnGatewayScaleUnit: z.number().int().optional(),
  })
  .strict();

const p2sGatewayBody = z
  .object({
    location: z.string().min(1),
    tags: tags.optional(),
    properties: p2sGatewayProperties.optional(),
  })
  .strict();

const virtualHubProperties = z
  .object({
    addressPrefix: z.string().optional(),
    expressRouteGateway: subResource.optional(),
    p2SVpnGateway: subResource.optional(),
    routeTable: z
      .object({
        routes: z
          .array(
            z
              .object({
                addressPrefixes: z.array(z.string()).optional(),
                nextHopIpAddress: z.string().optional(),
              })
              .strict()
          )
          .optional(),
      })
      .strict()
      .optional(),
    virtualNetworkConnections: z.array(hubConnectionBody).optional(),
    virtualWan: subResource.optional(),
    vpnGateway: subResource.optional(),
  })
  .strict();

const virtualHubBody = z
  .object({
    location: z.string().min(1),
    tags: tags.optional(),
    properties: virtualHubProperties.optional(),
  })
  .strict();

const virtualWanProperties = z
  .object({
    allowBranchToBranchTraffic: z.boolean().optional(),
    allowVnetToVnetTraffic: z.boolean().optional(),
    disableVpnEncryption: z.boolean().optional(),
    office365LocalBreakoutCategory: z.string().optional(),
    securityProviderName: z.string().optional(),
    virtualHubs: z.array(subResource).optional(),
    vpnSites: z.array(subResource).optional(),
  })
  .strict();

const virtualWanBody = z
  .object({
    location: z.string().min(1),
    tags: tags.optional(),
    properties: virtualWanProperties.optional(),
  })
  .strict();

const vpnConnectionProperties = z
  .object({
    connectionBandwidth: z.number().int().optional(),
    enableBgp: z.boolean().optional(),
    enableInternetSecurity: z.boolean().optional(),
    enableRateLimiting: z.boolean().optional(),
    ipsecPolicies: z.array(ipsecPolicy).optional(),
    remoteVpnSite: subResource.optional(),
    routingWeight: z.number().int().optional(),
    sharedKey: z.string().optional(),
    useLocalAzureIpAddress: z.boolean().optional(),
    usePolicyBasedTrafficSelectors: z.boolean().optional(),
    vpnConnectionProtocolType: z.enum(["IKEv2", "IKEv1"]).optional(),
  })
  .strict();

const vpnConnectionBody = z
  .object({
    name: z.string().optional(),
    properties: vpnConnectionProperties.optional(),
  })
  .strict();

const vpnGatewayProperties = z
  .object({
    bgpSettings: bgpSettings.optional(),
    connections: z.array(vpnConnectionBody).optional(),
    virtualHub: subResource.optional(),
    vpnGatewayScaleUnit: z.number().int().optional(),
  })
  .strict();

const vpnGatewayBody = z
  .object({
    location: z.string().min(1),
    tags: tags.optional(),
    properties: vpnGatewayProperties.optional(),
  })
  .strict();

const deviceProperties = z
  .object({
    deviceModel: z.string().optional(),
    deviceVendor: z.string().optional(),
    linkSpeedInMbps: z.number().int().optional(),
  })
  .strict();

const vpnSiteLinkBody = z
  .object({
    name: z.string().optional(),
    properties: z
      .object({
        bgpProperties: z
          .object({ asn: z.number().int().optional(), bgpPeeringAddress: z.string().optional() })
          .strict()
          .optional(),
        ipAddress: z.string().optional(),
        linkProperties: z
          .object({ linkProviderName: z.string().optional(), linkSpeedInMbps: z.number().int().optional() })
          .strict()
          .optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const vpnSiteBody = z
  .object({
    location: z.string().min(1),
    tags: tags.optional(),
    properties: z
      .object({
        addressSpace: addressSpace.optional(),
        bgpProperties: bgpSettings.optional(),
        deviceProperties: deviceProperties.optional(),
        ipAddress: z.string().optional(),
        isSecuritySite: z.boolean().optional(),
        siteKey: z.string().optional(),
        virtualWan: subResource.optional(),
        vpnSiteLinks: z.array(vpnSiteLinkBody).optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const certificateProperties = z
  .object({
    publicCertData: z.string().optional(),
    thumbprint: z.string().optional(),
  })
  .strict();

const p2sServerConfigurationBody = z
  .object({
    name: z.string().optional(),
    properties: z
      .object({
        p2SVpnServerConfigRadiusClientRootCertificates: z
          .array(z.object({ name: z.string().optional(), properties: certificateProperties.optional() }).strict())
          .optional(),
        p2SVpnServerConfigRadiusServerRootCertificates: z
          .array(z.object({ name: z.string().optional(), properties: certificateProperties.optional() }).strict())
          .optional(),
        p2SVpnServerConfigVpnClientRevokedCertificates: z
          .array(z.object({ name: z.string().optional(), properties: certificateProperties.optional() }).strict())
          .optional(),
        p2SVpnServerConfigVpnClientRootCertificates: z
          .array(z.object({ name: z.string().optional(), properties: certificateProperties.optional() }).strict())
          .optional(),
        radiusServerAddress: z.string().optional(),
        radiusServerSecret: z.string().optional(),
        vpnClientIpsecPolicies: z.array(ipsecPolicy).optional(),
        vpnProtocols: z.array(z.enum(["IkeV2", "OpenVPN"])).optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const p2sProfileParameters = z
  .object({ authenticationMethod: z.enum(["EAPTLS", "EAPMSCHAPv2"]).optional() })
  .strict();

const vpnSitesConfigurationRequest = z
  .object({
    outputBlobSasUrl: z.string().min(1).describe("The sas-url to download the configurations for vpn-sites"),
    vpnSites: z.array(z.string()).optional().describe("List of resource-ids of the vpn-sites"),
  })
  .strict();

const rgScoped = z.object({ subscriptionId, resourceGroupName }).strict();
const gatewayScoped = z.object({ subscriptionId, resourceGroupName, gatewayName }).strict();
const hubScoped = z.object({ subscriptionId, resourceGroupName, virtualHubName }).strict();
const wanScoped = z.object({ subscriptionId, resourceGroupName, virtualWANName }).strict();
const virtualWanScoped = z.object({ subscriptionId, resourceGroupName, virtualWanName }).strict();
const p2sConfigScoped = z
  .object({ subscriptionId, resourceGroupName, virtualWanName, p2SVpnServerConfigurationName })
  .strict();
const siteScoped = z.object({ subscriptionId, resourceGroupName, vpnSiteName }).strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? { ok: true });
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

function defineTool<Schema extends z.ZodTypeAny>(
  config: {
    readonly name: string;
    readonly description: string;
    readonly method: string;
    readonly path: string;
    readonly operationId: string;
    readonly inputSchema: Schema;
  },
  execute: (parsed: z.infer<Schema>) => Promise<unknown>
): McpTool<Schema> {
  return {
    name: config.name,
    description: config.description,
    method: config.method,
    path: config.path,
    operationId: config.operationId,
    inputSchema: config.inputSchema,
    handler: (input) => run(config.inputSchema, input, execute),
  };
}

const OPTIONS = (parsed: { subscriptionId?: string }): { subscriptionId?: string } => ({
  subscriptionId: parsed.subscriptionId,
});

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    defineTool(
      {
        name: "p2s_vpn_gateways_list",
        description: "Lists all the P2SVpnGateways in a subscription.",
        method: "GET",
        path: `${SUB_NET}/p2svpnGateways`,
        operationId: "P2sVpnGateways_List",
        inputSchema: z.object({ subscriptionId }).strict(),
      },
      async (parsed) => client.p2sVpnGatewaysList(OPTIONS(parsed))
    ),
    defineTool(
      {
        name: "virtual_hubs_list",
        description: "Lists all the VirtualHubs in a subscription.",
        method: "GET",
        path: `${SUB_NET}/virtualHubs`,
        operationId: "VirtualHubs_List",
        inputSchema: z.object({ subscriptionId }).strict(),
      },
      async (parsed) => client.virtualHubsList(OPTIONS(parsed))
    ),
    defineTool(
      {
        name: "virtual_wans_list",
        description: "Lists all the VirtualWANs in a subscription.",
        method: "GET",
        path: `${SUB_NET}/virtualWans`,
        operationId: "VirtualWans_List",
        inputSchema: z.object({ subscriptionId }).strict(),
      },
      async (parsed) => client.virtualWansList(OPTIONS(parsed))
    ),
    defineTool(
      {
        name: "vpn_gateways_list",
        description: "Lists all the VpnGateways in a subscription.",
        method: "GET",
        path: `${SUB_NET}/vpnGateways`,
        operationId: "VpnGateways_List",
        inputSchema: z.object({ subscriptionId }).strict(),
      },
      async (parsed) => client.vpnGatewaysList(OPTIONS(parsed))
    ),
    defineTool(
      {
        name: "vpn_sites_list",
        description: "Lists all the VpnSites in a subscription.",
        method: "GET",
        path: `${SUB_NET}/vpnSites`,
        operationId: "VpnSites_List",
        inputSchema: z.object({ subscriptionId }).strict(),
      },
      async (parsed) => client.vpnSitesList(OPTIONS(parsed))
    ),
    defineTool(
      {
        name: "p2s_vpn_gateways_list_by_resource_group",
        description: "Lists all the P2SVpnGateways in a resource group.",
        method: "GET",
        path: P2S,
        operationId: "P2sVpnGateways_ListByResourceGroup",
        inputSchema: rgScoped,
      },
      async (parsed) => client.p2sVpnGatewaysListByResourceGroup(parsed.resourceGroupName, OPTIONS(parsed))
    ),
    defineTool(
      {
        name: "p2s_vpn_gateways_delete",
        description: "Deletes a virtual wan p2s vpn gateway.",
        method: "DELETE",
        path: `${P2S}/{gatewayName}`,
        operationId: "P2sVpnGateways_Delete",
        inputSchema: gatewayScoped,
      },
      async (parsed) => {
        await client.p2sVpnGatewaysDelete(parsed.resourceGroupName, parsed.gatewayName, OPTIONS(parsed));
        return { ok: true };
      }
    ),
    defineTool(
      {
        name: "p2s_vpn_gateways_get",
        description: "Retrieves the details of a virtual wan p2s vpn gateway.",
        method: "GET",
        path: `${P2S}/{gatewayName}`,
        operationId: "P2sVpnGateways_Get",
        inputSchema: gatewayScoped,
      },
      async (parsed) => client.p2sVpnGatewaysGet(parsed.resourceGroupName, parsed.gatewayName, OPTIONS(parsed))
    ),
    defineTool(
      {
        name: "p2s_vpn_gateways_update_tags",
        description: "Updates virtual wan p2s vpn gateway tags.",
        method: "PATCH",
        path: `${P2S}/{gatewayName}`,
        operationId: "P2sVpnGateways_UpdateTags",
        inputSchema: gatewayScoped.extend({ body: tagsObject }).strict(),
      },
      async (parsed) =>
        client.p2sVpnGatewaysUpdateTags(
          parsed.resourceGroupName,
          parsed.gatewayName,
          parsed.body as TagsObject,
          OPTIONS(parsed)
        )
    ),
    defineTool(
      {
        name: "p2s_vpn_gateways_create_or_update",
        description: "Creates a virtual wan p2s vpn gateway if it doesn't exist else updates the existing gateway.",
        method: "PUT",
        path: `${P2S}/{gatewayName}`,
        operationId: "P2sVpnGateways_CreateOrUpdate",
        inputSchema: gatewayScoped.extend({ body: p2sGatewayBody }).strict(),
      },
      async (parsed) =>
        client.p2sVpnGatewaysCreateOrUpdate(
          parsed.resourceGroupName,
          parsed.gatewayName,
          parsed.body as P2SVpnGateway,
          OPTIONS(parsed)
        )
    ),
    defineTool(
      {
        name: "p2s_vpn_gateways_generate_vpn_profile",
        description: "Generates VPN profile for P2S client of the P2SVpnGateway in the specified resource group.",
        method: "POST",
        path: `${P2S}/{gatewayName}/generatevpnprofile`,
        operationId: "P2sVpnGateways_GenerateVpnProfile",
        inputSchema: gatewayScoped.extend({ body: p2sProfileParameters }).strict(),
      },
      async (parsed) =>
        client.p2sVpnGatewaysGenerateVpnProfile(
          parsed.resourceGroupName,
          parsed.gatewayName,
          parsed.body as P2SVpnProfileParameters,
          OPTIONS(parsed)
        )
    ),
    defineTool(
      {
        name: "p2s_vpn_gateways_get_p2s_vpn_connection_health",
        description: "Gets the connection health of P2S clients of the virtual wan P2SVpnGateway.",
        method: "POST",
        path: `${P2S}/{gatewayName}/getP2sVpnConnectionHealth`,
        operationId: "P2sVpnGateways_GetP2sVpnConnectionHealth",
        inputSchema: gatewayScoped,
      },
      async (parsed) =>
        client.p2sVpnGatewaysGetP2sVpnConnectionHealth(
          parsed.resourceGroupName,
          parsed.gatewayName,
          OPTIONS(parsed)
        )
    ),
    defineTool(
      {
        name: "virtual_hubs_list_by_resource_group",
        description: "Lists all the VirtualHubs in a resource group.",
        method: "GET",
        path: HUB,
        operationId: "VirtualHubs_ListByResourceGroup",
        inputSchema: rgScoped,
      },
      async (parsed) => client.virtualHubsListByResourceGroup(parsed.resourceGroupName, OPTIONS(parsed))
    ),
    defineTool(
      {
        name: "virtual_hubs_delete",
        description: "Deletes a VirtualHub.",
        method: "DELETE",
        path: `${HUB}/{virtualHubName}`,
        operationId: "VirtualHubs_Delete",
        inputSchema: hubScoped,
      },
      async (parsed) => {
        await client.virtualHubsDelete(parsed.resourceGroupName, parsed.virtualHubName, OPTIONS(parsed));
        return { ok: true };
      }
    ),
    defineTool(
      {
        name: "virtual_hubs_get",
        description: "Retrieves the details of a VirtualHub.",
        method: "GET",
        path: `${HUB}/{virtualHubName}`,
        operationId: "VirtualHubs_Get",
        inputSchema: hubScoped,
      },
      async (parsed) => client.virtualHubsGet(parsed.resourceGroupName, parsed.virtualHubName, OPTIONS(parsed))
    ),
    defineTool(
      {
        name: "virtual_hubs_update_tags",
        description: "Updates VirtualHub tags.",
        method: "PATCH",
        path: `${HUB}/{virtualHubName}`,
        operationId: "VirtualHubs_UpdateTags",
        inputSchema: hubScoped.extend({ body: tagsObject }).strict(),
      },
      async (parsed) =>
        client.virtualHubsUpdateTags(
          parsed.resourceGroupName,
          parsed.virtualHubName,
          parsed.body as TagsObject,
          OPTIONS(parsed)
        )
    ),
    defineTool(
      {
        name: "virtual_hubs_create_or_update",
        description: "Creates a VirtualHub resource if it doesn't exist else updates the existing VirtualHub.",
        method: "PUT",
        path: `${HUB}/{virtualHubName}`,
        operationId: "VirtualHubs_CreateOrUpdate",
        inputSchema: hubScoped.extend({ body: virtualHubBody }).strict(),
      },
      async (parsed) =>
        client.virtualHubsCreateOrUpdate(
          parsed.resourceGroupName,
          parsed.virtualHubName,
          parsed.body as VirtualHub,
          OPTIONS(parsed)
        )
    ),
    defineTool(
      {
        name: "hub_virtual_network_connections_list",
        description: "Retrieves the details of all HubVirtualNetworkConnections.",
        method: "GET",
        path: `${HUB}/{virtualHubName}/hubVirtualNetworkConnections`,
        operationId: "HubVirtualNetworkConnections_List",
        inputSchema: hubScoped,
      },
      async (parsed) =>
        client.hubVirtualNetworkConnectionsList(parsed.resourceGroupName, parsed.virtualHubName, OPTIONS(parsed))
    ),
    defineTool(
      {
        name: "hub_virtual_network_connections_get",
        description: "Retrieves the details of a HubVirtualNetworkConnection.",
        method: "GET",
        path: `${HUB}/{virtualHubName}/hubVirtualNetworkConnections/{connectionName}`,
        operationId: "HubVirtualNetworkConnections_Get",
        inputSchema: hubScoped.extend({ connectionName }).strict(),
      },
      async (parsed) =>
        client.hubVirtualNetworkConnectionsGet(
          parsed.resourceGroupName,
          parsed.virtualHubName,
          parsed.connectionName,
          OPTIONS(parsed)
        )
    ),
    defineTool(
      {
        name: "virtual_wans_list_by_resource_group",
        description: "Lists all the VirtualWANs in a resource group.",
        method: "GET",
        path: WAN,
        operationId: "VirtualWans_ListByResourceGroup",
        inputSchema: rgScoped,
      },
      async (parsed) => client.virtualWansListByResourceGroup(parsed.resourceGroupName, OPTIONS(parsed))
    ),
    defineTool(
      {
        name: "virtual_wans_delete",
        description: "Deletes a VirtualWAN.",
        method: "DELETE",
        path: `${WAN}/{VirtualWANName}`,
        operationId: "VirtualWans_Delete",
        inputSchema: wanScoped,
      },
      async (parsed) => {
        await client.virtualWansDelete(parsed.resourceGroupName, parsed.virtualWANName, OPTIONS(parsed));
        return { ok: true };
      }
    ),
    defineTool(
      {
        name: "virtual_wans_get",
        description: "Retrieves the details of a VirtualWAN.",
        method: "GET",
        path: `${WAN}/{VirtualWANName}`,
        operationId: "VirtualWans_Get",
        inputSchema: wanScoped,
      },
      async (parsed) => client.virtualWansGet(parsed.resourceGroupName, parsed.virtualWANName, OPTIONS(parsed))
    ),
    defineTool(
      {
        name: "virtual_wans_update_tags",
        description: "Updates a VirtualWAN tags.",
        method: "PATCH",
        path: `${WAN}/{VirtualWANName}`,
        operationId: "VirtualWans_UpdateTags",
        inputSchema: wanScoped.extend({ body: tagsObject }).strict(),
      },
      async (parsed) =>
        client.virtualWansUpdateTags(
          parsed.resourceGroupName,
          parsed.virtualWANName,
          parsed.body as TagsObject,
          OPTIONS(parsed)
        )
    ),
    defineTool(
      {
        name: "virtual_wans_create_or_update",
        description: "Creates a VirtualWAN resource if it doesn't exist else updates the existing VirtualWAN.",
        method: "PUT",
        path: `${WAN}/{VirtualWANName}`,
        operationId: "VirtualWans_CreateOrUpdate",
        inputSchema: wanScoped.extend({ body: virtualWanBody }).strict(),
      },
      async (parsed) =>
        client.virtualWansCreateOrUpdate(
          parsed.resourceGroupName,
          parsed.virtualWANName,
          parsed.body as VirtualWAN,
          OPTIONS(parsed)
        )
    ),
    defineTool(
      {
        name: "supported_security_providers",
        description: "Gives the supported security providers for the virtual wan.",
        method: "GET",
        path: `${WAN}/{virtualWANName}/supportedSecurityProviders`,
        operationId: "SupportedSecurityProviders",
        inputSchema: virtualWanScoped,
      },
      async (parsed) =>
        client.supportedSecurityProviders(parsed.resourceGroupName, parsed.virtualWanName, OPTIONS(parsed))
    ),
    defineTool(
      {
        name: "vpn_sites_configuration_download",
        description: "Gives the sas-url to download the configurations for vpn-sites in a resource group.",
        method: "POST",
        path: `${WAN}/{virtualWANName}/vpnConfiguration`,
        operationId: "VpnSitesConfiguration_Download",
        inputSchema: virtualWanScoped.extend({ body: vpnSitesConfigurationRequest }).strict(),
      },
      async (parsed) => {
        await client.vpnSitesConfigurationDownload(
          parsed.resourceGroupName,
          parsed.virtualWanName,
          parsed.body as GetVpnSitesConfigurationRequest,
          OPTIONS(parsed)
        );
        return { ok: true };
      }
    ),
    defineTool(
      {
        name: "p2s_vpn_server_configurations_list_by_virtual_wan",
        description: "Retrieves all P2SVpnServerConfigurations for a particular VirtualWan.",
        method: "GET",
        path: `${WAN}/{virtualWanName}/p2sVpnServerConfigurations`,
        operationId: "P2sVpnServerConfigurations_ListByVirtualWan",
        inputSchema: virtualWanScoped,
      },
      async (parsed) =>
        client.p2sVpnServerConfigurationsListByVirtualWan(
          parsed.resourceGroupName,
          parsed.virtualWanName,
          OPTIONS(parsed)
        )
    ),
    defineTool(
      {
        name: "p2s_vpn_server_configurations_delete",
        description: "Deletes a P2SVpnServerConfiguration.",
        method: "DELETE",
        path: `${WAN}/{virtualWanName}/p2sVpnServerConfigurations/{p2SVpnServerConfigurationName}`,
        operationId: "P2sVpnServerConfigurations_Delete",
        inputSchema: p2sConfigScoped,
      },
      async (parsed) => {
        await client.p2sVpnServerConfigurationsDelete(
          parsed.resourceGroupName,
          parsed.virtualWanName,
          parsed.p2SVpnServerConfigurationName,
          OPTIONS(parsed)
        );
        return { ok: true };
      }
    ),
    defineTool(
      {
        name: "p2s_vpn_server_configurations_get",
        description: "Retrieves the details of a P2SVpnServerConfiguration.",
        method: "GET",
        path: `${WAN}/{virtualWanName}/p2sVpnServerConfigurations/{p2SVpnServerConfigurationName}`,
        operationId: "P2sVpnServerConfigurations_Get",
        inputSchema: p2sConfigScoped,
      },
      async (parsed) =>
        client.p2sVpnServerConfigurationsGet(
          parsed.resourceGroupName,
          parsed.virtualWanName,
          parsed.p2SVpnServerConfigurationName,
          OPTIONS(parsed)
        )
    ),
    defineTool(
      {
        name: "p2s_vpn_server_configurations_create_or_update",
        description:
          "Creates a P2SVpnServerConfiguration to associate with a VirtualWan if it doesn't exist else updates the existing one.",
        method: "PUT",
        path: `${WAN}/{virtualWanName}/p2sVpnServerConfigurations/{p2SVpnServerConfigurationName}`,
        operationId: "P2sVpnServerConfigurations_CreateOrUpdate",
        inputSchema: p2sConfigScoped.extend({ body: p2sServerConfigurationBody }).strict(),
      },
      async (parsed) =>
        client.p2sVpnServerConfigurationsCreateOrUpdate(
          parsed.resourceGroupName,
          parsed.virtualWanName,
          parsed.p2SVpnServerConfigurationName,
          parsed.body as P2SVpnServerConfiguration,
          OPTIONS(parsed)
        )
    ),
    defineTool(
      {
        name: "vpn_gateways_list_by_resource_group",
        description: "Lists all the VpnGateways in a resource group.",
        method: "GET",
        path: VPN_GW,
        operationId: "VpnGateways_ListByResourceGroup",
        inputSchema: rgScoped,
      },
      async (parsed) => client.vpnGatewaysListByResourceGroup(parsed.resourceGroupName, OPTIONS(parsed))
    ),
    defineTool(
      {
        name: "vpn_gateways_delete",
        description: "Deletes a virtual wan vpn gateway.",
        method: "DELETE",
        path: `${VPN_GW}/{gatewayName}`,
        operationId: "VpnGateways_Delete",
        inputSchema: gatewayScoped,
      },
      async (parsed) => {
        await client.vpnGatewaysDelete(parsed.resourceGroupName, parsed.gatewayName, OPTIONS(parsed));
        return { ok: true };
      }
    ),
    defineTool(
      {
        name: "vpn_gateways_get",
        description: "Retrieves the details of a virtual wan vpn gateway.",
        method: "GET",
        path: `${VPN_GW}/{gatewayName}`,
        operationId: "VpnGateways_Get",
        inputSchema: gatewayScoped,
      },
      async (parsed) => client.vpnGatewaysGet(parsed.resourceGroupName, parsed.gatewayName, OPTIONS(parsed))
    ),
    defineTool(
      {
        name: "vpn_gateways_update_tags",
        description: "Updates virtual wan vpn gateway tags.",
        method: "PATCH",
        path: `${VPN_GW}/{gatewayName}`,
        operationId: "VpnGateways_UpdateTags",
        inputSchema: gatewayScoped.extend({ body: tagsObject }).strict(),
      },
      async (parsed) =>
        client.vpnGatewaysUpdateTags(
          parsed.resourceGroupName,
          parsed.gatewayName,
          parsed.body as TagsObject,
          OPTIONS(parsed)
        )
    ),
    defineTool(
      {
        name: "vpn_gateways_create_or_update",
        description: "Creates a virtual wan vpn gateway if it doesn't exist else updates the existing gateway.",
        method: "PUT",
        path: `${VPN_GW}/{gatewayName}`,
        operationId: "VpnGateways_CreateOrUpdate",
        inputSchema: gatewayScoped.extend({ body: vpnGatewayBody }).strict(),
      },
      async (parsed) =>
        client.vpnGatewaysCreateOrUpdate(
          parsed.resourceGroupName,
          parsed.gatewayName,
          parsed.body as VpnGateway,
          OPTIONS(parsed)
        )
    ),
    defineTool(
      {
        name: "vpn_gateways_reset",
        description: "Resets the primary of the vpn gateway in the specified resource group.",
        method: "POST",
        path: `${VPN_GW}/{gatewayName}/reset`,
        operationId: "VpnGateways_Reset",
        inputSchema: gatewayScoped,
      },
      async (parsed) => client.vpnGatewaysReset(parsed.resourceGroupName, parsed.gatewayName, OPTIONS(parsed))
    ),
    defineTool(
      {
        name: "vpn_connections_list_by_vpn_gateway",
        description: "Retrieves all vpn connections for a particular virtual wan vpn gateway.",
        method: "GET",
        path: `${VPN_GW}/{gatewayName}/vpnConnections`,
        operationId: "VpnConnections_ListByVpnGateway",
        inputSchema: gatewayScoped,
      },
      async (parsed) =>
        client.vpnConnectionsListByVpnGateway(parsed.resourceGroupName, parsed.gatewayName, OPTIONS(parsed))
    ),
    defineTool(
      {
        name: "vpn_connections_delete",
        description: "Deletes a vpn connection.",
        method: "DELETE",
        path: `${VPN_GW}/{gatewayName}/vpnConnections/{connectionName}`,
        operationId: "VpnConnections_Delete",
        inputSchema: gatewayScoped.extend({ connectionName }).strict(),
      },
      async (parsed) => {
        await client.vpnConnectionsDelete(
          parsed.resourceGroupName,
          parsed.gatewayName,
          parsed.connectionName,
          OPTIONS(parsed)
        );
        return { ok: true };
      }
    ),
    defineTool(
      {
        name: "vpn_connections_get",
        description: "Retrieves the details of a vpn connection.",
        method: "GET",
        path: `${VPN_GW}/{gatewayName}/vpnConnections/{connectionName}`,
        operationId: "VpnConnections_Get",
        inputSchema: gatewayScoped.extend({ connectionName }).strict(),
      },
      async (parsed) =>
        client.vpnConnectionsGet(
          parsed.resourceGroupName,
          parsed.gatewayName,
          parsed.connectionName,
          OPTIONS(parsed)
        )
    ),
    defineTool(
      {
        name: "vpn_connections_create_or_update",
        description: "Creates a vpn connection to a scalable vpn gateway if it doesn't exist else updates it.",
        method: "PUT",
        path: `${VPN_GW}/{gatewayName}/vpnConnections/{connectionName}`,
        operationId: "VpnConnections_CreateOrUpdate",
        inputSchema: gatewayScoped.extend({ connectionName, body: vpnConnectionBody }).strict(),
      },
      async (parsed) =>
        client.vpnConnectionsCreateOrUpdate(
          parsed.resourceGroupName,
          parsed.gatewayName,
          parsed.connectionName,
          parsed.body as VpnConnection,
          OPTIONS(parsed)
        )
    ),
    defineTool(
      {
        name: "vpn_link_connections_list_by_vpn_connection",
        description: "Retrieves all vpn site link connections for a particular virtual wan vpn gateway vpn connection.",
        method: "GET",
        path: `${VPN_GW}/{gatewayName}/vpnConnections/{connectionName}/vpnLinkConnections`,
        operationId: "VpnLinkConnections_ListByVpnConnection",
        inputSchema: gatewayScoped.extend({ connectionName }).strict(),
      },
      async (parsed) =>
        client.vpnLinkConnectionsListByVpnConnection(
          parsed.resourceGroupName,
          parsed.gatewayName,
          parsed.connectionName,
          OPTIONS(parsed)
        )
    ),
    defineTool(
      {
        name: "vpn_site_link_connections_get",
        description: "Retrieves the details of a vpn site link connection.",
        method: "GET",
        path: `${VPN_GW}/{gatewayName}/vpnConnections/{connectionName}/vpnLinkConnections/{linkConnectionName}`,
        operationId: "VpnSiteLinkConnections_Get",
        inputSchema: gatewayScoped.extend({ connectionName, linkConnectionName }).strict(),
      },
      async (parsed) =>
        client.vpnSiteLinkConnectionsGet(
          parsed.resourceGroupName,
          parsed.gatewayName,
          parsed.connectionName,
          parsed.linkConnectionName,
          OPTIONS(parsed)
        )
    ),
    defineTool(
      {
        name: "vpn_sites_list_by_resource_group",
        description: "Lists all the vpnSites in a resource group.",
        method: "GET",
        path: VPN_SITE,
        operationId: "VpnSites_ListByResourceGroup",
        inputSchema: rgScoped,
      },
      async (parsed) => client.vpnSitesListByResourceGroup(parsed.resourceGroupName, OPTIONS(parsed))
    ),
    defineTool(
      {
        name: "vpn_sites_delete",
        description: "Deletes a VpnSite.",
        method: "DELETE",
        path: `${VPN_SITE}/{vpnSiteName}`,
        operationId: "VpnSites_Delete",
        inputSchema: siteScoped,
      },
      async (parsed) => {
        await client.vpnSitesDelete(parsed.resourceGroupName, parsed.vpnSiteName, OPTIONS(parsed));
        return { ok: true };
      }
    ),
    defineTool(
      {
        name: "vpn_sites_get",
        description: "Retrieves the details of a VPN site.",
        method: "GET",
        path: `${VPN_SITE}/{vpnSiteName}`,
        operationId: "VpnSites_Get",
        inputSchema: siteScoped,
      },
      async (parsed) => client.vpnSitesGet(parsed.resourceGroupName, parsed.vpnSiteName, OPTIONS(parsed))
    ),
    defineTool(
      {
        name: "vpn_sites_update_tags",
        description: "Updates VpnSite tags.",
        method: "PATCH",
        path: `${VPN_SITE}/{vpnSiteName}`,
        operationId: "VpnSites_UpdateTags",
        inputSchema: siteScoped.extend({ body: tagsObject }).strict(),
      },
      async (parsed) =>
        client.vpnSitesUpdateTags(
          parsed.resourceGroupName,
          parsed.vpnSiteName,
          parsed.body as TagsObject,
          OPTIONS(parsed)
        )
    ),
    defineTool(
      {
        name: "vpn_sites_create_or_update",
        description: "Creates a VpnSite resource if it doesn't exist else updates the existing VpnSite.",
        method: "PUT",
        path: `${VPN_SITE}/{vpnSiteName}`,
        operationId: "VpnSites_CreateOrUpdate",
        inputSchema: siteScoped.extend({ body: vpnSiteBody }).strict(),
      },
      async (parsed) =>
        client.vpnSitesCreateOrUpdate(
          parsed.resourceGroupName,
          parsed.vpnSiteName,
          parsed.body as VpnSite,
          OPTIONS(parsed)
        )
    ),
    defineTool(
      {
        name: "vpn_site_links_list_by_vpn_site",
        description: "Lists all the vpnSiteLinks in a resource group for a vpn site.",
        method: "GET",
        path: `${VPN_SITE}/{vpnSiteName}/vpnSiteLinks`,
        operationId: "VpnSiteLinks_ListByVpnSite",
        inputSchema: siteScoped,
      },
      async (parsed) => client.vpnSiteLinksListByVpnSite(parsed.resourceGroupName, parsed.vpnSiteName, OPTIONS(parsed))
    ),
    defineTool(
      {
        name: "vpn_site_links_get",
        description: "Retrieves the details of a VPN site link.",
        method: "GET",
        path: `${VPN_SITE}/{vpnSiteName}/vpnSiteLinks/{vpnSiteLinkName}`,
        operationId: "VpnSiteLinks_Get",
        inputSchema: siteScoped.extend({ vpnSiteLinkName }).strict(),
      },
      async (parsed) =>
        client.vpnSiteLinksGet(
          parsed.resourceGroupName,
          parsed.vpnSiteName,
          parsed.vpnSiteLinkName,
          OPTIONS(parsed)
        )
    ),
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
