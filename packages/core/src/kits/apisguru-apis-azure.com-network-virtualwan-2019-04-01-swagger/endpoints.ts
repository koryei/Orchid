/**
 * Single source of truth for every operation of the VirtualWAN OpenAPI
 * document: `[method name, HTTP verb, path template, operationId, flags]`.
 *
 * Path templates share fragments so each segment is stored once, and both the
 * typed method surface and the MCP tool catalogue are generated from this
 * table at load time.
 */
import type { EndpointSpec } from "./types";

/**
 * One route table row. `flags` is a compact bit set: `b` = the operation takes
 * a request body, `v` = the operation resolves to `void`.
 */
export type Row = readonly [name: string, method: string, path: string, operationId: string, flags: string];

const SUB = "/subscriptions/{subscriptionId}";
const RG = "/resourceGroups/{resourceGroupName}";
const NET = "/providers/Microsoft.Network";
const P2SVPN = `${NET}/p2svpnGateways`;
const HUBS = `${NET}/virtualHubs`;
const WANS = `${NET}/virtualWans`;
const VPNGW = `${NET}/vpnGateways`;
const SITES = `${NET}/vpnSites`;
const GW = "/{gatewayName}";
const HUB = "/{virtualHubName}";
const WAN = "/{VirtualWANName}";
const WAN_SEC = "/{virtualWANName}";
const WAN_P2S = "/{virtualWanName}";
const CONN = "/{connectionName}";
const P2SC = "/{p2SVpnServerConfigurationName}";
const SITE = "/{vpnSiteName}";
const P2SC_LIST = `${WAN_P2S}/p2sVpnServerConfigurations`;
const P2SVPN_ID = `${SUB}${RG}${P2SVPN}${GW}`;
const HUB_ID = `${SUB}${RG}${HUBS}${HUB}`;
const WAN_ID = `${SUB}${RG}${WANS}${WAN}`;
const VPNGW_ID = `${SUB}${RG}${VPNGW}${GW}`;
const CONN_ID = `${VPNGW_ID}/vpnConnections${CONN}`;
const SITE_ID = `${SUB}${RG}${SITES}${SITE}`;
const P2SC_ID = `${SUB}${RG}${WANS}${P2SC_LIST}${P2SC}`;

