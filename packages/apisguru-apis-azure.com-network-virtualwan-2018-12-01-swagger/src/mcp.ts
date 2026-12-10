import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions } from "./client";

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

const SERVER_NAME = "apisguru-apis-azure.com-network-virtualwan-2018-12-01-swagger";
const SERVER_VERSION = "0.0.1";

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version query parameter, e.g. 2018-12-01");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("Subscription credentials which uniquely identify the Microsoft Azure subscription");

const resourceGroupNameSchema = z.string().min(1).describe("The resource group name");

const subscriptionSchema = z
  .object({ subscriptionId: subscriptionIdSchema, apiVersion: apiVersionSchema })
  .strict();

const resourceGroupSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const gatewaySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    gatewayName: z.string().min(1).describe("The name of the gateway"),
    apiVersion: apiVersionSchema,
  })
  .strict();

const hubSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    virtualHubName: z.string().min(1).describe("The name of the VirtualHub"),
    apiVersion: apiVersionSchema,
  })
  .strict();

const hubConnectionSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    virtualHubName: z.string().min(1).describe("The name of the VirtualHub"),
    connectionName: z.string().min(1).describe("The name of the hub virtual network connection"),
    apiVersion: apiVersionSchema,
  })
  .strict();

const wanSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    virtualWanName: z.string().min(1).describe("The name of the VirtualWAN"),
    apiVersion: apiVersionSchema,
  })
  .strict();

const serverConfigurationSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    virtualWanName: z.string().min(1).describe("The name of the VirtualWAN"),
    p2SVpnServerConfigurationName: z
      .string()
      .min(1)
      .describe("The name of the P2SVpnServerConfiguration"),
    apiVersion: apiVersionSchema,
  })
  .strict();

const vpnSiteSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    vpnSiteName: z.string().min(1).describe("The name of the VpnSite"),
    apiVersion: apiVersionSchema,
  })
  .strict();

const vpnConnectionSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    gatewayName: z.string().min(1).describe("The name of the gateway"),
    connectionName: z.string().min(1).describe("The name of the vpn connection"),
    apiVersion: apiVersionSchema,
  })
  .strict();

const resourceBodySchema = z
  .record(z.string(), z.unknown())
  .describe("Azure Resource Manager resource payload (location, tags, properties)");

const tagsBodySchema = z
  .object({ tags: z.record(z.string(), z.string()).optional().describe("Resource tags") })
  .strict();

const profileBodySchema = z
  .object({
    authenticationMethod: z
      .enum(["EAPTLS", "EAPMSCHAPv2"])
      .optional()
      .describe("VPN client authentication method"),
  })
  .strict();

const configurationBodySchema = z
  .object({
    vpnSites: z.array(z.string()).optional().describe("Resource ids of the vpn-sites to download"),
    outputBlobSasUrl: z.string().optional().describe("Sas-url of the output blob"),
  })
  .strict();

const gatewayBodySchema = gatewaySchema.extend({ body: resourceBodySchema });
const hubBodySchema = hubSchema.extend({ body: resourceBodySchema });
const wanBodySchema = wanSchema.extend({ body: resourceBodySchema });
const serverConfigurationBodySchema = serverConfigurationSchema.extend({ body: resourceBodySchema });
const vpnSiteBodySchema = vpnSiteSchema.extend({ body: resourceBodySchema });
const vpnConnectionBodySchema = vpnConnectionSchema.extend({ body: resourceBodySchema });
const gatewayTagsSchema = gatewaySchema.extend({ body: tagsBodySchema });
const hubTagsSchema = hubSchema.extend({ body: tagsBodySchema });
const wanTagsSchema = wanSchema.extend({ body: tagsBodySchema });
const vpnSiteTagsSchema = vpnSiteSchema.extend({ body: tagsBodySchema });
const profileSchema = gatewaySchema.extend({ body: profileBodySchema });
const configurationSchema = wanSchema.extend({ body: configurationBodySchema });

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

type ToolFactory = (client: OrchidClient) => McpTool;

