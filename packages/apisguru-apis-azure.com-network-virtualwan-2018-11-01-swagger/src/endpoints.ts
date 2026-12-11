/**
 * Table of every operation of the Azure VirtualWAN OpenAPI document.
 *
 * One short row per `(METHOD, path)` keeps the SDK and the MCP server in exact
 * sync with the specification without hand-written per-endpoint code.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SUB = "/subscriptions/{subscriptionId}";
const NET = "/providers/Microsoft.Network";
const SUB_NET = `${SUB}${NET}`;
const RG_NET = `${SUB}/resourceGroups/{resourceGroupName}${NET}`;
const P2S_GW = `${RG_NET}/p2svpnGateways/{gatewayName}`;
const HUB = `${RG_NET}/virtualHubs/{virtualHubName}`;
const HUB_CONN = `${HUB}/hubVirtualNetworkConnections`;
const WAN = `${RG_NET}/virtualWans/{VirtualWANName}`;
const VPN_GW = `${RG_NET}/vpnGateways/{gatewayName}`;
const VPN_CONN = `${VPN_GW}/vpnConnections/{connectionName}`;
const VPN_SITE = `${RG_NET}/vpnSites/{vpnSiteName}`;
const P2S_SERVER_CONFIG = `${RG_NET}/virtualWans/{virtualWanName}/p2sVpnServerConfigurations`;
const P2S_SERVER_CONFIG_ONE = `${P2S_SERVER_CONFIG}/{p2SVpnServerConfigurationName}`;

/** 100% of the operations defined in the OpenAPI document. */
export const ENDPOINT_TABLE: readonly EndpointSpec[] = [
  { method: "GET", path: `${SUB_NET}/p2svpnGateways`, operationId: "P2sVpnGateways_List" },
  { method: "GET", path: `${SUB_NET}/virtualHubs`, operationId: "VirtualHubs_List" },
  { method: "GET", path: `${SUB_NET}/virtualWans`, operationId: "VirtualWans_List" },
  { method: "GET", path: `${SUB_NET}/vpnGateways`, operationId: "VpnGateways_List" },
  { method: "GET", path: `${SUB_NET}/vpnSites`, operationId: "VpnSites_List" },
  { method: "GET", path: `${RG_NET}/p2svpnGateways`, operationId: "P2sVpnGateways_ListByResourceGroup" },
  { method: "DELETE", path: P2S_GW, operationId: "P2sVpnGateways_Delete" },
  { method: "GET", path: P2S_GW, operationId: "P2sVpnGateways_Get" },
  { method: "PATCH", path: P2S_GW, operationId: "P2sVpnGateways_UpdateTags" },
  { method: "PUT", path: P2S_GW, operationId: "P2sVpnGateways_CreateOrUpdate" },
  { method: "POST", path: `${P2S_GW}/generatevpnprofile`, operationId: "P2sVpnGateways_GenerateVpnProfile" },
  { method: "GET", path: `${RG_NET}/virtualHubs`, operationId: "VirtualHubs_ListByResourceGroup" },
  { method: "DELETE", path: HUB, operationId: "VirtualHubs_Delete" },
  { method: "GET", path: HUB, operationId: "VirtualHubs_Get" },
  { method: "PATCH", path: HUB, operationId: "VirtualHubs_UpdateTags" },
  { method: "PUT", path: HUB, operationId: "VirtualHubs_CreateOrUpdate" },
  { method: "GET", path: HUB_CONN, operationId: "HubVirtualNetworkConnections_List" },
  { method: "GET", path: `${HUB_CONN}/{connectionName}`, operationId: "HubVirtualNetworkConnections_Get" },
  { method: "GET", path: `${RG_NET}/virtualWans`, operationId: "VirtualWans_ListByResourceGroup" },
  { method: "DELETE", path: WAN, operationId: "VirtualWans_Delete" },
  { method: "GET", path: WAN, operationId: "VirtualWans_Get" },
  { method: "PATCH", path: WAN, operationId: "VirtualWans_UpdateTags" },
  { method: "PUT", path: WAN, operationId: "VirtualWans_CreateOrUpdate" },
  {
    method: "GET",
    path: `${RG_NET}/virtualWans/{virtualWANName}/supportedSecurityProviders`,
    operationId: "SupportedSecurityProviders",
  },
  {
    method: "POST",
    path: `${RG_NET}/virtualWans/{virtualWANName}/vpnConfiguration`,
    operationId: "VpnSitesConfiguration_Download",
  },
  {
    method: "GET",
    path: P2S_SERVER_CONFIG,
    operationId: "P2sVpnServerConfigurations_ListByVirtualWan",
  },
  { method: "DELETE", path: P2S_SERVER_CONFIG_ONE, operationId: "P2sVpnServerConfigurations_Delete" },
  { method: "GET", path: P2S_SERVER_CONFIG_ONE, operationId: "P2sVpnServerConfigurations_Get" },
  { method: "PUT", path: P2S_SERVER_CONFIG_ONE, operationId: "P2sVpnServerConfigurations_CreateOrUpdate" },
  { method: "GET", path: `${RG_NET}/vpnGateways`, operationId: "VpnGateways_ListByResourceGroup" },
  { method: "DELETE", path: VPN_GW, operationId: "VpnGateways_Delete" },
  { method: "GET", path: VPN_GW, operationId: "VpnGateways_Get" },
  { method: "PATCH", path: VPN_GW, operationId: "VpnGateways_UpdateTags" },
  { method: "PUT", path: VPN_GW, operationId: "VpnGateways_CreateOrUpdate" },
  { method: "GET", path: `${VPN_GW}/vpnConnections`, operationId: "VpnConnections_ListByVpnGateway" },
  { method: "DELETE", path: VPN_CONN, operationId: "VpnConnections_Delete" },
  { method: "GET", path: VPN_CONN, operationId: "VpnConnections_Get" },
  { method: "PUT", path: VPN_CONN, operationId: "VpnConnections_CreateOrUpdate" },
  { method: "GET", path: `${RG_NET}/vpnSites`, operationId: "VpnSites_ListByResourceGroup" },
  { method: "DELETE", path: VPN_SITE, operationId: "VpnSites_Delete" },
  { method: "GET", path: VPN_SITE, operationId: "VpnSites_Get" },
  { method: "PATCH", path: VPN_SITE, operationId: "VpnSites_UpdateTags" },
  { method: "PUT", path: VPN_SITE, operationId: "VpnSites_CreateOrUpdate" },
];

/** Names of the `{param}` placeholders of a templated path, in order. */
export function pathParamNames(path: string): string[] {
  const names: string[] = [];
  for (const match of path.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1];
    if (name) {
      names.push(name);
    }
  }
  return names;
}

/** Methods whose OpenAPI operation carries a JSON request body. */
export function hasRequestBody(method: string): boolean {
  return method === "POST" || method === "PUT" || method === "PATCH";
}