/** Every operation of the VirtualWAN OpenAPI document, in document order. */
export const ROUTES: readonly Row[] = [
  ["p2sVpnGatewaysList", "GET", `${SUB}${P2SVPN}`, "P2sVpnGateways_List", ""],
  ["virtualHubsList", "GET", `${SUB}${HUBS}`, "VirtualHubs_List", ""],
  ["virtualWansList", "GET", `${SUB}${WANS}`, "VirtualWans_List", ""],
  ["vpnGatewaysList", "GET", `${SUB}${VPNGW}`, "VpnGateways_List", ""],
  ["vpnSitesList", "GET", `${SUB}${SITES}`, "VpnSites_List", ""],
  ["p2sVpnGatewaysListByResourceGroup", "GET", `${SUB}${RG}${P2SVPN}`, "P2sVpnGateways_ListByResourceGroup", ""],
  ["p2sVpnGatewaysDelete", "DELETE", P2SVPN_ID, "P2sVpnGateways_Delete", "v"],
  ["p2sVpnGatewaysGet", "GET", P2SVPN_ID, "P2sVpnGateways_Get", ""],
  ["p2sVpnGatewaysUpdateTags", "PATCH", P2SVPN_ID, "P2sVpnGateways_UpdateTags", "b"],
  ["p2sVpnGatewaysCreateOrUpdate", "PUT", P2SVPN_ID, "P2sVpnGateways_CreateOrUpdate", "b"],
  ["p2sVpnGatewaysGenerateVpnProfile", "POST", `${P2SVPN_ID}/generatevpnprofile`, "P2sVpnGateways_GenerateVpnProfile", "b"],
  ["p2sVpnGatewaysGetConnectionHealth", "POST", `${P2SVPN_ID}/getP2sVpnConnectionHealth`, "P2sVpnGateways_GetP2sVpnConnectionHealth", ""],
  ["virtualHubsListByResourceGroup", "GET", `${SUB}${RG}${HUBS}`, "VirtualHubs_ListByResourceGroup", ""],
  ["virtualHubsDelete", "DELETE", HUB_ID, "VirtualHubs_Delete", "v"],
  ["virtualHubsGet", "GET", HUB_ID, "VirtualHubs_Get", ""],
  ["virtualHubsUpdateTags", "PATCH", HUB_ID, "VirtualHubs_UpdateTags", "b"],
  ["virtualHubsCreateOrUpdate", "PUT", HUB_ID, "VirtualHubs_CreateOrUpdate", "b"],
  ["hubVirtualNetworkConnectionsList", "GET", `${HUB_ID}/hubVirtualNetworkConnections`, "HubVirtualNetworkConnections_List", ""],
  ["hubVirtualNetworkConnectionsGet", "GET", `${HUB_ID}/hubVirtualNetworkConnections${CONN}`, "HubVirtualNetworkConnections_Get", ""],
  ["virtualWansListByResourceGroup", "GET", `${SUB}${RG}${WANS}`, "VirtualWans_ListByResourceGroup", ""],
  ["virtualWansDelete", "DELETE", WAN_ID, "VirtualWans_Delete", "v"],
  ["virtualWansGet", "GET", WAN_ID, "VirtualWans_Get", ""],
  ["virtualWansUpdateTags", "PATCH", WAN_ID, "VirtualWans_UpdateTags", "b"],
  ["virtualWansCreateOrUpdate", "PUT", WAN_ID, "VirtualWans_CreateOrUpdate", "b"],
  ["supportedSecurityProviders", "GET", `${SUB}${RG}${WANS}${WAN_SEC}/supportedSecurityProviders`, "SupportedSecurityProviders", ""],
  ["vpnSitesConfigurationDownload", "POST", `${SUB}${RG}${WANS}${WAN_SEC}/vpnConfiguration`, "VpnSitesConfiguration_Download", "bv"],
  ["p2sVpnServerConfigurationsListByVirtualWan", "GET", `${SUB}${RG}${WANS}${P2SC_LIST}`, "P2sVpnServerConfigurations_ListByVirtualWan", ""],
  ["p2sVpnServerConfigurationsDelete", "DELETE", P2SC_ID, "P2sVpnServerConfigurations_Delete", "v"],
  ["p2sVpnServerConfigurationsGet", "GET", P2SC_ID, "P2sVpnServerConfigurations_Get", ""],
  ["p2sVpnServerConfigurationsCreateOrUpdate", "PUT", P2SC_ID, "P2sVpnServerConfigurations_CreateOrUpdate", "b"],
  ["vpnGatewaysListByResourceGroup", "GET", `${SUB}${RG}${VPNGW}`, "VpnGateways_ListByResourceGroup", ""],
  ["vpnGatewaysDelete", "DELETE", VPNGW_ID, "VpnGateways_Delete", "v"],
  ["vpnGatewaysGet", "GET", VPNGW_ID, "VpnGateways_Get", ""],
  ["vpnGatewaysUpdateTags", "PATCH", VPNGW_ID, "VpnGateways_UpdateTags", "b"],
  ["vpnGatewaysCreateOrUpdate", "PUT", VPNGW_ID, "VpnGateways_CreateOrUpdate", "b"],
  ["vpnGatewaysReset", "POST", `${VPNGW_ID}/reset`, "VpnGateways_Reset", ""],
  ["vpnConnectionsListByVpnGateway", "GET", `${VPNGW_ID}/vpnConnections`, "VpnConnections_ListByVpnGateway", ""],
  ["vpnConnectionsDelete", "DELETE", CONN_ID, "VpnConnections_Delete", "v"],
  ["vpnConnectionsGet", "GET", CONN_ID, "VpnConnections_Get", ""],
  ["vpnConnectionsCreateOrUpdate", "PUT", CONN_ID, "VpnConnections_CreateOrUpdate", "b"],
  ["vpnSitesListByResourceGroup", "GET", `${SUB}${RG}${SITES}`, "VpnSites_ListByResourceGroup", ""],
  ["vpnSitesDelete", "DELETE", SITE_ID, "VpnSites_Delete", "v"],
  ["vpnSitesGet", "GET", SITE_ID, "VpnSites_Get", ""],
  ["vpnSitesUpdateTags", "PATCH", SITE_ID, "VpnSites_UpdateTags", "b"],
  ["vpnSitesCreateOrUpdate", "PUT", SITE_ID, "VpnSites_CreateOrUpdate", "b"],
];

/** 100% of the operations defined in the VirtualWAN OpenAPI document. */
export const VIRTUAL_WAN_ENDPOINTS: readonly EndpointSpec[] = ROUTES.map(([, method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

/** Positional path-parameter names of a route in template order. */
export function routeParams(template: string): readonly string[] {
  return (template.match(/\{([^}]+)\}/g) ?? []).map((token) => token.slice(1, -1));
}
