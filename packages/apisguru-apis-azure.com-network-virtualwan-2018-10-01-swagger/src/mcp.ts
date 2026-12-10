import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type GetVpnSitesConfigurationRequest,
  type HubVirtualNetworkConnection,
  type ListHubVirtualNetworkConnectionsResult,
  type ListP2SVpnGatewaysResult,
  type ListP2SVpnServerConfigurationsResult,
  type ListVirtualHubsResult,
  type ListVirtualWANsResult,
  type ListVpnConnectionsResult,
  type ListVpnGatewaysResult,
  type ListVpnSitesResult,
  type P2SVpnGateway,
  type P2SVpnProfileParameters,
  type P2SVpnServerConfiguration,
  type TagsObject,
  type VirtualHub,
  type VirtualWAN,
  type VirtualWanSecurityProviders,
  type VpnConnection,
  type VpnGateway,
  type VpnProfileResponse,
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

/** Semantic MCP server exposing every operation of the VirtualWAN API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-virtualwan-2018-10-01-swagger";
const SERVER_VERSION = "0.0.1";

const SUB = "/subscriptions/{subscriptionId}";
const RG = `${SUB}/resourceGroups/{resourceGroupName}`;
const NET = `${RG}/providers/Microsoft.Network`;
const NET_SUB = `${SUB}/providers/Microsoft.Network`;

const P2S_LIST = `${NET}/p2svpnGateways`;
const P2S_ONE = `${P2S_LIST}/{gatewayName}`;
const HUBS = `${NET}/virtualHubs`;
const HUB_ONE = `${HUBS}/{virtualHubName}`;
const WANS = `${NET}/virtualWans`;
const WAN_ONE = `${WANS}/{VirtualWANName}`;
const WAN_UPPER = `${WANS}/{virtualWANName}`;
const WAN_LOWER = `${WANS}/{virtualWanName}`;
const P2S_SERVER_ONE = `${WAN_LOWER}/p2sVpnServerConfigurations/{p2SVpnServerConfigurationName}`;
const VPN_GATEWAYS = `${NET}/vpnGateways`;
const VPN_GATEWAY_ONE = `${VPN_GATEWAYS}/{gatewayName}`;
const VPN_CONNECTIONS = `${VPN_GATEWAY_ONE}/vpnConnections`;
const VPN_CONNECTION_ONE = `${VPN_CONNECTIONS}/{connectionName}`;
const VPN_SITES = `${NET}/vpnSites`;
const VPN_SITE_ONE = `${VPN_SITES}/{vpnSiteName}`;

const subscriptionId = z
  .string()
  .min(1)
  .describe("Subscription credentials which uniquely identify the Microsoft Azure subscription.");
const resourceGroupName = z.string().min(1).describe("The name of the resource group.");
const apiVersion = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version query parameter, e.g. 2018-10-01.");

const subScope = z.object({ subscriptionId, apiVersion }).strict();
const rgScope = z.object({ subscriptionId, resourceGroupName, apiVersion }).strict();
const gatewayScope = rgScope.extend({ gatewayName: z.string().min(1).describe("The name of the gateway.") }).strict();
const hubScope = rgScope
  .extend({ virtualHubName: z.string().min(1).describe("The name of the VirtualHub.") })
  .strict();
const hubConnectionScope = hubScope
  .extend({ connectionName: z.string().min(1).describe("The name of the hub virtual network connection.") })
  .strict();
const wanUpperScope = rgScope
  .extend({ virtualWANName: z.string().min(1).describe("The name of the VirtualWAN.") })
  .strict();
const wanLowerScope = rgScope
  .extend({ virtualWanName: z.string().min(1).describe("The name of the VirtualWan.") })
  .strict();
const wanNameScope = rgScope
  .extend({ VirtualWANName: z.string().min(1).describe("The name of the VirtualWAN.") })
  .strict();
const p2sServerScope = wanLowerScope
  .extend({
    p2SVpnServerConfigurationName: z.string().min(1).describe("The name of the P2SVpnServerConfiguration."),
  })
  .strict();
const connectionScope = gatewayScope
  .extend({ connectionName: z.string().min(1).describe("The name of the vpn connection.") })
  .strict();
const siteScope = rgScope
  .extend({ vpnSiteName: z.string().min(1).describe("The name of the VpnSite.") })
  .strict();

const tagsBody = z
  .object({ tags: z.record(z.string()).optional().describe("Resource tags.") })
  .strict()
  .describe("Tags object for patch operations.");

const p2sGatewayBody = z.record(z.unknown()).describe("Parameters supplied to create or update a P2SVpnGateway.");
const virtualHubBody = z.record(z.unknown()).describe("Parameters supplied to create or update a VirtualHub.");
const virtualWanBody = z.record(z.unknown()).describe("Parameters supplied to create or update a VirtualWAN.");
const p2sServerBody = z.record(z.unknown()).describe("Parameters supplied to create or update a P2SVpnServerConfiguration.");
const vpnGatewayBody = z.record(z.unknown()).describe("Parameters supplied to create or update a VpnGateway.");
const vpnConnectionBody = z.record(z.unknown()).describe("Parameters supplied to create or update a VpnConnection.");
const vpnSiteBody = z.record(z.unknown()).describe("Parameters supplied to create or update a VpnSite.");

const profileParams = z
  .object({
    authenticationMethod: z
      .enum(["EAPTLS", "EAPMSCHAPv2"])
      .optional()
      .describe("VPN client authentication method."),
  })
  .strict()
  .describe("Vpn client parameters for package generation.");

const vpnSitesConfigBody = z
  .object({
    outputBlobSasUrl: z.string().optional().describe("The sas-url to download the configurations for vpn-sites."),
    vpnSites: z.array(z.string()).optional().describe("List of resource-ids of the vpn-sites to configure."),
  })
  .strict()
  .describe("Parameters supplied to download vpn-sites configuration.");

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
    return { content: [{ type: "text", text: `Invalid input: ${detail.join("; ")}` }], isError: true };
  }
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

function asBody<T>(value: Record<string, unknown>): T {
  return value as T;
}

function defineTool<Schema extends z.ZodTypeAny>(
  name: string,
  description: string,
  method: string,
  path: string,
  operationId: string,
  inputSchema: Schema,
  execute: (input: z.infer<Schema>) => Promise<unknown>
): McpTool<Schema> {
  return {
    name,
    description,
    method,
    path,
    operationId,
    inputSchema,
    handler: async (input) => {
      const parsed = inputSchema.safeParse(input);
      if (!parsed.success) {
        return errorResult(parsed.error);
      }
      try {
        return textResult(await execute(parsed.data));
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    defineTool(
      "p2s_vpn_gateways_list",
      "Lists all the P2SVpnGateways in a subscription.",
      "GET",
      `${NET_SUB}/p2svpnGateways`,
      "P2sVpnGateways_List",
      subScope,
      (p): Promise<ListP2SVpnGatewaysResult> => client.p2sVpnGatewaysList(p)
    ),
    defineTool(
      "virtual_hubs_list",
      "Lists all the VirtualHubs in a subscription.",
      "GET",
      `${NET_SUB}/virtualHubs`,
      "VirtualHubs_List",
      subScope,
      (p): Promise<ListVirtualHubsResult> => client.virtualHubsList(p)
    ),
    defineTool(
      "virtual_wans_list",
      "Lists all the VirtualWANs in a subscription.",
      "GET",
      `${NET_SUB}/virtualWans`,
      "VirtualWans_List",
      subScope,
      (p): Promise<ListVirtualWANsResult> => client.virtualWansList(p)
    ),
    defineTool(
      "vpn_gateways_list",
      "Lists all the VpnGateways in a subscription.",
      "GET",
      `${NET_SUB}/vpnGateways`,
      "VpnGateways_List",
      subScope,
      (p): Promise<ListVpnGatewaysResult> => client.vpnGatewaysList(p)
    ),
    defineTool(
      "vpn_sites_list",
      "Lists all the VpnSites in a subscription.",
      "GET",
      `${NET_SUB}/vpnSites`,
      "VpnSites_List",
      subScope,
      (p): Promise<ListVpnSitesResult> => client.vpnSitesList(p)
    ),
    defineTool(
      "p2s_vpn_gateways_list_by_resource_group",
      "Lists all the P2SVpnGateways in a resource group.",
      "GET",
      P2S_LIST,
      "P2sVpnGateways_ListByResourceGroup",
      rgScope,
      (p): Promise<ListP2SVpnGatewaysResult> => client.p2sVpnGatewaysListByResourceGroup(p)
    ),
    defineTool(
      "p2s_vpn_gateways_delete",
      "Deletes a virtual wan p2s vpn gateway.",
      "DELETE",
      P2S_ONE,
      "P2sVpnGateways_Delete",
      gatewayScope,
      (p): Promise<void> => client.p2sVpnGatewaysDelete(p)
    ),
    defineTool(
      "p2s_vpn_gateways_get",
      "Retrieves the details of a virtual wan p2s vpn gateway.",
      "GET",
      P2S_ONE,
      "P2sVpnGateways_Get",
      gatewayScope,
      (p): Promise<P2SVpnGateway> => client.p2sVpnGatewaysGet(p)
    ),
    defineTool(
      "p2s_vpn_gateways_update_tags",
      "Updates virtual wan p2s vpn gateway tags.",
      "PATCH",
      P2S_ONE,
      "P2sVpnGateways_UpdateTags",
      gatewayScope.extend({ body: tagsBody }).strict(),
      (p): Promise<P2SVpnGateway> => client.p2sVpnGatewaysUpdateTags(p, asBody<TagsObject>(p.body))
    ),
    defineTool(
      "p2s_vpn_gateways_create_or_update",
      "Creates a virtual wan p2s vpn gateway if it does not exist else updates the existing gateway.",
      "PUT",
      P2S_ONE,
      "P2sVpnGateways_CreateOrUpdate",
      gatewayScope.extend({ body: p2sGatewayBody }).strict(),
      (p): Promise<P2SVpnGateway> => client.p2sVpnGatewaysCreateOrUpdate(p, asBody<P2SVpnGateway>(p.body))
    ),
    defineTool(
      "p2s_vpn_gateways_generate_vpn_profile",
      "Generates a VPN profile for a P2S client of the P2SVpnGateway in the specified resource group.",
      "POST",
      `${P2S_ONE}/generatevpnprofile`,
      "P2sVpnGateways_GenerateVpnProfile",
      gatewayScope.extend({ body: profileParams }).strict(),
      (p): Promise<VpnProfileResponse> =>
        client.p2sVpnGatewaysGenerateVpnProfile(p, asBody<P2SVpnProfileParameters>(p.body))
    ),
    defineTool(
      "virtual_hubs_list_by_resource_group",
      "Lists all the VirtualHubs in a resource group.",
      "GET",
      HUBS,
      "VirtualHubs_ListByResourceGroup",
      rgScope,
      (p): Promise<ListVirtualHubsResult> => client.virtualHubsListByResourceGroup(p)
    ),
    defineTool(
      "virtual_hubs_delete",
      "Deletes a VirtualHub.",
      "DELETE",
      HUB_ONE,
      "VirtualHubs_Delete",
      hubScope,
      (p): Promise<void> => client.virtualHubsDelete(p)
    ),
    defineTool(
      "virtual_hubs_get",
      "Retrieves the details of a VirtualHub.",
      "GET",
      HUB_ONE,
      "VirtualHubs_Get",
      hubScope,
      (p): Promise<VirtualHub> => client.virtualHubsGet(p)
    ),
    defineTool(
      "virtual_hubs_update_tags",
      "Updates VirtualHub tags.",
      "PATCH",
      HUB_ONE,
      "VirtualHubs_UpdateTags",
      hubScope.extend({ body: tagsBody }).strict(),
      (p): Promise<VirtualHub> => client.virtualHubsUpdateTags(p, asBody<TagsObject>(p.body))
    ),
    defineTool(
      "virtual_hubs_create_or_update",
      "Creates a VirtualHub resource if it does not exist else updates the existing VirtualHub.",
      "PUT",
      HUB_ONE,
      "VirtualHubs_CreateOrUpdate",
      hubScope.extend({ body: virtualHubBody }).strict(),
      (p): Promise<VirtualHub> => client.virtualHubsCreateOrUpdate(p, asBody<VirtualHub>(p.body))
    ),
    defineTool(
      "hub_virtual_network_connections_list",
      "Retrieves the details of all HubVirtualNetworkConnections.",
      "GET",
      `${HUB_ONE}/hubVirtualNetworkConnections`,
      "HubVirtualNetworkConnections_List",
      hubScope,
      (p): Promise<ListHubVirtualNetworkConnectionsResult> => client.hubVirtualNetworkConnectionsList(p)
    ),
    defineTool(
      "hub_virtual_network_connections_get",
      "Retrieves the details of a HubVirtualNetworkConnection.",
      "GET",
      `${HUB_ONE}/hubVirtualNetworkConnections/{connectionName}`,
      "HubVirtualNetworkConnections_Get",
      hubConnectionScope,
      (p): Promise<HubVirtualNetworkConnection> => client.hubVirtualNetworkConnectionsGet(p)
    ),
    defineTool(
      "virtual_wans_list_by_resource_group",
      "Lists all the VirtualWANs in a resource group.",
      "GET",
      WANS,
      "VirtualWans_ListByResourceGroup",
      rgScope,
      (p): Promise<ListVirtualWANsResult> => client.virtualWansListByResourceGroup(p)
    ),
    defineTool(
      "virtual_wans_delete",
      "Deletes a VirtualWAN.",
      "DELETE",
      WAN_ONE,
      "VirtualWans_Delete",
      wanNameScope,
      (p): Promise<void> => client.virtualWansDelete(p)
    ),
    defineTool(
      "virtual_wans_get",
      "Retrieves the details of a VirtualWAN.",
      "GET",
      WAN_ONE,
      "VirtualWans_Get",
      wanNameScope,
      (p): Promise<VirtualWAN> => client.virtualWansGet(p)
    ),
    defineTool(
      "virtual_wans_update_tags",
      "Updates a VirtualWAN tags.",
      "PATCH",
      WAN_ONE,
      "VirtualWans_UpdateTags",
      wanNameScope.extend({ body: tagsBody }).strict(),
      (p): Promise<VirtualWAN> => client.virtualWansUpdateTags(p, asBody<TagsObject>(p.body))
    ),
    defineTool(
      "virtual_wans_create_or_update",
      "Creates a VirtualWAN resource if it does not exist else updates the existing VirtualWAN.",
      "PUT",
      WAN_ONE,
      "VirtualWans_CreateOrUpdate",
      wanNameScope.extend({ body: virtualWanBody }).strict(),
      (p): Promise<VirtualWAN> => client.virtualWansCreateOrUpdate(p, asBody<VirtualWAN>(p.body))
    ),
    defineTool(
      "supported_security_providers",
      "Gives the supported security providers for the virtual wan.",
      "GET",
      `${WAN_UPPER}/supportedSecurityProviders`,
      "SupportedSecurityProviders",
      wanUpperScope,
      (p): Promise<VirtualWanSecurityProviders> => client.supportedSecurityProviders(p)
    ),
    defineTool(
      "vpn_sites_configuration_download",
      "Gives the sas-url to download the configurations for vpn-sites in a resource group.",
      "POST",
      `${WAN_UPPER}/vpnConfiguration`,
      "VpnSitesConfiguration_Download",
      wanUpperScope.extend({ body: vpnSitesConfigBody }).strict(),
      (p): Promise<void> =>
        client.vpnSitesConfigurationDownload(p, asBody<GetVpnSitesConfigurationRequest>(p.body))
    ),
    defineTool(
      "p2s_vpn_server_configurations_list_by_virtual_wan",
      "Retrieves all P2SVpnServerConfigurations for a particular VirtualWan.",
      "GET",
      `${WAN_LOWER}/p2sVpnServerConfigurations`,
      "P2sVpnServerConfigurations_ListByVirtualWan",
      wanLowerScope,
      (p): Promise<ListP2SVpnServerConfigurationsResult> =>
        client.p2sVpnServerConfigurationsListByVirtualWan(p)
    ),
    defineTool(
      "p2s_vpn_server_configurations_delete",
      "Deletes a P2SVpnServerConfiguration.",
      "DELETE",
      P2S_SERVER_ONE,
      "P2sVpnServerConfigurations_Delete",
      p2sServerScope,
      (p): Promise<void> => client.p2sVpnServerConfigurationsDelete(p)
    ),
    defineTool(
      "p2s_vpn_server_configurations_get",
      "Retrieves the details of a P2SVpnServerConfiguration.",
      "GET",
      P2S_SERVER_ONE,
      "P2sVpnServerConfigurations_Get",
      p2sServerScope,
      (p): Promise<P2SVpnServerConfiguration> => client.p2sVpnServerConfigurationsGet(p)
    ),
    defineTool(
      "p2s_vpn_server_configurations_create_or_update",
      "Creates a P2SVpnServerConfiguration to associate with a VirtualWan if it does not exist else updates it.",
      "PUT",
      P2S_SERVER_ONE,
      "P2sVpnServerConfigurations_CreateOrUpdate",
      p2sServerScope.extend({ body: p2sServerBody }).strict(),
      (p): Promise<P2SVpnServerConfiguration> =>
        client.p2sVpnServerConfigurationsCreateOrUpdate(p, asBody<P2SVpnServerConfiguration>(p.body))
    ),
    defineTool(
      "vpn_gateways_list_by_resource_group",
      "Lists all the VpnGateways in a resource group.",
      "GET",
      VPN_GATEWAYS,
      "VpnGateways_ListByResourceGroup",
      rgScope,
      (p): Promise<ListVpnGatewaysResult> => client.vpnGatewaysListByResourceGroup(p)
    ),
    defineTool(
      "vpn_gateways_delete",
      "Deletes a virtual wan vpn gateway.",
      "DELETE",
      VPN_GATEWAY_ONE,
      "VpnGateways_Delete",
      gatewayScope,
      (p): Promise<void> => client.vpnGatewaysDelete(p)
    ),
    defineTool(
      "vpn_gateways_get",
      "Retrieves the details of a virtual wan vpn gateway.",
      "GET",
      VPN_GATEWAY_ONE,
      "VpnGateways_Get",
      gatewayScope,
      (p): Promise<VpnGateway> => client.vpnGatewaysGet(p)
    ),
    defineTool(
      "vpn_gateways_update_tags",
      "Updates virtual wan vpn gateway tags.",
      "PATCH",
      VPN_GATEWAY_ONE,
      "VpnGateways_UpdateTags",
      gatewayScope.extend({ body: tagsBody }).strict(),
      (p): Promise<VpnGateway> => client.vpnGatewaysUpdateTags(p, asBody<TagsObject>(p.body))
    ),
    defineTool(
      "vpn_gateways_create_or_update",
      "Creates a virtual wan vpn gateway if it does not exist else updates the existing gateway.",
      "PUT",
      VPN_GATEWAY_ONE,
      "VpnGateways_CreateOrUpdate",
      gatewayScope.extend({ body: vpnGatewayBody }).strict(),
      (p): Promise<VpnGateway> => client.vpnGatewaysCreateOrUpdate(p, asBody<VpnGateway>(p.body))
    ),
    defineTool(
      "vpn_connections_list_by_vpn_gateway",
      "Retrieves all vpn connections for a particular virtual wan vpn gateway.",
      "GET",
      VPN_CONNECTIONS,
      "VpnConnections_ListByVpnGateway",
      gatewayScope,
      (p): Promise<ListVpnConnectionsResult> => client.vpnConnectionsListByVpnGateway(p)
    ),
    defineTool(
      "vpn_connections_delete",
      "Deletes a vpn connection.",
      "DELETE",
      VPN_CONNECTION_ONE,
      "VpnConnections_Delete",
      connectionScope,
      (p): Promise<void> => client.vpnConnectionsDelete(p)
    ),
    defineTool(
      "vpn_connections_get",
      "Retrieves the details of a vpn connection.",
      "GET",
      VPN_CONNECTION_ONE,
      "VpnConnections_Get",
      connectionScope,
      (p): Promise<VpnConnection> => client.vpnConnectionsGet(p)
    ),
    defineTool(
      "vpn_connections_create_or_update",
      "Creates a vpn connection to a scalable vpn gateway if it does not exist else updates it.",
      "PUT",
      VPN_CONNECTION_ONE,
      "VpnConnections_CreateOrUpdate",
      connectionScope.extend({ body: vpnConnectionBody }).strict(),
      (p): Promise<VpnConnection> => client.vpnConnectionsCreateOrUpdate(p, asBody<VpnConnection>(p.body))
    ),
    defineTool(
      "vpn_sites_list_by_resource_group",
      "Lists all the vpnSites in a resource group.",
      "GET",
      VPN_SITES,
      "VpnSites_ListByResourceGroup",
      rgScope,
      (p): Promise<ListVpnSitesResult> => client.vpnSitesListByResourceGroup(p)
    ),
    defineTool(
      "vpn_sites_delete",
      "Deletes a VpnSite.",
      "DELETE",
      VPN_SITE_ONE,
      "VpnSites_Delete",
      siteScope,
      (p): Promise<void> => client.vpnSitesDelete(p)
    ),
    defineTool(
      "vpn_sites_get",
      "Retrieves the details of a VPN site.",
      "GET",
      VPN_SITE_ONE,
      "VpnSites_Get",
      siteScope,
      (p): Promise<VpnSite> => client.vpnSitesGet(p)
    ),
    defineTool(
      "vpn_sites_update_tags",
      "Updates VpnSite tags.",
      "PATCH",
      VPN_SITE_ONE,
      "VpnSites_UpdateTags",
      siteScope.extend({ body: tagsBody }).strict(),
      (p): Promise<VpnSite> => client.vpnSitesUpdateTags(p, asBody<TagsObject>(p.body))
    ),
    defineTool(
      "vpn_sites_create_or_update",
      "Creates a VpnSite resource if it does not exist else updates the existing VpnSite.",
      "PUT",
      VPN_SITE_ONE,
      "VpnSites_CreateOrUpdate",
      siteScope.extend({ body: vpnSiteBody }).strict(),
      (p): Promise<VpnSite> => client.vpnSitesCreateOrUpdate(p, asBody<VpnSite>(p.body))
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
      tools.map((entry) => ({
        name: entry.name,
        description: entry.description,
        inputSchema: entry.inputSchema,
      })),
    callTool: async (name, input) => {
      const entry = tools.find((candidate) => candidate.name === name);
      if (!entry) {
        return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
      }
      return entry.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export type { ClientOptions };