function forSchema<S extends z.ZodTypeAny>(schema: S) {
  return (
    name: string,
    description: string,
    method: string,
    path: string,
    operationId: string,
    execute: (client: OrchidClient, input: z.infer<S>) => Promise<unknown>
  ): ToolFactory =>
    (client) => ({
      name,
      description,
      method,
      path,
      operationId,
      inputSchema: schema,
      handler: (input) => run(schema, input, (parsed) => execute(client, parsed)),
    });
}

const sub = forSchema(subscriptionSchema);
const rg = forSchema(resourceGroupSchema);
const gw = forSchema(gatewaySchema);
const hub = forSchema(hubSchema);
const hubConn = forSchema(hubConnectionSchema);
const wan = forSchema(wanSchema);
const serverConfig = forSchema(serverConfigurationSchema);
const site = forSchema(vpnSiteSchema);
const conn = forSchema(vpnConnectionSchema);
const gwBody = forSchema(gatewayBodySchema);
const hubBody = forSchema(hubBodySchema);
const wanBody = forSchema(wanBodySchema);
const serverConfigBody = forSchema(serverConfigurationBodySchema);
const siteBody = forSchema(vpnSiteBodySchema);
const connBody = forSchema(vpnConnectionBodySchema);
const gwTags = forSchema(gatewayTagsSchema);
const hubTags = forSchema(hubTagsSchema);
const wanTags = forSchema(wanTagsSchema);
const siteTags = forSchema(vpnSiteTagsSchema);
const profile = forSchema(profileSchema);
const configuration = forSchema(configurationSchema);

const SUB = "/subscriptions/{subscriptionId}";
const NET = "/providers/Microsoft.Network";
const RG = "/resourceGroups/{resourceGroupName}";
const RG_BASE = `${SUB}${RG}${NET}`;
const WAN = `${RG_BASE}/virtualWans/{virtualWanName}`;
const WAN_UPPER = `${RG_BASE}/virtualWans/{virtualWANName}`;

