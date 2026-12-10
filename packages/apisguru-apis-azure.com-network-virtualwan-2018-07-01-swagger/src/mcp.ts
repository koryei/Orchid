import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type GetVpnSitesConfigurationRequest,
  type HubVirtualNetworkConnection,
  type HubVirtualNetworkConnectionListResult,
  type TagsObject,
  type VirtualHub,
  type VirtualHubListResult,
  type VirtualWan,
  type VirtualWanListResult,
  type VpnConnection,
  type VpnConnectionListResult,
  type VpnGateway,
  type VpnGatewayListResult,
  type VpnSite,
  type VpnSiteListResult,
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

/** Semantic MCP server exposing every operation of the VirtualWAN service. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-virtualwan-2018-07-01-swagger";
const SERVER_VERSION = "0.0.1";

const SUBSCRIPTION_BASE = "/subscriptions/{subscriptionId}/providers/Microsoft.Network";
const RESOURCE_GROUP_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network";

const VIRTUAL_HUBS_PATH = `${RESOURCE_GROUP_BASE}/virtualHubs`;
const VIRTUAL_HUB_PATH = `${VIRTUAL_HUBS_PATH}/{virtualHubName}`;
const HUB_CONNECTIONS_PATH = `${VIRTUAL_HUB_PATH}/hubVirtualNetworkConnections`;
const HUB_CONNECTION_PATH = `${HUB_CONNECTIONS_PATH}/{connectionName}`;
const VIRTUAL_WANS_PATH = `${RESOURCE_GROUP_BASE}/virtualWans`;
const VIRTUAL_WAN_PATH = `${VIRTUAL_WANS_PATH}/{VirtualWANName}`;
const VPN_CONFIGURATION_PATH = `${VIRTUAL_WANS_PATH}/{virtualWANName}/vpnConfiguration`;
const VPN_GATEWAYS_PATH = `${RESOURCE_GROUP_BASE}/vpnGateways`;
const VPN_GATEWAY_PATH = `${VPN_GATEWAYS_PATH}/{gatewayName}`;
const VPN_CONNECTIONS_PATH = `${VPN_GATEWAY_PATH}/vpnConnections`;
const VPN_CONNECTION_PATH = `${VPN_CONNECTIONS_PATH}/{connectionName}`;
const VPN_SITES_PATH = `${RESOURCE_GROUP_BASE}/vpnSites`;
const VPN_SITE_PATH = `${VPN_SITES_PATH}/{vpnSiteName}`;

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("The subscription credentials which uniquely identify the Microsoft Azure subscription");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[0-9a-zA-Z._()-]+$/)
  .describe("The resource group name");

const resourceNameSchema = (label: string): z.ZodString =>
  z
    .string()
    .min(1)
    .max(80)
    .regex(/^[0-9a-zA-Z._-]+$/)
    .describe(label);

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version override (defaults to 2018-07-01)");

const subscriptionFields = { subscriptionId: subscriptionIdSchema, apiVersion: apiVersionSchema };
const groupFields = { ...subscriptionFields, resourceGroupName: resourceGroupNameSchema };
const hubFields = { ...groupFields, virtualHubName: resourceNameSchema("The name of the VirtualHub") };
const hubConnectionFields = {
  ...hubFields,
  connectionName: resourceNameSchema("The name of the hub virtual network connection"),
};
const wanFields = { ...groupFields, virtualWANName: resourceNameSchema("The name of the VirtualWAN") };
const gatewayFields = { ...groupFields, gatewayName: resourceNameSchema("The name of the vpn gateway") };
const vpnConnectionFields = {
  ...gatewayFields,
  connectionName: resourceNameSchema("The name of the vpn connection"),
};
const siteFields = { ...groupFields, vpnSiteName: resourceNameSchema("The name of the VpnSite") };

const subscriptionSchema = z.object(subscriptionFields).strict();
const groupSchema = z.object(groupFields).strict();
const hubSchema = z.object(hubFields).strict();
const hubConnectionPathSchema = z.object(hubConnectionFields).strict();
const wanSchema = z.object(wanFields).strict();
const gatewaySchema = z.object(gatewayFields).strict();
const vpnConnectionPathSchema = z.object(vpnConnectionFields).strict();
const siteSchema = z.object(siteFields).strict();

const tagsSchema = z
  .record(z.string())
  .describe("Resource tags")
  .refine((tags) => Object.keys(tags).length > 0, { message: "At least one tag is required" });
const tagsBodySchema = z.object({ tags: tagsSchema }).strict();

const subResourceSchema = z.object({ id: z.string().optional() }).strict();

const hubConnectionPropertiesSchema = z
  .object({
    allowHubToRemoteVnetTransit: z.boolean().optional(),
    allowRemoteVnetToUseHubVnetGateways: z.boolean().optional(),
    provisioningState: z.enum(["Succeeded", "Updating", "Deleting", "Failed"]).optional(),
    remoteVirtualNetwork: subResourceSchema.optional(),
  })
  .strict();

const hubConnectionBodySchema = z
  .object({
    id: z.string().optional(),
    etag: z.string().optional(),
    location: z.string().optional(),
    name: z.string().optional(),
    tags: z.record(z.string()).optional(),
    type: z.string().optional(),
    properties: hubConnectionPropertiesSchema.optional(),
  })
  .strict();

const virtualHubBodySchema = z
  .object({
    location: z.string().min(1),
    id: z.string().optional(),
    etag: z.string().optional(),
    name: z.string().optional(),
    tags: z.record(z.string()).optional(),
    type: z.string().optional(),
    properties: z
      .object({
        addressPrefix: z.string().optional(),
        hubVirtualNetworkConnections: z.array(hubConnectionBodySchema).optional(),
        provisioningState: z.enum(["Succeeded", "Updating", "Deleting", "Failed"]).optional(),
        virtualWan: subResourceSchema.optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const virtualWanBodySchema = z
  .object({
    location: z.string().min(1),
    id: z.string().optional(),
    etag: z.string().optional(),
    name: z.string().optional(),
    tags: z.record(z.string()).optional(),
    type: z.string().optional(),
    properties: z
      .object({
        disableVpnEncryption: z.boolean().optional(),
        provisioningState: z.enum(["Succeeded", "Updating", "Deleting", "Failed"]).optional(),
        virtualHubs: z.array(subResourceSchema).optional(),
        vpnSites: z.array(subResourceSchema).optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const bgpSettingsSchema = z
  .object({
    asn: z.number().int().optional(),
    bgpPeeringAddress: z.string().optional(),
    peerWeight: z.number().int().optional(),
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

const vpnConnectionPropertiesSchema = z
  .object({
    connectionBandwidthInMbps: z.number().int().optional(),
    connectionStatus: z.enum(["Unknown", "Connecting", "Connected", "NotConnected"]).optional(),
    egressBytesTransferred: z.number().int().optional(),
    enableBgp: z.boolean().optional(),
    ingressBytesTransferred: z.number().int().optional(),
    ipsecPolicies: z.array(ipsecPolicySchema).optional(),
    provisioningState: z.enum(["Succeeded", "Updating", "Deleting", "Failed"]).optional(),
    remoteVpnSite: subResourceSchema.optional(),
    routingWeight: z.number().int().optional(),
    sharedKey: z.string().optional(),
  })
  .strict();

const vpnConnectionBodySchema = z
  .object({
    id: z.string().optional(),
    etag: z.string().optional(),
    name: z.string().optional(),
    properties: vpnConnectionPropertiesSchema.optional(),
  })
  .strict();

const vpnGatewayBodySchema = z
  .object({
    location: z.string().min(1),
    id: z.string().optional(),
    etag: z.string().optional(),
    name: z.string().optional(),
    tags: z.record(z.string()).optional(),
    type: z.string().optional(),
    properties: z
      .object({
        bgpSettings: bgpSettingsSchema.optional(),
        connections: z.array(vpnConnectionBodySchema).optional(),
        policies: z
          .object({
            allowBranchToBranchTraffic: z.boolean().optional(),
            allowVnetToVnetTraffic: z.boolean().optional(),
          })
          .strict()
          .optional(),
        provisioningState: z.enum(["Succeeded", "Updating", "Deleting", "Failed"]).optional(),
        virtualHub: subResourceSchema.optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const vpnSiteBodySchema = z
  .object({
    location: z.string().min(1),
    id: z.string().optional(),
    etag: z.string().optional(),
    name: z.string().optional(),
    tags: z.record(z.string()).optional(),
    type: z.string().optional(),
    properties: z
      .object({
        addressSpace: z.object({ addressPrefixes: z.array(z.string()).optional() }).strict().optional(),
        bgpProperties: bgpSettingsSchema.optional(),
        deviceProperties: z
          .object({
            deviceModel: z.string().optional(),
            deviceVendor: z.string().optional(),
            linkSpeedInMbps: z.number().int().optional(),
          })
          .strict()
          .optional(),
        ipAddress: z.string().optional(),
        provisioningState: z.enum(["Succeeded", "Updating", "Deleting", "Failed"]).optional(),
        siteKey: z.string().optional(),
        virtualWAN: subResourceSchema.optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const vpnConfigurationSchema = z
  .object({
    ...wanFields,
    outputBlobSasUrl: z.string().min(1).describe("The sas-url to download the configurations for vpn-sites"),
    vpnSites: z.array(subResourceSchema).optional().describe("List of resource-ids of the vpn-sites"),
  })
  .strict();

const hubTagsSchema = z.object({ ...hubFields, body: tagsBodySchema }).strict();
const wanTagsSchema = z.object({ ...wanFields, body: tagsBodySchema }).strict();
const gatewayTagsSchema = z.object({ ...gatewayFields, body: tagsBodySchema }).strict();
const siteTagsSchema = z.object({ ...siteFields, body: tagsBodySchema }).strict();
const hubPutSchema = z.object({ ...hubFields, body: virtualHubBodySchema }).strict();
const wanPutSchema = z.object({ ...wanFields, body: virtualWanBodySchema }).strict();
const gatewayPutSchema = z.object({ ...gatewayFields, body: vpnGatewayBodySchema }).strict();
const sitePutSchema = z.object({ ...siteFields, body: vpnSiteBodySchema }).strict();
const vpnConnectionPutSchema = z.object({ ...vpnConnectionFields, body: vpnConnectionBodySchema }).strict();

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

interface VersionedInput {
  apiVersion?: string;
}

function versionOptions(parsed: VersionedInput): { apiVersion?: string } {
  return { apiVersion: parsed.apiVersion };
}

function subscriptionArgs(parsed: { subscriptionId: string }): { subscriptionId: string } {
  return { subscriptionId: parsed.subscriptionId };
}

function groupArgs(parsed: { subscriptionId: string; resourceGroupName: string }): {
  subscriptionId: string;
  resourceGroupName: string;
} {
  return { ...subscriptionArgs(parsed), resourceGroupName: parsed.resourceGroupName };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "virtual_hubs_list",
      description:
        "Lists all the VirtualHubs in a subscription: GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/virtualHubs.",
      method: "GET",
      path: `${SUBSCRIPTION_BASE}/virtualHubs`,
      operationId: "VirtualHubs_List",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, async (parsed): Promise<VirtualHubListResult> =>
          client.virtualHubsList(subscriptionArgs(parsed), versionOptions(parsed))
        ),
    },
    {
      name: "virtual_wans_list",
      description:
        "Lists all the VirtualWANs in a subscription: GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/virtualWans.",
      method: "GET",
      path: `${SUBSCRIPTION_BASE}/virtualWans`,
      operationId: "VirtualWANs_List",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, async (parsed): Promise<VirtualWanListResult> =>
          client.virtualWansList(subscriptionArgs(parsed), versionOptions(parsed))
        ),
    },
    {
      name: "vpn_gateways_list",
      description:
        "Lists all the VpnGateways in a subscription: GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/vpnGateways.",
      method: "GET",
      path: `${SUBSCRIPTION_BASE}/vpnGateways`,
      operationId: "VpnGateways_List",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, async (parsed): Promise<VpnGatewayListResult> =>
          client.vpnGatewaysList(subscriptionArgs(parsed), versionOptions(parsed))
        ),
    },
    {
      name: "vpn_sites_list",
      description:
        "Lists all the VpnSites in a subscription: GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/vpnSites.",
      method: "GET",
      path: `${SUBSCRIPTION_BASE}/vpnSites`,
      operationId: "VpnSites_List",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, async (parsed): Promise<VpnSiteListResult> =>
          client.vpnSitesList(subscriptionArgs(parsed), versionOptions(parsed))
        ),
    },
    {
      name: "virtual_hubs_list_by_resource_group",
      description:
        "Lists all the VirtualHubs in a resource group: GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualHubs.",
      method: "GET",
      path: VIRTUAL_HUBS_PATH,
      operationId: "VirtualHubs_ListByResourceGroup",
      inputSchema: groupSchema,
      handler: (input) =>
        run(groupSchema, input, async (parsed): Promise<VirtualHubListResult> =>
          client.virtualHubsListByResourceGroup(groupArgs(parsed), versionOptions(parsed))
        ),
    },
    {
      name: "virtual_hubs_delete",
      description: "Deletes a VirtualHub: DELETE .../virtualHubs/{virtualHubName}.",
      method: "DELETE",
      path: VIRTUAL_HUB_PATH,
      operationId: "VirtualHubs_Delete",
      inputSchema: hubSchema,
      handler: (input) =>
        run(hubSchema, input, async (parsed): Promise<string> => {
          await client.virtualHubsDelete(
            { ...groupArgs(parsed), virtualHubName: parsed.virtualHubName },
            versionOptions(parsed)
          );
          return "VirtualHub deletion accepted";
        }),
    },
    {
      name: "virtual_hubs_get",
      description: "Retrieves the details of a VirtualHub: GET .../virtualHubs/{virtualHubName}.",
      method: "GET",
      path: VIRTUAL_HUB_PATH,
      operationId: "VirtualHubs_Get",
      inputSchema: hubSchema,
      handler: (input) =>
        run(hubSchema, input, async (parsed): Promise<VirtualHub> =>
          client.virtualHubsGet(
            { ...groupArgs(parsed), virtualHubName: parsed.virtualHubName },
            versionOptions(parsed)
          )
        ),
    },
    {
      name: "virtual_hubs_update_tags",
      description: "Updates VirtualHub tags: PATCH .../virtualHubs/{virtualHubName}.",
      method: "PATCH",
      path: VIRTUAL_HUB_PATH,
      operationId: "VirtualHubs_UpdateTags",
      inputSchema: hubTagsSchema,
      handler: (input) =>
        run(hubTagsSchema, input, async (parsed): Promise<VirtualHub> =>
          client.virtualHubsUpdateTags(
            { ...groupArgs(parsed), virtualHubName: parsed.virtualHubName },
            parsed.body as TagsObject,
            versionOptions(parsed)
          )
        ),
    },
    {
      name: "virtual_hubs_create_or_update",
      description:
        "Creates a VirtualHub resource if it doesn't exist else updates the existing VirtualHub: PUT .../virtualHubs/{virtualHubName}.",
      method: "PUT",
      path: VIRTUAL_HUB_PATH,
      operationId: "VirtualHubs_CreateOrUpdate",
      inputSchema: hubPutSchema,
      handler: (input) =>
        run(hubPutSchema, input, async (parsed): Promise<VirtualHub> =>
          client.virtualHubsCreateOrUpdate(
            { ...groupArgs(parsed), virtualHubName: parsed.virtualHubName },
            parsed.body as VirtualHub,
            versionOptions(parsed)
          )
        ),
    },
    {
      name: "hub_virtual_network_connections_list",
      description:
        "Retrieves the details of all HubVirtualNetworkConnections: GET .../virtualHubs/{virtualHubName}/hubVirtualNetworkConnections.",
      method: "GET",
      path: HUB_CONNECTIONS_PATH,
      operationId: "HubVirtualNetworkConnections_List",
      inputSchema: hubSchema,
      handler: (input) =>
        run(hubSchema, input, async (parsed): Promise<HubVirtualNetworkConnectionListResult> =>
          client.hubVirtualNetworkConnectionsList(
            { ...groupArgs(parsed), virtualHubName: parsed.virtualHubName },
            versionOptions(parsed)
          )
        ),
    },
    {
      name: "hub_virtual_network_connections_get",
      description:
        "Retrieves the details of a HubVirtualNetworkConnection: GET .../hubVirtualNetworkConnections/{connectionName}.",
      method: "GET",
      path: HUB_CONNECTION_PATH,
      operationId: "HubVirtualNetworkConnections_Get",
      inputSchema: hubConnectionPathSchema,
      handler: (input) =>
        run(hubConnectionPathSchema, input, async (parsed): Promise<HubVirtualNetworkConnection> =>
          client.hubVirtualNetworkConnectionsGet(
            {
              ...groupArgs(parsed),
              virtualHubName: parsed.virtualHubName,
              connectionName: parsed.connectionName,
            },
            versionOptions(parsed)
          )
        ),
    },
    {
      name: "virtual_wans_list_by_resource_group",
      description:
        "Lists all the VirtualWANs in a resource group: GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualWans.",
      method: "GET",
      path: VIRTUAL_WANS_PATH,
      operationId: "VirtualWANs_ListByResourceGroup",
      inputSchema: groupSchema,
      handler: (input) =>
        run(groupSchema, input, async (parsed): Promise<VirtualWanListResult> =>
          client.virtualWansListByResourceGroup(groupArgs(parsed), versionOptions(parsed))
        ),
    },
    {
      name: "virtual_wans_delete",
      description: "Deletes a VirtualWAN: DELETE .../virtualWans/{VirtualWANName}.",
      method: "DELETE",
      path: VIRTUAL_WAN_PATH,
      operationId: "VirtualWANs_Delete",
      inputSchema: wanSchema,
      handler: (input) =>
        run(wanSchema, input, async (parsed): Promise<string> => {
          await client.virtualWansDelete(
            { ...groupArgs(parsed), virtualWANName: parsed.virtualWANName },
            versionOptions(parsed)
          );
          return "VirtualWAN deletion accepted";
        }),
    },
    {
      name: "virtual_wans_get",
      description: "Retrieves the details of a VirtualWAN: GET .../virtualWans/{VirtualWANName}.",
      method: "GET",
      path: VIRTUAL_WAN_PATH,
      operationId: "VirtualWANs_Get",
      inputSchema: wanSchema,
      handler: (input) =>
        run(wanSchema, input, async (parsed): Promise<VirtualWan> =>
          client.virtualWansGet(
            { ...groupArgs(parsed), virtualWANName: parsed.virtualWANName },
            versionOptions(parsed)
          )
        ),
    },
    {
      name: "virtual_wans_update_tags",
      description: "Updates a VirtualWAN tags: PATCH .../virtualWans/{VirtualWANName}.",
      method: "PATCH",
      path: VIRTUAL_WAN_PATH,
      operationId: "VirtualWANs_UpdateTags",
      inputSchema: wanTagsSchema,
      handler: (input) =>
        run(wanTagsSchema, input, async (parsed): Promise<VirtualWan> =>
          client.virtualWansUpdateTags(
            { ...groupArgs(parsed), virtualWANName: parsed.virtualWANName },
            parsed.body as TagsObject,
            versionOptions(parsed)
          )
        ),
    },
    {
      name: "virtual_wans_create_or_update",
      description:
        "Creates a VirtualWAN resource if it doesn't exist else updates the existing VirtualWAN: PUT .../virtualWans/{VirtualWANName}.",
      method: "PUT",
      path: VIRTUAL_WAN_PATH,
      operationId: "VirtualWANs_CreateOrUpdate",
      inputSchema: wanPutSchema,
      handler: (input) =>
        run(wanPutSchema, input, async (parsed): Promise<VirtualWan> =>
          client.virtualWansCreateOrUpdate(
            { ...groupArgs(parsed), virtualWANName: parsed.virtualWANName },
            parsed.body as VirtualWan,
            versionOptions(parsed)
          )
        ),
    },
    {
      name: "vpn_sites_configuration_download",
      description:
        "Gives the sas-url to download the configurations for vpn-sites in a resource group: POST .../virtualWans/{virtualWANName}/vpnConfiguration.",
      method: "POST",
      path: VPN_CONFIGURATION_PATH,
      operationId: "VpnSitesConfiguration_Download",
      inputSchema: vpnConfigurationSchema,
      handler: (input) =>
        run(vpnConfigurationSchema, input, async (parsed): Promise<string> => {
          const body: GetVpnSitesConfigurationRequest = {
            outputBlobSasUrl: parsed.outputBlobSasUrl,
            vpnSites: parsed.vpnSites,
          };
          await client.vpnSitesConfigurationDownload(
            { ...groupArgs(parsed), virtualWANName: parsed.virtualWANName },
            body,
            versionOptions(parsed)
          );
          return "Configuration download accepted";
        }),
    },
    {
      name: "vpn_gateways_list_by_resource_group",
      description:
        "Lists all the VpnGateways in a resource group: GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.Network/vpnGateways.",
      method: "GET",
      path: VPN_GATEWAYS_PATH,
      operationId: "VpnGateways_ListByResourceGroup",
      inputSchema: groupSchema,
      handler: (input) =>
        run(groupSchema, input, async (parsed): Promise<VpnGatewayListResult> =>
          client.vpnGatewaysListByResourceGroup(groupArgs(parsed), versionOptions(parsed))
        ),
    },
    {
      name: "vpn_gateways_delete",
      description: "Deletes a virtual wan vpn gateway: DELETE .../vpnGateways/{gatewayName}.",
      method: "DELETE",
      path: VPN_GATEWAY_PATH,
      operationId: "VpnGateways_Delete",
      inputSchema: gatewaySchema,
      handler: (input) =>
        run(gatewaySchema, input, async (parsed): Promise<string> => {
          await client.vpnGatewaysDelete(
            { ...groupArgs(parsed), gatewayName: parsed.gatewayName },
            versionOptions(parsed)
          );
          return "VpnGateway deletion accepted";
        }),
    },
    {
      name: "vpn_gateways_get",
      description: "Retrieves the details of a virtual wan vpn gateway: GET .../vpnGateways/{gatewayName}.",
      method: "GET",
      path: VPN_GATEWAY_PATH,
      operationId: "VpnGateways_Get",
      inputSchema: gatewaySchema,
      handler: (input) =>
        run(gatewaySchema, input, async (parsed): Promise<VpnGateway> =>
          client.vpnGatewaysGet({ ...groupArgs(parsed), gatewayName: parsed.gatewayName }, versionOptions(parsed))
        ),
    },
    {
      name: "vpn_gateways_update_tags",
      description: "Updates virtual wan vpn gateway tags: PATCH .../vpnGateways/{gatewayName}.",
      method: "PATCH",
      path: VPN_GATEWAY_PATH,
      operationId: "VpnGateways_UpdateTags",
      inputSchema: gatewayTagsSchema,
      handler: (input) =>
        run(gatewayTagsSchema, input, async (parsed): Promise<VpnGateway> =>
          client.vpnGatewaysUpdateTags(
            { ...groupArgs(parsed), gatewayName: parsed.gatewayName },
            parsed.body as TagsObject,
            versionOptions(parsed)
          )
        ),
    },
    {
      name: "vpn_gateways_create_or_update",
      description:
        "Creates a virtual wan vpn gateway if it doesn't exist else updates the existing gateway: PUT .../vpnGateways/{gatewayName}.",
      method: "PUT",
      path: VPN_GATEWAY_PATH,
      operationId: "VpnGateways_CreateOrUpdate",
      inputSchema: gatewayPutSchema,
      handler: (input) =>
        run(gatewayPutSchema, input, async (parsed): Promise<VpnGateway> =>
          client.vpnGatewaysCreateOrUpdate(
            { ...groupArgs(parsed), gatewayName: parsed.gatewayName },
            parsed.body as VpnGateway,
            versionOptions(parsed)
          )
        ),
    },
    {
      name: "vpn_connections_list_by_vpn_gateway",
      description:
        "Retrieves all vpn connections for a particular virtual wan vpn gateway: GET .../vpnGateways/{gatewayName}/vpnConnections.",
      method: "GET",
      path: VPN_CONNECTIONS_PATH,
      operationId: "VpnConnections_ListByVpnGateway",
      inputSchema: gatewaySchema,
      handler: (input) =>
        run(gatewaySchema, input, async (parsed): Promise<VpnConnectionListResult> =>
          client.vpnConnectionsListByVpnGateway(
            { ...groupArgs(parsed), gatewayName: parsed.gatewayName },
            versionOptions(parsed)
          )
        ),
    },
    {
      name: "vpn_connections_delete",
      description: "Deletes a vpn connection: DELETE .../vpnConnections/{connectionName}.",
      method: "DELETE",
      path: VPN_CONNECTION_PATH,
      operationId: "VpnConnections_Delete",
      inputSchema: vpnConnectionPathSchema,
      handler: (input) =>
        run(vpnConnectionPathSchema, input, async (parsed): Promise<string> => {
          await client.vpnConnectionsDelete(
            {
              ...groupArgs(parsed),
              gatewayName: parsed.gatewayName,
              connectionName: parsed.connectionName,
            },
            versionOptions(parsed)
          );
          return "VpnConnection deletion accepted";
        }),
    },
    {
      name: "vpn_connections_get",
      description: "Retrieves the details of a vpn connection: GET .../vpnConnections/{connectionName}.",
      method: "GET",
      path: VPN_CONNECTION_PATH,
      operationId: "VpnConnections_Get",
      inputSchema: vpnConnectionPathSchema,
      handler: (input) =>
        run(vpnConnectionPathSchema, input, async (parsed): Promise<VpnConnection> =>
          client.vpnConnectionsGet(
            {
              ...groupArgs(parsed),
              gatewayName: parsed.gatewayName,
              connectionName: parsed.connectionName,
            },
            versionOptions(parsed)
          )
        ),
    },
    {
      name: "vpn_connections_create_or_update",
      description:
        "Creates a vpn connection to a scalable vpn gateway if it doesn't exist else updates the existing connection: PUT .../vpnConnections/{connectionName}.",
      method: "PUT",
      path: VPN_CONNECTION_PATH,
      operationId: "VpnConnections_CreateOrUpdate",
      inputSchema: vpnConnectionPutSchema,
      handler: (input) =>
        run(vpnConnectionPutSchema, input, async (parsed): Promise<VpnConnection> =>
          client.vpnConnectionsCreateOrUpdate(
            {
              ...groupArgs(parsed),
              gatewayName: parsed.gatewayName,
              connectionName: parsed.connectionName,
            },
            parsed.body as VpnConnection,
            versionOptions(parsed)
          )
        ),
    },
    {
      name: "vpn_sites_list_by_resource_group",
      description:
        "Lists all the vpnSites in a resource group: GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.Network/vpnSites.",
      method: "GET",
      path: VPN_SITES_PATH,
      operationId: "VpnSites_ListByResourceGroup",
      inputSchema: groupSchema,
      handler: (input) =>
        run(groupSchema, input, async (parsed): Promise<VpnSiteListResult> =>
          client.vpnSitesListByResourceGroup(groupArgs(parsed), versionOptions(parsed))
        ),
    },
    {
      name: "vpn_sites_delete",
      description: "Deletes a VpnSite: DELETE .../vpnSites/{vpnSiteName}.",
      method: "DELETE",
      path: VPN_SITE_PATH,
      operationId: "VpnSites_Delete",
      inputSchema: siteSchema,
      handler: (input) =>
        run(siteSchema, input, async (parsed): Promise<string> => {
          await client.vpnSitesDelete(
            { ...groupArgs(parsed), vpnSiteName: parsed.vpnSiteName },
            versionOptions(parsed)
          );
          return "VpnSite deletion accepted";
        }),
    },
    {
      name: "vpn_sites_get",
      description: "Retrieves the details of a VPN site: GET .../vpnSites/{vpnSiteName}.",
      method: "GET",
      path: VPN_SITE_PATH,
      operationId: "VpnSites_Get",
      inputSchema: siteSchema,
      handler: (input) =>
        run(siteSchema, input, async (parsed): Promise<VpnSite> =>
          client.vpnSitesGet({ ...groupArgs(parsed), vpnSiteName: parsed.vpnSiteName }, versionOptions(parsed))
        ),
    },
    {
      name: "vpn_sites_update_tags",
      description: "Updates VpnSite tags: PATCH .../vpnSites/{vpnSiteName}.",
      method: "PATCH",
      path: VPN_SITE_PATH,
      operationId: "VpnSites_UpdateTags",
      inputSchema: siteTagsSchema,
      handler: (input) =>
        run(siteTagsSchema, input, async (parsed): Promise<VpnSite> =>
          client.vpnSitesUpdateTags(
            { ...groupArgs(parsed), vpnSiteName: parsed.vpnSiteName },
            parsed.body as TagsObject,
            versionOptions(parsed)
          )
        ),
    },
    {
      name: "vpn_sites_create_or_update",
      description:
        "Creates a VpnSite resource if it doesn't exist else updates the existing VpnSite: PUT .../vpnSites/{vpnSiteName}.",
      method: "PUT",
      path: VPN_SITE_PATH,
      operationId: "VpnSites_CreateOrUpdate",
      inputSchema: sitePutSchema,
      handler: (input) =>
        run(sitePutSchema, input, async (parsed): Promise<VpnSite> =>
          client.vpnSitesCreateOrUpdate(
            { ...groupArgs(parsed), vpnSiteName: parsed.vpnSiteName },
            parsed.body as VpnSite,
            versionOptions(parsed)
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
