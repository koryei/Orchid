/**
 * Typed method surface of the VirtualWAN client, one method per OpenAPI
 * operation. This interface is erased at build time and its members are
 * installed from the route table at load time.
 */
import type {
  GetVpnSitesConfigurationRequest,
  HubVirtualNetworkConnection,
  ListHubVirtualNetworkConnectionsResult,
  ListP2SVpnGatewaysResult,
  ListP2SVpnServerConfigurationsResult,
  ListVirtualHubsResult,
  ListVirtualWANsResult,
  ListVpnConnectionsResult,
  ListVpnGatewaysResult,
  ListVpnSitesResult,
  P2SVpnGateway,
  P2SVpnProfileParameters,
  P2SVpnServerConfiguration,
  RequestOptions,
  TagsObject,
  VirtualHub,
  VirtualWAN,
  VirtualWanSecurityProviders,
  VpnConnection,
  VpnGateway,
  VpnProfileResponse,
  VpnSite,
} from "./types";

/** Every operation of the VirtualWAN OpenAPI document as a typed method. */
export interface VirtualWanApi {
  p2sVpnGatewaysList(subscriptionId: string, options?: RequestOptions): Promise<ListP2SVpnGatewaysResult>;
  virtualHubsList(subscriptionId: string, options?: RequestOptions): Promise<ListVirtualHubsResult>;
  virtualWansList(subscriptionId: string, options?: RequestOptions): Promise<ListVirtualWANsResult>;
  vpnGatewaysList(subscriptionId: string, options?: RequestOptions): Promise<ListVpnGatewaysResult>;
  vpnSitesList(subscriptionId: string, options?: RequestOptions): Promise<ListVpnSitesResult>;
  p2sVpnGatewaysListByResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    options?: RequestOptions
  ): Promise<ListP2SVpnGatewaysResult>;
  p2sVpnGatewaysDelete(
    subscriptionId: string,
    resourceGroupName: string,
    gatewayName: string,
    options?: RequestOptions
  ): Promise<void>;
  p2sVpnGatewaysGet(
    subscriptionId: string,
    resourceGroupName: string,
    gatewayName: string,
    options?: RequestOptions
  ): Promise<P2SVpnGateway>;
  p2sVpnGatewaysUpdateTags(
    subscriptionId: string,
    resourceGroupName: string,
    gatewayName: string,
    body: TagsObject,
    options?: RequestOptions
  ): Promise<P2SVpnGateway>;
  p2sVpnGatewaysCreateOrUpdate(
    subscriptionId: string,
    resourceGroupName: string,
    gatewayName: string,
    body: P2SVpnGateway,
    options?: RequestOptions
  ): Promise<P2SVpnGateway>;
  p2sVpnGatewaysGenerateVpnProfile(
    subscriptionId: string,
    resourceGroupName: string,
    gatewayName: string,
    body: P2SVpnProfileParameters,
    options?: RequestOptions
  ): Promise<VpnProfileResponse>;
  p2sVpnGatewaysGetConnectionHealth(
    subscriptionId: string,
    resourceGroupName: string,
    gatewayName: string,
    options?: RequestOptions
  ): Promise<P2SVpnGateway>;
  virtualHubsListByResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    options?: RequestOptions
  ): Promise<ListVirtualHubsResult>;
  virtualHubsDelete(
    subscriptionId: string,
    resourceGroupName: string,
    virtualHubName: string,
    options?: RequestOptions
  ): Promise<void>;
  virtualHubsGet(
    subscriptionId: string,
    resourceGroupName: string,
    virtualHubName: string,
    options?: RequestOptions
  ): Promise<VirtualHub>;
  virtualHubsUpdateTags(
    subscriptionId: string,
    resourceGroupName: string,
    virtualHubName: string,
    body: TagsObject,
    options?: RequestOptions
  ): Promise<VirtualHub>;
  virtualHubsCreateOrUpdate(
    subscriptionId: string,
    resourceGroupName: string,
    virtualHubName: string,
    body: VirtualHub,
    options?: RequestOptions
  ): Promise<VirtualHub>;
  hubVirtualNetworkConnectionsList(
    subscriptionId: string,
    resourceGroupName: string,
    virtualHubName: string,
    options?: RequestOptions
  ): Promise<ListHubVirtualNetworkConnectionsResult>;
  hubVirtualNetworkConnectionsGet(
    subscriptionId: string,
    resourceGroupName: string,
    virtualHubName: string,
    connectionName: string,
    options?: RequestOptions
  ): Promise<HubVirtualNetworkConnection>;
  virtualWansListByResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    options?: RequestOptions
  ): Promise<ListVirtualWANsResult>;
  virtualWansDelete(
    subscriptionId: string,
    resourceGroupName: string,
    virtualWanName: string,
    options?: RequestOptions
  ): Promise<void>;
  virtualWansGet(
    subscriptionId: string,
    resourceGroupName: string,
    virtualWanName: string,
    options?: RequestOptions
  ): Promise<VirtualWAN>;
  virtualWansUpdateTags(
    subscriptionId: string,
    resourceGroupName: string,
    virtualWanName: string,
    body: TagsObject,
    options?: RequestOptions
  ): Promise<VirtualWAN>;
  virtualWansCreateOrUpdate(
    subscriptionId: string,
    resourceGroupName: string,
    virtualWanName: string,
    body: VirtualWAN,
    options?: RequestOptions
  ): Promise<VirtualWAN>;
  supportedSecurityProviders(
    subscriptionId: string,
    resourceGroupName: string,
    virtualWanName: string,
    options?: RequestOptions
  ): Promise<VirtualWanSecurityProviders>;
  vpnSitesConfigurationDownload(
    subscriptionId: string,
    resourceGroupName: string,
    virtualWanName: string,
    body: GetVpnSitesConfigurationRequest,
    options?: RequestOptions
  ): Promise<void>;
  p2sVpnServerConfigurationsListByVirtualWan(
    subscriptionId: string,
    resourceGroupName: string,
    virtualWanName: string,
    options?: RequestOptions
  ): Promise<ListP2SVpnServerConfigurationsResult>;
  p2sVpnServerConfigurationsDelete(
    subscriptionId: string,
    resourceGroupName: string,
    virtualWanName: string,
    p2sVpnServerConfigurationName: string,
    options?: RequestOptions
  ): Promise<void>;
  p2sVpnServerConfigurationsGet(
    subscriptionId: string,
    resourceGroupName: string,
    virtualWanName: string,
    p2sVpnServerConfigurationName: string,
    options?: RequestOptions
  ): Promise<P2SVpnServerConfiguration>;
  p2sVpnServerConfigurationsCreateOrUpdate(
    subscriptionId: string,
    resourceGroupName: string,
    virtualWanName: string,
    p2sVpnServerConfigurationName: string,
    body: P2SVpnServerConfiguration,
    options?: RequestOptions
  ): Promise<P2SVpnServerConfiguration>;
  vpnGatewaysListByResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    options?: RequestOptions
  ): Promise<ListVpnGatewaysResult>;
  vpnGatewaysDelete(
    subscriptionId: string,
    resourceGroupName: string,
    gatewayName: string,
    options?: RequestOptions
  ): Promise<void>;
  vpnGatewaysGet(
    subscriptionId: string,
    resourceGroupName: string,
    gatewayName: string,
    options?: RequestOptions
  ): Promise<VpnGateway>;
  vpnGatewaysUpdateTags(
    subscriptionId: string,
    resourceGroupName: string,
    gatewayName: string,
    body: TagsObject,
    options?: RequestOptions
  ): Promise<VpnGateway>;
  vpnGatewaysCreateOrUpdate(
    subscriptionId: string,
    resourceGroupName: string,
    gatewayName: string,
    body: VpnGateway,
    options?: RequestOptions
  ): Promise<VpnGateway>;
  vpnGatewaysReset(
    subscriptionId: string,
    resourceGroupName: string,
    gatewayName: string,
    options?: RequestOptions
  ): Promise<VpnGateway>;
  vpnConnectionsListByVpnGateway(
    subscriptionId: string,
    resourceGroupName: string,
    gatewayName: string,
    options?: RequestOptions
  ): Promise<ListVpnConnectionsResult>;
  vpnConnectionsDelete(
    subscriptionId: string,
    resourceGroupName: string,
    gatewayName: string,
    connectionName: string,
    options?: RequestOptions
  ): Promise<void>;
  vpnConnectionsGet(
    subscriptionId: string,
    resourceGroupName: string,
    gatewayName: string,
    connectionName: string,
    options?: RequestOptions
  ): Promise<VpnConnection>;
  vpnConnectionsCreateOrUpdate(
    subscriptionId: string,
    resourceGroupName: string,
    gatewayName: string,
    connectionName: string,
    body: VpnConnection,
    options?: RequestOptions
  ): Promise<VpnConnection>;
  vpnSitesListByResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    options?: RequestOptions
  ): Promise<ListVpnSitesResult>;
  vpnSitesDelete(
    subscriptionId: string,
    resourceGroupName: string,
    vpnSiteName: string,
    options?: RequestOptions
  ): Promise<void>;
  vpnSitesGet(
    subscriptionId: string,
    resourceGroupName: string,
    vpnSiteName: string,
    options?: RequestOptions
  ): Promise<VpnSite>;
  vpnSitesUpdateTags(
    subscriptionId: string,
    resourceGroupName: string,
    vpnSiteName: string,
    body: TagsObject,
    options?: RequestOptions
  ): Promise<VpnSite>;
  vpnSitesCreateOrUpdate(
    subscriptionId: string,
    resourceGroupName: string,
    vpnSiteName: string,
    body: VpnSite,
    options?: RequestOptions
  ): Promise<VpnSite>;
}

/** Alias kept for the client module's declaration merge. */
export type ApiSurface = VirtualWanApi;