/** Tool factories covering 100% of the OpenAPI operations (43 tools). */
const TOOL_FACTORIES: readonly ToolFactory[] = [
  sub(
    "p2s_vpn_gateways_list",
    "Lists all the P2SVpnGateways in a subscription.",
    "GET",
    `${SUB}${NET}/p2svpnGateways`,
    "P2sVpnGateways_List",
    (c, p) => c.p2sVpnGatewaysList(p)
  ),
  sub(
    "virtual_hubs_list",
    "Lists all the VirtualHubs in a subscription.",
    "GET",
    `${SUB}${NET}/virtualHubs`,
    "VirtualHubs_List",
    (c, p) => c.virtualHubsList(p)
  ),
  sub(
    "virtual_wans_list",
    "Lists all the VirtualWANs in a subscription.",
    "GET",
    `${SUB}${NET}/virtualWans`,
    "VirtualWans_List",
    (c, p) => c.virtualWansList(p)
  ),
  sub(
    "vpn_gateways_list",
    "Lists all the VpnGateways in a subscription.",
    "GET",
    `${SUB}${NET}/vpnGateways`,
    "VpnGateways_List",
    (c, p) => c.vpnGatewaysList(p)
  ),
  sub(
    "vpn_sites_list",
    "Lists all the VpnSites in a subscription.",
    "GET",
    `${SUB}${NET}/vpnSites`,
    "VpnSites_List",
    (c, p) => c.vpnSitesList(p)
  ),
  rg(
    "p2s_vpn_gateways_list_by_resource_group",
    "Lists all the P2SVpnGateways in a resource group.",
    "GET",
    `${RG_BASE}/p2svpnGateways`,
    "P2sVpnGateways_ListByResourceGroup",
    (c, p) => c.p2sVpnGatewaysListByResourceGroup(p)
  ),
  gw(
    "p2s_vpn_gateways_get",
    "Retrieves the details of a virtual wan p2s vpn gateway.",
    "GET",
    `${RG_BASE}/p2svpnGateways/{gatewayName}`,
    "P2sVpnGateways_Get",
    (c, p) => c.p2sVpnGatewaysGet(p)
  ),
  gwBody(
    "p2s_vpn_gateways_create_or_update",
    "Creates or updates a virtual wan p2s vpn gateway.",
    "PUT",
    `${RG_BASE}/p2svpnGateways/{gatewayName}`,
    "P2sVpnGateways_CreateOrUpdate",
    (c, p) => c.p2sVpnGatewaysCreateOrUpdate(p, p.body)
  ),
  gwTags(
    "p2s_vpn_gateways_update_tags",
    "Updates virtual wan p2s vpn gateway tags.",
    "PATCH",
    `${RG_BASE}/p2svpnGateways/{gatewayName}`,
    "P2sVpnGateways_UpdateTags",
    (c, p) => c.p2sVpnGatewaysUpdateTags(p, p.body)
  ),
  gw(
    "p2s_vpn_gateways_delete",
    "Deletes a virtual wan p2s vpn gateway.",
    "DELETE",
    `${RG_BASE}/p2svpnGateways/{gatewayName}`,
    "P2sVpnGateways_Delete",
    (c, p) => c.p2sVpnGatewaysDelete(p)
  ),
  profile(
    "p2s_vpn_gateways_generate_vpn_profile",
    "Generates a VPN profile for a P2S client of the P2SVpnGateway.",
    "POST",
    `${RG_BASE}/p2svpnGateways/{gatewayName}/generatevpnprofile`,
    "P2sVpnGateways_GenerateVpnProfile",
    (c, p) => c.p2sVpnGatewaysGenerateVpnProfile(p, p.body)
  ),
  rg(
    "virtual_hubs_list_by_resource_group",
    "Lists all the VirtualHubs in a resource group.",
    "GET",
    `${RG_BASE}/virtualHubs`,
    "VirtualHubs_ListByResourceGroup",
    (c, p) => c.virtualHubsListByResourceGroup(p)
  ),
  hub(
    "virtual_hubs_get",
    "Retrieves the details of a VirtualHub.",
    "GET",
    `${RG_BASE}/virtualHubs/{virtualHubName}`,
    "VirtualHubs_Get",
    (c, p) => c.virtualHubsGet(p)
  ),
  hubBody(
    "virtual_hubs_create_or_update",
    "Creates a VirtualHub resource if it does not exist else updates it.",
    "PUT",
    `${RG_BASE}/virtualHubs/{virtualHubName}`,
    "VirtualHubs_CreateOrUpdate",
    (c, p) => c.virtualHubsCreateOrUpdate(p, p.body)
  ),
  hubTags(
    "virtual_hubs_update_tags",
    "Updates VirtualHub tags.",
    "PATCH",
    `${RG_BASE}/virtualHubs/{virtualHubName}`,
    "VirtualHubs_UpdateTags",
    (c, p) => c.virtualHubsUpdateTags(p, p.body)
  ),
  hub(
    "virtual_hubs_delete",
    "Deletes a VirtualHub.",
    "DELETE",
    `${RG_BASE}/virtualHubs/{virtualHubName}`,
    "VirtualHubs_Delete",
    (c, p) => c.virtualHubsDelete(p)
  ),
  hub(
    "hub_virtual_network_connections_list",
    "Retrieves the details of all HubVirtualNetworkConnections.",
    "GET",
    `${RG_BASE}/virtualHubs/{virtualHubName}/hubVirtualNetworkConnections`,
    "HubVirtualNetworkConnections_List",
    (c, p) => c.hubVirtualNetworkConnectionsList(p)
  ),
  hubConn(
    "hub_virtual_network_connections_get",
    "Retrieves the details of a HubVirtualNetworkConnection.",
    "GET",
    `${RG_BASE}/virtualHubs/{virtualHubName}/hubVirtualNetworkConnections/{connectionName}`,
    "HubVirtualNetworkConnections_Get",
    (c, p) => c.hubVirtualNetworkConnectionsGet(p)
  ),
  rg(
    "virtual_wans_list_by_resource_group",
    "Lists all the VirtualWANs in a resource group.",
    "GET",
    `${RG_BASE}/virtualWans`,
    "VirtualWans_ListByResourceGroup",
    (c, p) => c.virtualWansListByResourceGroup(p)
  ),
  wan(
    "virtual_wans_get",
    "Retrieves the details of a VirtualWAN.",
    "GET",
    `${RG_BASE}/virtualWans/{VirtualWANName}`,
    "VirtualWans_Get",
    (c, p) => c.virtualWansGet(p)
  ),
  wanBody(
    "virtual_wans_create_or_update",
    "Creates a VirtualWAN resource if it does not exist else updates it.",
    "PUT",
    `${RG_BASE}/virtualWans/{VirtualWANName}`,
    "VirtualWans_CreateOrUpdate",
    (c, p) => c.virtualWansCreateOrUpdate(p, p.body)
  ),
  wanTags(
    "virtual_wans_update_tags",
    "Updates a VirtualWAN tags.",
    "PATCH",
    `${RG_BASE}/virtualWans/{VirtualWANName}`,
    "VirtualWans_UpdateTags",
    (c, p) => c.virtualWansUpdateTags(p, p.body)
  ),
  wan(
    "virtual_wans_delete",
    "Deletes a VirtualWAN.",
    "DELETE",
    `${RG_BASE}/virtualWans/{VirtualWANName}`,
    "VirtualWans_Delete",
    (c, p) => c.virtualWansDelete(p)
  ),
  wan(
    "supported_security_providers",
    "Gives the supported security providers for the virtual wan.",
    "GET",
    `${WAN_UPPER}/supportedSecurityProviders`,
    "SupportedSecurityProviders",
    (c, p) => c.supportedSecurityProviders(p)
  ),
  configuration(
    "vpn_sites_configuration_download",
    "Gives the sas-url to download the configurations for vpn-sites in a resource group.",
    "POST",
    `${WAN_UPPER}/vpnConfiguration`,
    "VpnSitesConfiguration_Download",
    (c, p) => c.vpnSitesConfigurationDownload(p, p.body)
  ),
  wan(
    "p2s_vpn_server_configurations_list_by_virtual_wan",
    "Retrieves all P2SVpnServerConfigurations for a particular VirtualWan.",
    "GET",
    `${WAN}/p2sVpnServerConfigurations`,
    "P2sVpnServerConfigurations_ListByVirtualWan",
    (c, p) => c.p2sVpnServerConfigurationsListByVirtualWan(p)
  ),
  serverConfig(
    "p2s_vpn_server_configurations_get",
    "Retrieves the details of a P2SVpnServerConfiguration.",
    "GET",
    `${WAN}/p2sVpnServerConfigurations/{p2SVpnServerConfigurationName}`,
    "P2sVpnServerConfigurations_Get",
    (c, p) => c.p2sVpnServerConfigurationsGet(p)
  ),
  serverConfigBody(
    "p2s_vpn_server_configurations_create_or_update",
    "Creates or updates a P2SVpnServerConfiguration associated with a VirtualWan.",
    "PUT",
    `${WAN}/p2sVpnServerConfigurations/{p2SVpnServerConfigurationName}`,
    "P2sVpnServerConfigurations_CreateOrUpdate",
    (c, p) => c.p2sVpnServerConfigurationsCreateOrUpdate(p, p.body)
  ),
  serverConfig(
    "p2s_vpn_server_configurations_delete",
    "Deletes a P2SVpnServerConfiguration.",
    "DELETE",
    `${WAN}/p2sVpnServerConfigurations/{p2SVpnServerConfigurationName}`,
    "P2sVpnServerConfigurations_Delete",
    (c, p) => c.p2sVpnServerConfigurationsDelete(p)
  ),
  rg(
    "vpn_gateways_list_by_resource_group",
    "Lists all the VpnGateways in a resource group.",
    "GET",
    `${RG_BASE}/vpnGateways`,
    "VpnGateways_ListByResourceGroup",
    (c, p) => c.vpnGatewaysListByResourceGroup(p)
  ),
  gw(
    "vpn_gateways_get",
    "Retrieves the details of a virtual wan vpn gateway.",
    "GET",
    `${RG_BASE}/vpnGateways/{gatewayName}`,
    "VpnGateways_Get",
    (c, p) => c.vpnGatewaysGet(p)
  ),
  gwBody(
    "vpn_gateways_create_or_update",
    "Creates a virtual wan vpn gateway if it does not exist else updates it.",
    "PUT",
    `${RG_BASE}/vpnGateways/{gatewayName}`,
    "VpnGateways_CreateOrUpdate",
    (c, p) => c.vpnGatewaysCreateOrUpdate(p, p.body)
  ),
  gwTags(
    "vpn_gateways_update_tags",
    "Updates virtual wan vpn gateway tags.",
    "PATCH",
    `${RG_BASE}/vpnGateways/{gatewayName}`,
    "VpnGateways_UpdateTags",
    (c, p) => c.vpnGatewaysUpdateTags(p, p.body)
  ),
  gw(
    "vpn_gateways_delete",
    "Deletes a virtual wan vpn gateway.",
    "DELETE",
    `${RG_BASE}/vpnGateways/{gatewayName}`,
    "VpnGateways_Delete",
    (c, p) => c.vpnGatewaysDelete(p)
  ),
  gw(
    "vpn_connections_list_by_vpn_gateway",
    "Retrieves all vpn connections for a particular virtual wan vpn gateway.",
    "GET",
    `${RG_BASE}/vpnGateways/{gatewayName}/vpnConnections`,
    "VpnConnections_ListByVpnGateway",
    (c, p) => c.vpnConnectionsListByVpnGateway(p)
  ),
  conn(
    "vpn_connections_get",
    "Retrieves the details of a vpn connection.",
    "GET",
    `${RG_BASE}/vpnGateways/{gatewayName}/vpnConnections/{connectionName}`,
    "VpnConnections_Get",
    (c, p) => c.vpnConnectionsGet(p)
  ),
  connBody(
    "vpn_connections_create_or_update",
    "Creates a vpn connection to a scalable vpn gateway if it does not exist else updates it.",
    "PUT",
    `${RG_BASE}/vpnGateways/{gatewayName}/vpnConnections/{connectionName}`,
    "VpnConnections_CreateOrUpdate",
    (c, p) => c.vpnConnectionsCreateOrUpdate(p, p.body)
  ),
  conn(
    "vpn_connections_delete",
    "Deletes a vpn connection.",
    "DELETE",
    `${RG_BASE}/vpnGateways/{gatewayName}/vpnConnections/{connectionName}`,
    "VpnConnections_Delete",
    (c, p) => c.vpnConnectionsDelete(p)
  ),
  rg(
    "vpn_sites_list_by_resource_group",
    "Lists all the vpnSites in a resource group.",
    "GET",
    `${RG_BASE}/vpnSites`,
    "VpnSites_ListByResourceGroup",
    (c, p) => c.vpnSitesListByResourceGroup(p)
  ),
  site(
    "vpn_sites_get",
    "Retrieves the details of a VPN site.",
    "GET",
    `${RG_BASE}/vpnSites/{vpnSiteName}`,
    "VpnSites_Get",
    (c, p) => c.vpnSitesGet(p)
  ),
  siteBody(
    "vpn_sites_create_or_update",
    "Creates a VpnSite resource if it does not exist else updates it.",
    "PUT",
    `${RG_BASE}/vpnSites/{vpnSiteName}`,
    "VpnSites_CreateOrUpdate",
    (c, p) => c.vpnSitesCreateOrUpdate(p, p.body)
  ),
  siteTags(
    "vpn_sites_update_tags",
    "Updates VpnSite tags.",
    "PATCH",
    `${RG_BASE}/vpnSites/{vpnSiteName}`,
    "VpnSites_UpdateTags",
    (c, p) => c.vpnSitesUpdateTags(p, p.body)
  ),
  site(
    "vpn_sites_delete",
    "Deletes a VpnSite.",
    "DELETE",
    `${RG_BASE}/vpnSites/{vpnSiteName}`,
    "VpnSites_Delete",
    (c, p) => c.vpnSitesDelete(p)
  ),
];

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return TOOL_FACTORIES.map((factory) => factory(client));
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
