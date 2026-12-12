/**
 * Endpoint table of the Azure VirtualWAN management API, one row per OpenAPI
 * operation: `METHOD|path template|operationId`.
 */

/** One OpenAPI operation exposed by the SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SUB = "/subscriptions/{subscriptionId}";
const RG = `${SUB}/resourceGroups/{resourceGroupName}`;
const NET = `${RG}/providers/Microsoft.Network`;
const NET_SUB = `${SUB}/providers/Microsoft.Network`;

const P2S = `${NET}/p2svpnGateways`;
const HUBS = `${NET}/virtualHubs`;
const WANS = `${NET}/virtualWans`;
const GATEWAYS = `${NET}/vpnGateways`;
const SITES = `${NET}/vpnSites`;

/** Compact route table, verbatim from the OpenAPI document. */
export const ROUTES: readonly string[] = [
  `GET|${NET_SUB}/p2svpnGateways|P2sVpnGateways_List`,
  `GET|${NET_SUB}/virtualHubs|VirtualHubs_List`,
  `GET|${NET_SUB}/virtualWans|VirtualWans_List`,
  `GET|${NET_SUB}/vpnGateways|VpnGateways_List`,
  `GET|${NET_SUB}/vpnSites|VpnSites_List`,
  `GET|${P2S}|P2sVpnGateways_ListByResourceGroup`,
  `DELETE|${P2S}/{gatewayName}|P2sVpnGateways_Delete`,
  `GET|${P2S}/{gatewayName}|P2sVpnGateways_Get`,
  `PATCH|${P2S}/{gatewayName}|P2sVpnGateways_UpdateTags`,
  `PUT|${P2S}/{gatewayName}|P2sVpnGateways_CreateOrUpdate`,
  `POST|${P2S}/{gatewayName}/generatevpnprofile|P2sVpnGateways_GenerateVpnProfile`,
  `GET|${HUBS}|VirtualHubs_ListByResourceGroup`,
  `DELETE|${HUBS}/{virtualHubName}|VirtualHubs_Delete`,
  `GET|${HUBS}/{virtualHubName}|VirtualHubs_Get`,
  `PATCH|${HUBS}/{virtualHubName}|VirtualHubs_UpdateTags`,
  `PUT|${HUBS}/{virtualHubName}|VirtualHubs_CreateOrUpdate`,
  `GET|${HUBS}/{virtualHubName}/hubVirtualNetworkConnections|HubVirtualNetworkConnections_List`,
  `GET|${HUBS}/{virtualHubName}/hubVirtualNetworkConnections/{connectionName}|HubVirtualNetworkConnections_Get`,
  `GET|${WANS}|VirtualWans_ListByResourceGroup`,
  `DELETE|${WANS}/{VirtualWANName}|VirtualWans_Delete`,
  `GET|${WANS}/{VirtualWANName}|VirtualWans_Get`,
  `PATCH|${WANS}/{VirtualWANName}|VirtualWans_UpdateTags`,
  `PUT|${WANS}/{VirtualWANName}|VirtualWans_CreateOrUpdate`,
  `GET|${WANS}/{virtualWANName}/supportedSecurityProviders|SupportedSecurityProviders`,
  `POST|${WANS}/{virtualWANName}/vpnConfiguration|VpnSitesConfiguration_Download`,
  `GET|${WANS}/{virtualWanName}/p2sVpnServerConfigurations|P2sVpnServerConfigurations_ListByVirtualWan`,
  `DELETE|${WANS}/{virtualWanName}/p2sVpnServerConfigurations/{p2SVpnServerConfigurationName}|P2sVpnServerConfigurations_Delete`,
  `GET|${WANS}/{virtualWanName}/p2sVpnServerConfigurations/{p2SVpnServerConfigurationName}|P2sVpnServerConfigurations_Get`,
  `PUT|${WANS}/{virtualWanName}/p2sVpnServerConfigurations/{p2SVpnServerConfigurationName}|P2sVpnServerConfigurations_CreateOrUpdate`,
  `GET|${GATEWAYS}|VpnGateways_ListByResourceGroup`,
  `DELETE|${GATEWAYS}/{gatewayName}|VpnGateways_Delete`,
  `GET|${GATEWAYS}/{gatewayName}|VpnGateways_Get`,
  `PATCH|${GATEWAYS}/{gatewayName}|VpnGateways_UpdateTags`,
  `PUT|${GATEWAYS}/{gatewayName}|VpnGateways_CreateOrUpdate`,
  `GET|${GATEWAYS}/{gatewayName}/vpnConnections|VpnConnections_ListByVpnGateway`,
  `DELETE|${GATEWAYS}/{gatewayName}/vpnConnections/{connectionName}|VpnConnections_Delete`,
  `GET|${GATEWAYS}/{gatewayName}/vpnConnections/{connectionName}|VpnConnections_Get`,
  `PUT|${GATEWAYS}/{gatewayName}/vpnConnections/{connectionName}|VpnConnections_CreateOrUpdate`,
  `GET|${SITES}|VpnSites_ListByResourceGroup`,
  `DELETE|${SITES}/{vpnSiteName}|VpnSites_Delete`,
  `GET|${SITES}/{vpnSiteName}|VpnSites_Get`,
  `PATCH|${SITES}/{vpnSiteName}|VpnSites_UpdateTags`,
  `PUT|${SITES}/{vpnSiteName}|VpnSites_CreateOrUpdate`,
];
