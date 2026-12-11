/**
 * Path prefixes shared by the Azure VirtualWAN operations.
 */
const SUB = "/subscriptions/{subscriptionId}";
const RG = `${SUB}/resourceGroups/{resourceGroupName}`;
const NET = `${RG}/providers/Microsoft.Network`;
const SUB_NET = `${SUB}/providers/Microsoft.Network`;
const P2S = `${NET}/p2svpnGateways`;
const HUB = `${NET}/virtualHubs`;
const WAN = `${NET}/virtualWans`;
const GW = `${NET}/vpnGateways`;
const SITE = `${NET}/vpnSites`;
const WAN_NAME = `${WAN}/{VirtualWANName}`;
const WAN_TITLE = `${WAN}/{virtualWANName}`;
const WAN_LOWER = `${WAN}/{virtualWanName}`;
const P2S_CONFIGS = `${WAN_LOWER}/p2sVpnServerConfigurations`;
const P2S_CFG = `${P2S_CONFIGS}/{p2SVpnServerConfigurationName}`;
const HUBS = `${HUB}/{virtualHubName}`;
const CONNS = `${GW}/{gatewayName}/vpnConnections/{connectionName}`;
const SITE_NAME = `${SITE}/{vpnSiteName}`;

/**
 * One SDK method described as a single row.
 *
 * `name`   SDK method name.
 * `verb`   HTTP method.
 * `path`   OpenAPI path template.
 * `params` number of path values after `subscriptionId`.
 * `body`   `1` when the operation takes a JSON request body.
 * `op`     OpenAPI `operationId`.
 */
export type Route = readonly [
  name: string,
  verb: string,
  path: string,
  params: number,
  body: number,
  op: string,
];

