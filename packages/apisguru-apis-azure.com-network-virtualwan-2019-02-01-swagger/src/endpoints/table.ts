export type EndpointRow = readonly [
  method: string,
  path: string,
  operationId: string,
  summary: string,
];

const SUB = "/subscriptions/{subscriptionId}";
const RG = "/resourceGroups/{resourceGroupName}";
const NET = "/providers/Microsoft.Network";

export const ENDPOINTS: readonly EndpointRow[] = [
  ["GET", `${SUB}${NET}/p2svpnGateways`, "P2sVpnGateways_List", "Lists all the P2SVpnGateways in a subscription."],
  ["GET", `${SUB}${NET}/virtualHubs`, "VirtualHubs_List", "Lists all the VirtualHubs in a subscription."],
  ["GET", `${SUB}${NET}/virtualWans`, "VirtualWans_List", "Lists all the VirtualWANs in a subscription."],
  ["GET", `${SUB}${NET}/vpnGateways`, "VpnGateways_List", "Lists all the VpnGateways in a subscription."],
  ["GET", `${SUB}${NET}/vpnSites`, "VpnSites_List", "Lists all the VpnSites in a subscription."],

  ["GET", `${SUB}${RG}${NET}/p2svpnGateways`, "P2sVpnGateways_ListByResourceGroup", "Lists all the P2SVpnGateways in a resource group."],
  ["DELETE", `${SUB}${RG}${NET}/p2svpnGateways/{gatewayName}`, "P2sVpnGateways_Delete", "Deletes a virtual wan p2s vpn gateway."],
  ["GET", `${SUB}${RG}${NET}/p2svpnGateways/{gatewayName}`, "P2sVpnGateways_Get", "Retrieves the details of a virtual wan p2s vpn gateway."],
  ["PATCH", `${SUB}${RG}${NET}/p2svpnGateways/{gatewayName}`, "P2sVpnGateways_UpdateTags", "Updates virtual wan p2s vpn gateway tags."],
  ["PUT", `${SUB}${RG}${NET}/p2svpnGateways/{gatewayName}`, "P2sVpnGateways_CreateOrUpdate", "Creates a virtual wan p2s vpn gateway if it doesn't exist else updates the existing gateway."],
  ["POST", `${SUB}${RG}${NET}/p2svpnGateways/{gatewayName}/generatevpnprofile`, "P2sVpnGateways_GenerateVpnProfile", "Generates VPN profile for P2S client of the P2SVpnGateway in the specified resource group."],

  ["GET", `${SUB}${RG}${NET}/virtualHubs`, "VirtualHubs_ListByResourceGroup", "Lists all the VirtualHubs in a resource group."],
  ["DELETE", `${SUB}${RG}${NET}/virtualHubs/{virtualHubName}`, "VirtualHubs_Delete", "Deletes a VirtualHub."],
  ["GET", `${SUB}${RG}${NET}/virtualHubs/{virtualHubName}`, "VirtualHubs_Get", "Retrieves the details of a VirtualHub."],
  ["PATCH", `${SUB}${RG}${NET}/virtualHubs/{virtualHubName}`, "VirtualHubs_UpdateTags", "Updates VirtualHub tags."],
  ["PUT", `${SUB}${RG}${NET}/virtualHubs/{virtualHubName}`, "VirtualHubs_CreateOrUpdate", "Creates a VirtualHub resource if it doesn't exist else updates the existing VirtualHub."],
  ["GET", `${SUB}${RG}${NET}/virtualHubs/{virtualHubName}/hubVirtualNetworkConnections`, "HubVirtualNetworkConnections_List", "Retrieves the details of all HubVirtualNetworkConnections."],
  ["GET", `${SUB}${RG}${NET}/virtualHubs/{virtualHubName}/hubVirtualNetworkConnections/{connectionName}`, "HubVirtualNetworkConnections_Get", "Retrieves the details of a HubVirtualNetworkConnection."],

  ["GET", `${SUB}${RG}${NET}/virtualWans`, "VirtualWans_ListByResourceGroup", "Lists all the VirtualWANs in a resource group."],
  ["DELETE", `${SUB}${RG}${NET}/virtualWans/{VirtualWANName}`, "VirtualWans_Delete", "Deletes a VirtualWAN."],
  ["GET", `${SUB}${RG}${NET}/virtualWans/{VirtualWANName}`, "VirtualWans_Get", "Retrieves the details of a VirtualWAN."],
  ["PATCH", `${SUB}${RG}${NET}/virtualWans/{VirtualWANName}`, "VirtualWans_UpdateTags", "Updates a VirtualWAN tags."],
  ["PUT", `${SUB}${RG}${NET}/virtualWans/{VirtualWANName}`, "VirtualWans_CreateOrUpdate", "Creates a VirtualWAN resource if it doesn't exist else updates the existing VirtualWAN."],
  ["GET", `${SUB}${RG}${NET}/virtualWans/{virtualWANName}/supportedSecurityProviders`, "SupportedSecurityProviders", "Gives the supported security providers for the virtual wan."],
  ["POST", `${SUB}${RG}${NET}/virtualWans/{virtualWANName}/vpnConfiguration`, "VpnSitesConfiguration_Download", "Gives the sas-url to download the configurations for vpn-sites in a resource group."],

  ["GET", `${SUB}${RG}${NET}/virtualWans/{virtualWanName}/p2sVpnServerConfigurations`, "P2sVpnServerConfigurations_ListByVirtualWan", "Retrieves all P2SVpnServerConfigurations for a particular VirtualWan."],
  ["DELETE", `${SUB}${RG}${NET}/virtualWans/{virtualWanName}/p2sVpnServerConfigurations/{p2SVpnServerConfigurationName}`, "P2sVpnServerConfigurations_Delete", "Deletes a P2SVpnServerConfiguration."],
  ["GET", `${SUB}${RG}${NET}/virtualWans/{virtualWanName}/p2sVpnServerConfigurations/{p2SVpnServerConfigurationName}`, "P2sVpnServerConfigurations_Get", "Retrieves the details of a P2SVpnServerConfiguration."],
  ["PUT", `${SUB}${RG}${NET}/virtualWans/{virtualWanName}/p2sVpnServerConfigurations/{p2SVpnServerConfigurationName}`, "P2sVpnServerConfigurations_CreateOrUpdate", "Creates a P2SVpnServerConfiguration to associate with a VirtualWan if it doesn't exist else updates the existing P2SVpnServerConfiguration."],

  ["GET", `${SUB}${RG}${NET}/vpnGateways`, "VpnGateways_ListByResourceGroup", "Lists all the VpnGateways in a resource group."],
  ["DELETE", `${SUB}${RG}${NET}/vpnGateways/{gatewayName}`, "VpnGateways_Delete", "Deletes a virtual wan vpn gateway."],
  ["GET", `${SUB}${RG}${NET}/vpnGateways/{gatewayName}`, "VpnGateways_Get", "Retrieves the details of a virtual wan vpn gateway."],
  ["PATCH", `${SUB}${RG}${NET}/vpnGateways/{gatewayName}`, "VpnGateways_UpdateTags", "Updates virtual wan vpn gateway tags."],
  ["PUT", `${SUB}${RG}${NET}/vpnGateways/{gatewayName}`, "VpnGateways_CreateOrUpdate", "Creates a virtual wan vpn gateway if it doesn't exist else updates the existing gateway."],
  ["GET", `${SUB}${RG}${NET}/vpnGateways/{gatewayName}/vpnConnections`, "VpnConnections_ListByVpnGateway", "Retrieves all vpn connections for a particular virtual wan vpn gateway."],
  ["DELETE", `${SUB}${RG}${NET}/vpnGateways/{gatewayName}/vpnConnections/{connectionName}`, "VpnConnections_Delete", "Deletes a vpn connection."],
  ["GET", `${SUB}${RG}${NET}/vpnGateways/{gatewayName}/vpnConnections/{connectionName}`, "VpnConnections_Get", "Retrieves the details of a vpn connection."],
  ["PUT", `${SUB}${RG}${NET}/vpnGateways/{gatewayName}/vpnConnections/{connectionName}`, "VpnConnections_CreateOrUpdate", "Creates a vpn connection to a scalable vpn gateway if it doesn't exist else updates the existing connection."],

  ["GET", `${SUB}${RG}${NET}/vpnSites`, "VpnSites_ListByResourceGroup", "Lists all the vpnSites in a resource group."],
  ["DELETE", `${SUB}${RG}${NET}/vpnSites/{vpnSiteName}`, "VpnSites_Delete", "Deletes a VpnSite."],
  ["GET", `${SUB}${RG}${NET}/vpnSites/{vpnSiteName}`, "VpnSites_Get", "Retrieves the details of a VPN site."],
  ["PATCH", `${SUB}${RG}${NET}/vpnSites/{vpnSiteName}`, "VpnSites_UpdateTags", "Updates VpnSite tags."],
  ["PUT", `${SUB}${RG}${NET}/vpnSites/{vpnSiteName}`, "VpnSites_CreateOrUpdate", "Creates a VpnSite resource if it doesn't exist else updates the existing VpnSite."],
];

export const PATH_PARAM_RE = /\{([^}]+)\}/g;

export function pathParamsOf(path: string): string[] {
  const names: string[] = [];
  for (const match of path.matchAll(PATH_PARAM_RE)) {
    const name = match[1];
    if (name) names.push(name);
  }
  return names;
}
