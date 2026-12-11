/**
 * Operation table for the Azure Virtual WAN API (`2019-02-01`).
 *
 * Every `(METHOD, path)` pair of the OpenAPI document is one short row so the
 * SDK client, the MCP server and the tests can all be generated from it.
 */

/** One OpenAPI operation. */
export interface EndpointRow {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SUBSCRIPTION = "/subscriptions/{subscriptionId}";
const RESOURCE_GROUP = `${SUBSCRIPTION}/resourceGroups/{resourceGroupName}`;
const NETWORK = "/providers/Microsoft.Network";

/** 100% of the operations defined in the OpenAPI document. */
export const ENDPOINTS: readonly EndpointRow[] = [
  { method: "GET", path: `${SUBSCRIPTION}${NETWORK}/p2svpnGateways`, operationId: "P2sVpnGateways_List" },
  { method: "GET", path: `${SUBSCRIPTION}${NETWORK}/virtualHubs`, operationId: "VirtualHubs_List" },
  { method: "GET", path: `${SUBSCRIPTION}${NETWORK}/virtualWans`, operationId: "VirtualWans_List" },
  { method: "GET", path: `${SUBSCRIPTION}${NETWORK}/vpnGateways`, operationId: "VpnGateways_List" },
  { method: "GET", path: `${SUBSCRIPTION}${NETWORK}/vpnSites`, operationId: "VpnSites_List" },

  { method: "GET", path: `${RESOURCE_GROUP}${NETWORK}/p2svpnGateways`, operationId: "P2sVpnGateways_ListByResourceGroup" },
  { method: "DELETE", path: `${RESOURCE_GROUP}${NETWORK}/p2svpnGateways/{gatewayName}`, operationId: "P2sVpnGateways_Delete" },
  { method: "GET", path: `${RESOURCE_GROUP}${NETWORK}/p2svpnGateways/{gatewayName}`, operationId: "P2sVpnGateways_Get" },
  { method: "PATCH", path: `${RESOURCE_GROUP}${NETWORK}/p2svpnGateways/{gatewayName}`, operationId: "P2sVpnGateways_UpdateTags" },
  { method: "PUT", path: `${RESOURCE_GROUP}${NETWORK}/p2svpnGateways/{gatewayName}`, operationId: "P2sVpnGateways_CreateOrUpdate" },
  {
    method: "POST",
    path: `${RESOURCE_GROUP}${NETWORK}/p2svpnGateways/{gatewayName}/generatevpnprofile`,
    operationId: "P2sVpnGateways_GenerateVpnProfile",
  },

  { method: "GET", path: `${RESOURCE_GROUP}${NETWORK}/virtualHubs`, operationId: "VirtualHubs_ListByResourceGroup" },
  { method: "DELETE", path: `${RESOURCE_GROUP}${NETWORK}/virtualHubs/{virtualHubName}`, operationId: "VirtualHubs_Delete" },
  { method: "GET", path: `${RESOURCE_GROUP}${NETWORK}/virtualHubs/{virtualHubName}`, operationId: "VirtualHubs_Get" },
  { method: "PATCH", path: `${RESOURCE_GROUP}${NETWORK}/virtualHubs/{virtualHubName}`, operationId: "VirtualHubs_UpdateTags" },
  { method: "PUT", path: `${RESOURCE_GROUP}${NETWORK}/virtualHubs/{virtualHubName}`, operationId: "VirtualHubs_CreateOrUpdate" },
  {
    method: "GET",
    path: `${RESOURCE_GROUP}${NETWORK}/virtualHubs/{virtualHubName}/hubVirtualNetworkConnections`,
    operationId: "HubVirtualNetworkConnections_List",
  },
  {
    method: "GET",
    path: `${RESOURCE_GROUP}${NETWORK}/virtualHubs/{virtualHubName}/hubVirtualNetworkConnections/{connectionName}`,
    operationId: "HubVirtualNetworkConnections_Get",
  },

  { method: "GET", path: `${RESOURCE_GROUP}${NETWORK}/virtualWans`, operationId: "VirtualWans_ListByResourceGroup" },
  { method: "DELETE", path: `${RESOURCE_GROUP}${NETWORK}/virtualWans/{VirtualWANName}`, operationId: "VirtualWans_Delete" },
  { method: "GET", path: `${RESOURCE_GROUP}${NETWORK}/virtualWans/{VirtualWANName}`, operationId: "VirtualWans_Get" },
  { method: "PATCH", path: `${RESOURCE_GROUP}${NETWORK}/virtualWans/{VirtualWANName}`, operationId: "VirtualWans_UpdateTags" },
  { method: "PUT", path: `${RESOURCE_GROUP}${NETWORK}/virtualWans/{VirtualWANName}`, operationId: "VirtualWans_CreateOrUpdate" },
  {
    method: "GET",
    path: `${RESOURCE_GROUP}${NETWORK}/virtualWans/{virtualWANName}/supportedSecurityProviders`,
    operationId: "SupportedSecurityProviders",
  },
  {
    method: "POST",
    path: `${RESOURCE_GROUP}${NETWORK}/virtualWans/{virtualWANName}/vpnConfiguration`,
    operationId: "VpnSitesConfiguration_Download",
  },
  {
    method: "GET",
    path: `${RESOURCE_GROUP}${NETWORK}/virtualWans/{virtualWanName}/p2sVpnServerConfigurations`,
    operationId: "P2sVpnServerConfigurations_ListByVirtualWan",
  },
  {
    method: "DELETE",
    path: `${RESOURCE_GROUP}${NETWORK}/virtualWans/{virtualWanName}/p2sVpnServerConfigurations/{p2SVpnServerConfigurationName}`,
    operationId: "P2sVpnServerConfigurations_Delete",
  },
  {
    method: "GET",
    path: `${RESOURCE_GROUP}${NETWORK}/virtualWans/{virtualWanName}/p2sVpnServerConfigurations/{p2SVpnServerConfigurationName}`,
    operationId: "P2sVpnServerConfigurations_Get",
  },
  {
    method: "PUT",
    path: `${RESOURCE_GROUP}${NETWORK}/virtualWans/{virtualWanName}/p2sVpnServerConfigurations/{p2SVpnServerConfigurationName}`,
    operationId: "P2sVpnServerConfigurations_CreateOrUpdate",
  },

  { method: "GET", path: `${RESOURCE_GROUP}${NETWORK}/vpnGateways`, operationId: "VpnGateways_ListByResourceGroup" },
  { method: "DELETE", path: `${RESOURCE_GROUP}${NETWORK}/vpnGateways/{gatewayName}`, operationId: "VpnGateways_Delete" },
  { method: "GET", path: `${RESOURCE_GROUP}${NETWORK}/vpnGateways/{gatewayName}`, operationId: "VpnGateways_Get" },
  { method: "PATCH", path: `${RESOURCE_GROUP}${NETWORK}/vpnGateways/{gatewayName}`, operationId: "VpnGateways_UpdateTags" },
  { method: "PUT", path: `${RESOURCE_GROUP}${NETWORK}/vpnGateways/{gatewayName}`, operationId: "VpnGateways_CreateOrUpdate" },
  {
    method: "GET",
    path: `${RESOURCE_GROUP}${NETWORK}/vpnGateways/{gatewayName}/vpnConnections`,
    operationId: "VpnConnections_ListByVpnGateway",
  },
  {
    method: "DELETE",
    path: `${RESOURCE_GROUP}${NETWORK}/vpnGateways/{gatewayName}/vpnConnections/{connectionName}`,
    operationId: "VpnConnections_Delete",
  },
  {
    method: "GET",
    path: `${RESOURCE_GROUP}${NETWORK}/vpnGateways/{gatewayName}/vpnConnections/{connectionName}`,
    operationId: "VpnConnections_Get",
  },
  {
    method: "PUT",
    path: `${RESOURCE_GROUP}${NETWORK}/vpnGateways/{gatewayName}/vpnConnections/{connectionName}`,
    operationId: "VpnConnections_CreateOrUpdate",
  },

  { method: "GET", path: `${RESOURCE_GROUP}${NETWORK}/vpnSites`, operationId: "VpnSites_ListByResourceGroup" },
  { method: "DELETE", path: `${RESOURCE_GROUP}${NETWORK}/vpnSites/{vpnSiteName}`, operationId: "VpnSites_Delete" },
  { method: "GET", path: `${RESOURCE_GROUP}${NETWORK}/vpnSites/{vpnSiteName}`, operationId: "VpnSites_Get" },
  { method: "PATCH", path: `${RESOURCE_GROUP}${NETWORK}/vpnSites/{vpnSiteName}`, operationId: "VpnSites_UpdateTags" },
  { method: "PUT", path: `${RESOURCE_GROUP}${NETWORK}/vpnSites/{vpnSiteName}`, operationId: "VpnSites_CreateOrUpdate" },
];
