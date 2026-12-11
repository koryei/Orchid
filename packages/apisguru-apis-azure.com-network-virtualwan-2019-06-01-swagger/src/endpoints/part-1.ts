import type { EndpointRow } from "./types";

const NET = "/subscriptions/{subscriptionId}/providers/Microsoft.Network";
const RG = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network";
const P2S = `${RG}/p2svpnGateways`;
const HUB = `${RG}/virtualHubs`;
const WAN = `${RG}/virtualWans`;

/** Operations 1-25 of the Azure VirtualWAN OpenAPI document. */
export const PART_1: readonly EndpointRow[] = [
  ["GET", `${NET}/p2svpnGateways`, "P2sVpnGateways_List", 0],
  ["GET", `${NET}/virtualHubs`, "VirtualHubs_List", 0],
  ["GET", `${NET}/virtualWans`, "VirtualWans_List", 0],
  ["GET", `${NET}/vpnGateways`, "VpnGateways_List", 0],
  ["GET", `${NET}/vpnSites`, "VpnSites_List", 0],
  ["GET", P2S, "P2sVpnGateways_ListByResourceGroup", 0],
  ["DELETE", `${P2S}/{gatewayName}`, "P2sVpnGateways_Delete", 0],
  ["GET", `${P2S}/{gatewayName}`, "P2sVpnGateways_Get", 0],
  ["PATCH", `${P2S}/{gatewayName}`, "P2sVpnGateways_UpdateTags", 1],
  ["PUT", `${P2S}/{gatewayName}`, "P2sVpnGateways_CreateOrUpdate", 1],
  ["POST", `${P2S}/{gatewayName}/generatevpnprofile`, "P2sVpnGateways_GenerateVpnProfile", 1],
  ["POST", `${P2S}/{gatewayName}/getP2sVpnConnectionHealth`, "P2sVpnGateways_GetP2sVpnConnectionHealth", 0],
  ["GET", HUB, "VirtualHubs_ListByResourceGroup", 0],
  ["DELETE", `${HUB}/{virtualHubName}`, "VirtualHubs_Delete", 0],
  ["GET", `${HUB}/{virtualHubName}`, "VirtualHubs_Get", 0],
  ["PATCH", `${HUB}/{virtualHubName}`, "VirtualHubs_UpdateTags", 1],
  ["PUT", `${HUB}/{virtualHubName}`, "VirtualHubs_CreateOrUpdate", 1],
  ["GET", `${HUB}/{virtualHubName}/hubVirtualNetworkConnections`, "HubVirtualNetworkConnections_List", 0],
  ["GET", `${HUB}/{virtualHubName}/hubVirtualNetworkConnections/{connectionName}`, "HubVirtualNetworkConnections_Get", 0],
  ["GET", WAN, "VirtualWans_ListByResourceGroup", 0],
  ["DELETE", `${WAN}/{VirtualWANName}`, "VirtualWans_Delete", 0],
  ["GET", `${WAN}/{VirtualWANName}`, "VirtualWans_Get", 0],
  ["PATCH", `${WAN}/{VirtualWANName}`, "VirtualWans_UpdateTags", 1],
  ["PUT", `${WAN}/{VirtualWANName}`, "VirtualWans_CreateOrUpdate", 1],
  ["GET", `${WAN}/{virtualWANName}/supportedSecurityProviders`, "SupportedSecurityProviders", 0],
];
