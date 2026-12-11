import type { EndpointRow } from "./types";

const RG = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network";
const WAN = `${RG}/virtualWans`;
const GW = `${RG}/vpnGateways`;
const SITE = `${RG}/vpnSites`;

/** Operations 26-49 of the Azure VirtualWAN OpenAPI document. */
export const PART_2: readonly EndpointRow[] = [
  ["POST", `${WAN}/{virtualWANName}/vpnConfiguration`, "VpnSitesConfiguration_Download", 1],
  ["GET", `${WAN}/{virtualWanName}/p2sVpnServerConfigurations`, "P2sVpnServerConfigurations_ListByVirtualWan", 0],
  ["DELETE", `${WAN}/{virtualWanName}/p2sVpnServerConfigurations/{p2SVpnServerConfigurationName}`, "P2sVpnServerConfigurations_Delete", 0],
  ["GET", `${WAN}/{virtualWanName}/p2sVpnServerConfigurations/{p2SVpnServerConfigurationName}`, "P2sVpnServerConfigurations_Get", 0],
  ["PUT", `${WAN}/{virtualWanName}/p2sVpnServerConfigurations/{p2SVpnServerConfigurationName}`, "P2sVpnServerConfigurations_CreateOrUpdate", 1],
  ["GET", GW, "VpnGateways_ListByResourceGroup", 0],
  ["DELETE", `${GW}/{gatewayName}`, "VpnGateways_Delete", 0],
  ["GET", `${GW}/{gatewayName}`, "VpnGateways_Get", 0],
  ["PATCH", `${GW}/{gatewayName}`, "VpnGateways_UpdateTags", 1],
  ["PUT", `${GW}/{gatewayName}`, "VpnGateways_CreateOrUpdate", 1],
  ["POST", `${GW}/{gatewayName}/reset`, "VpnGateways_Reset", 0],
  ["GET", `${GW}/{gatewayName}/vpnConnections`, "VpnConnections_ListByVpnGateway", 0],
  ["DELETE", `${GW}/{gatewayName}/vpnConnections/{connectionName}`, "VpnConnections_Delete", 0],
  ["GET", `${GW}/{gatewayName}/vpnConnections/{connectionName}`, "VpnConnections_Get", 0],
  ["PUT", `${GW}/{gatewayName}/vpnConnections/{connectionName}`, "VpnConnections_CreateOrUpdate", 1],
  ["GET", `${GW}/{gatewayName}/vpnConnections/{connectionName}/vpnLinkConnections`, "VpnLinkConnections_ListByVpnConnection", 0],
  ["GET", `${GW}/{gatewayName}/vpnConnections/{connectionName}/vpnLinkConnections/{linkConnectionName}`, "VpnSiteLinkConnections_Get", 0],
  ["GET", SITE, "VpnSites_ListByResourceGroup", 0],
  ["DELETE", `${SITE}/{vpnSiteName}`, "VpnSites_Delete", 0],
  ["GET", `${SITE}/{vpnSiteName}`, "VpnSites_Get", 0],
  ["PATCH", `${SITE}/{vpnSiteName}`, "VpnSites_UpdateTags", 1],
  ["PUT", `${SITE}/{vpnSiteName}`, "VpnSites_CreateOrUpdate", 1],
  ["GET", `${SITE}/{vpnSiteName}/vpnSiteLinks`, "VpnSiteLinks_ListByVpnSite", 0],
  ["GET", `${SITE}/{vpnSiteName}/vpnSiteLinks/{vpnSiteLinkName}`, "VpnSiteLinks_Get", 0],
];