/** Every operation of the Azure VirtualWAN 2019-07-01 API. */
export const ROUTES: readonly Route[] = [
  ["p2sVpnGatewaysList", "GET", `${SUB_NET}/p2svpnGateways`, 0, 0, "P2sVpnGateways_List"],
  ["virtualHubsList", "GET", `${SUB_NET}/virtualHubs`, 0, 0, "VirtualHubs_List"],
  ["virtualWansList", "GET", `${SUB_NET}/virtualWans`, 0, 0, "VirtualWans_List"],
  ["vpnGatewaysList", "GET", `${SUB_NET}/vpnGateways`, 0, 0, "VpnGateways_List"],
  ["vpnSitesList", "GET", `${SUB_NET}/vpnSites`, 0, 0, "VpnSites_List"],

  ["p2sVpnGatewaysListByResourceGroup", "GET", P2S, 1, 0, "P2sVpnGateways_ListByResourceGroup"],
  ["p2sVpnGatewaysDelete", "DELETE", `${P2S}/{gatewayName}`, 2, 0, "P2sVpnGateways_Delete"],
  ["p2sVpnGatewaysGet", "GET", `${P2S}/{gatewayName}`, 2, 0, "P2sVpnGateways_Get"],
  ["p2sVpnGatewaysUpdateTags", "PATCH", `${P2S}/{gatewayName}`, 2, 1, "P2sVpnGateways_UpdateTags"],
  ["p2sVpnGatewaysCreateOrUpdate", "PUT", `${P2S}/{gatewayName}`, 2, 1, "P2sVpnGateways_CreateOrUpdate"],
  [
    "p2sVpnGatewaysGenerateVpnProfile",
    "POST",
    `${P2S}/{gatewayName}/generatevpnprofile`,
    2,
    1,
    "P2sVpnGateways_GenerateVpnProfile",
  ],
  [
    "p2sVpnGatewaysGetP2sVpnConnectionHealth",
    "POST",
    `${P2S}/{gatewayName}/getP2sVpnConnectionHealth`,
    2,
    0,
    "P2sVpnGateways_GetP2sVpnConnectionHealth",
  ],

  ["virtualHubsListByResourceGroup", "GET", HUB, 1, 0, "VirtualHubs_ListByResourceGroup"],
  ["virtualHubsDelete", "DELETE", HUBS, 2, 0, "VirtualHubs_Delete"],
  ["virtualHubsGet", "GET", HUBS, 2, 0, "VirtualHubs_Get"],
  ["virtualHubsUpdateTags", "PATCH", HUBS, 2, 1, "VirtualHubs_UpdateTags"],
  ["virtualHubsCreateOrUpdate", "PUT", HUBS, 2, 1, "VirtualHubs_CreateOrUpdate"],
  [
    "hubVirtualNetworkConnectionsList",
    "GET",
    `${HUBS}/hubVirtualNetworkConnections`,
    2,
    0,
    "HubVirtualNetworkConnections_List",
  ],
  [
    "hubVirtualNetworkConnectionsGet",
    "GET",
    `${HUBS}/hubVirtualNetworkConnections/{connectionName}`,
    3,
    0,
    "HubVirtualNetworkConnections_Get",
  ],

  ["virtualWansListByResourceGroup", "GET", WAN, 1, 0, "VirtualWans_ListByResourceGroup"],
  ["virtualWansDelete", "DELETE", WAN_NAME, 2, 0, "VirtualWans_Delete"],
  ["virtualWansGet", "GET", WAN_NAME, 2, 0, "VirtualWans_Get"],
  ["virtualWansUpdateTags", "PATCH", WAN_NAME, 2, 1, "VirtualWans_UpdateTags"],
  ["virtualWansCreateOrUpdate", "PUT", WAN_NAME, 2, 1, "VirtualWans_CreateOrUpdate"],
  ["supportedSecurityProviders", "GET", `${WAN_TITLE}/supportedSecurityProviders`, 2, 0, "SupportedSecurityProviders"],
  ["vpnSitesConfigurationDownload", "POST", `${WAN_TITLE}/vpnConfiguration`, 2, 1, "VpnSitesConfiguration_Download"],
  [
    "p2sVpnServerConfigurationsListByVirtualWan",
    "GET",
    P2S_CONFIGS,
    2,
    0,
    "P2sVpnServerConfigurations_ListByVirtualWan",
  ],
  ["p2sVpnServerConfigurationsDelete", "DELETE", P2S_CFG, 3, 0, "P2sVpnServerConfigurations_Delete"],
  ["p2sVpnServerConfigurationsGet", "GET", P2S_CFG, 3, 0, "P2sVpnServerConfigurations_Get"],
  ["p2sVpnServerConfigurationsCreateOrUpdate", "PUT", P2S_CFG, 3, 1, "P2sVpnServerConfigurations_CreateOrUpdate"],

  ["vpnGatewaysListByResourceGroup", "GET", GW, 1, 0, "VpnGateways_ListByResourceGroup"],
  ["vpnGatewaysDelete", "DELETE", `${GW}/{gatewayName}`, 2, 0, "VpnGateways_Delete"],
  ["vpnGatewaysGet", "GET", `${GW}/{gatewayName}`, 2, 0, "VpnGateways_Get"],
  ["vpnGatewaysUpdateTags", "PATCH", `${GW}/{gatewayName}`, 2, 1, "VpnGateways_UpdateTags"],
  ["vpnGatewaysCreateOrUpdate", "PUT", `${GW}/{gatewayName}`, 2, 1, "VpnGateways_CreateOrUpdate"],
  ["vpnGatewaysReset", "POST", `${GW}/{gatewayName}/reset`, 2, 0, "VpnGateways_Reset"],
  ["vpnConnectionsListByVpnGateway", "GET", `${GW}/{gatewayName}/vpnConnections`, 2, 0, "VpnConnections_ListByVpnGateway"],
  ["vpnConnectionsDelete", "DELETE", CONNS, 3, 0, "VpnConnections_Delete"],
  ["vpnConnectionsGet", "GET", CONNS, 3, 0, "VpnConnections_Get"],
  ["vpnConnectionsCreateOrUpdate", "PUT", CONNS, 3, 1, "VpnConnections_CreateOrUpdate"],
  [
    "vpnLinkConnectionsListByVpnConnection",
    "GET",
    `${CONNS}/vpnLinkConnections`,
    3,
    0,
    "VpnLinkConnections_ListByVpnConnection",
  ],
  [
    "vpnSiteLinkConnectionsGet",
    "GET",
    `${CONNS}/vpnLinkConnections/{linkConnectionName}`,
    4,
    0,
    "VpnSiteLinkConnections_Get",
  ],

  ["vpnSitesListByResourceGroup", "GET", SITE, 1, 0, "VpnSites_ListByResourceGroup"],
  ["vpnSitesDelete", "DELETE", SITE_NAME, 2, 0, "VpnSites_Delete"],
  ["vpnSitesGet", "GET", SITE_NAME, 2, 0, "VpnSites_Get"],
  ["vpnSitesUpdateTags", "PATCH", SITE_NAME, 2, 1, "VpnSites_UpdateTags"],
  ["vpnSitesCreateOrUpdate", "PUT", SITE_NAME, 2, 1, "VpnSites_CreateOrUpdate"],
  ["vpnSiteLinksListByVpnSite", "GET", `${SITE_NAME}/vpnSiteLinks`, 2, 0, "VpnSiteLinks_ListByVpnSite"],
  ["vpnSiteLinksGet", "GET", `${SITE_NAME}/vpnSiteLinks/{vpnSiteLinkName}`, 3, 0, "VpnSiteLinks_Get"],
];
