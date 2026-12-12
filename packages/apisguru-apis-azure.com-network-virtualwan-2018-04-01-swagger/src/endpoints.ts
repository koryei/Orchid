/**
 * The complete operation table of the Azure VirtualWAN API: one row per
 * OpenAPI operation. `src/client.ts` turns the rows into `SDK_ENDPOINTS` and
 * `src/mcp.ts` turns them into MCP tools, so endpoint parity is structural.
 */

/** One operation: HTTP method, path template and operationId. */
export type EndpointRow = readonly [method: string, path: string, operationId: string];

const SUB = "/subscriptions/{subscriptionId}";
const S = `${SUB}/resourceGroups/{resourceGroupName}`;
const NET = "/providers/Microsoft.Network";
const HUBS = `${NET}/virtualHubs`;
const WANS = `${NET}/virtualWans`;
const GATEWAYS = `${NET}/vpnGateways`;
const SITES = `${NET}/vpnSites`;
const HUB = `${S}${HUBS}/{virtualHubName}`;
const WAN = `${S}${WANS}/{VirtualWANName}`;
const GATEWAY = `${S}${GATEWAYS}/{gatewayName}`;
const SITE = `${S}${SITES}/{vpnSiteName}`;

/** 100% of the operations defined in the OpenAPI document. */
export const ENDPOINTS = [
  ["GET", `${SUB}${HUBS}`, "VirtualHubs_List"],
  ["GET", `${SUB}${WANS}`, "VirtualWANs_List"],
  ["GET", `${SUB}${GATEWAYS}`, "VpnGateways_List"],
  ["GET", `${SUB}${SITES}`, "VpnSites_List"],
  ["GET", `${S}${HUBS}`, "VirtualHubs_ListByResourceGroup"],
  ["DELETE", HUB, "VirtualHubs_Delete"],
  ["GET", HUB, "VirtualHubs_Get"],
  ["PATCH", HUB, "VirtualHubs_UpdateTags"],
  ["PUT", HUB, "VirtualHubs_CreateOrUpdate"],
  ["GET", `${HUB}/hubVirtualNetworkConnections`, "HubVirtualNetworkConnections_List"],
  ["GET", `${HUB}/hubVirtualNetworkConnections/{connectionName}`, "HubVirtualNetworkConnections_Get"],
  ["GET", `${S}${WANS}`, "VirtualWANs_ListByResourceGroup"],
  ["DELETE", WAN, "VirtualWANs_Delete"],
  ["GET", WAN, "VirtualWANs_Get"],
  ["PATCH", WAN, "VirtualWANs_UpdateTags"],
  ["PUT", WAN, "VirtualWANs_CreateOrUpdate"],
  ["POST", `${S}${WANS}/{virtualWANName}/vpnConfiguration`, "VpnSitesConfiguration_Download"],
  ["GET", `${S}${GATEWAYS}`, "VpnGateways_ListByResourceGroup"],
  ["DELETE", GATEWAY, "VpnGateways_Delete"],
  ["GET", GATEWAY, "VpnGateways_Get"],
  ["PATCH", GATEWAY, "VpnGateways_UpdateTags"],
  ["PUT", GATEWAY, "VpnGateways_CreateOrUpdate"],
  ["GET", `${GATEWAY}/vpnConnections`, "VpnConnections_ListByVpnGateway"],
  ["DELETE", `${GATEWAY}/vpnConnections/{connectionName}`, "VpnConnections_Delete"],
  ["GET", `${GATEWAY}/vpnConnections/{connectionName}`, "VpnConnections_Get"],
  ["PUT", `${GATEWAY}/vpnConnections/{connectionName}`, "VpnConnections_CreateOrUpdate"],
  ["GET", `${S}${SITES}`, "VpnSites_ListByResourceGroup"],
  ["DELETE", SITE, "VpnSites_Delete"],
  ["GET", SITE, "VpnSites_Get"],
  ["PATCH", SITE, "VpnSites_UpdateTags"],
  ["PUT", SITE, "VpnSites_CreateOrUpdate"],
] as const satisfies readonly EndpointRow[];
