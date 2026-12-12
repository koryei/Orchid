/**
 * OpenAPI `summary` of every operation, keyed by operationId, used as the
 * description of the matching MCP tool.
 */
export const SUMMARIES: Readonly<Record<string, string>> = {
  P2sVpnGateways_List: "Lists all the P2SVpnGateways in a subscription.",
  VirtualHubs_List: "Lists all the VirtualHubs in a subscription.",
  VirtualWans_List: "Lists all the VirtualWANs in a subscription.",
  VpnGateways_List: "Lists all the VpnGateways in a subscription.",
  VpnSites_List: "Lists all the VpnSites in a subscription.",
  P2sVpnGateways_ListByResourceGroup: "Lists all the P2SVpnGateways in a resource group.",
  P2sVpnGateways_Delete: "Deletes a virtual wan p2s vpn gateway.",
  P2sVpnGateways_Get: "Retrieves the details of a virtual wan p2s vpn gateway.",
  P2sVpnGateways_UpdateTags: "Updates virtual wan p2s vpn gateway tags.",
  P2sVpnGateways_CreateOrUpdate:
    "Creates a virtual wan p2s vpn gateway if it does not exist else updates the existing gateway.",
  P2sVpnGateways_GenerateVpnProfile:
    "Generates a VPN profile for a P2S client of the P2SVpnGateway in the specified resource group.",
  VirtualHubs_ListByResourceGroup: "Lists all the VirtualHubs in a resource group.",
  VirtualHubs_Delete: "Deletes a VirtualHub.",
  VirtualHubs_Get: "Retrieves the details of a VirtualHub.",
  VirtualHubs_UpdateTags: "Updates VirtualHub tags.",
  VirtualHubs_CreateOrUpdate:
    "Creates a VirtualHub resource if it does not exist else updates the existing VirtualHub.",
  HubVirtualNetworkConnections_List: "Retrieves the details of all HubVirtualNetworkConnections.",
  HubVirtualNetworkConnections_Get: "Retrieves the details of a HubVirtualNetworkConnection.",
  VirtualWans_ListByResourceGroup: "Lists all the VirtualWANs in a resource group.",
  VirtualWans_Delete: "Deletes a VirtualWAN.",
  VirtualWans_Get: "Retrieves the details of a VirtualWAN.",
  VirtualWans_UpdateTags: "Updates a VirtualWAN tags.",
  VirtualWans_CreateOrUpdate:
    "Creates a VirtualWAN resource if it does not exist else updates the existing VirtualWAN.",
  SupportedSecurityProviders: "Gives the supported security providers for the virtual wan.",
  VpnSitesConfiguration_Download:
    "Gives the sas-url to download the configurations for vpn-sites in a resource group.",
  P2sVpnServerConfigurations_ListByVirtualWan:
    "Retrieves all P2SVpnServerConfigurations for a particular VirtualWan.",
  P2sVpnServerConfigurations_Delete: "Deletes a P2SVpnServerConfiguration.",
  P2sVpnServerConfigurations_Get: "Retrieves the details of a P2SVpnServerConfiguration.",
  P2sVpnServerConfigurations_CreateOrUpdate:
    "Creates a P2SVpnServerConfiguration to associate with a VirtualWan if it does not exist else updates it.",
  VpnGateways_ListByResourceGroup: "Lists all the VpnGateways in a resource group.",
  VpnGateways_Delete: "Deletes a virtual wan vpn gateway.",
  VpnGateways_Get: "Retrieves the details of a virtual wan vpn gateway.",
  VpnGateways_UpdateTags: "Updates virtual wan vpn gateway tags.",
  VpnGateways_CreateOrUpdate:
    "Creates a virtual wan vpn gateway if it does not exist else updates the existing gateway.",
  VpnConnections_ListByVpnGateway:
    "Retrieves all vpn connections for a particular virtual wan vpn gateway.",
  VpnConnections_Delete: "Deletes a vpn connection.",
  VpnConnections_Get: "Retrieves the details of a vpn connection.",
  VpnConnections_CreateOrUpdate:
    "Creates a vpn connection to a scalable vpn gateway if it does not exist else updates it.",
  VpnSites_ListByResourceGroup: "Lists all the vpnSites in a resource group.",
  VpnSites_Delete: "Deletes a VpnSite.",
  VpnSites_Get: "Retrieves the details of a VPN site.",
  VpnSites_UpdateTags: "Updates VpnSite tags.",
  VpnSites_CreateOrUpdate:
    "Creates a VpnSite resource if it does not exist else updates the existing VpnSite.",
};
