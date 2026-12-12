/**
 * Path and query parameter shapes of the VirtualWAN operations. Each scope
 * names the path parameters of one URL depth; each params shape adds the
 * optional query parameters of the call.
 */

/** Query parameters shared by every operation. */
export interface QueryParams {
  apiVersion?: string;
}

/** Path parameters addressing a subscription scope. */
export interface SubscriptionScope {
  subscriptionId: string;
}

/** Path parameters addressing a resource-group scope. */
export interface ResourceGroupScope extends SubscriptionScope {
  resourceGroupName: string;
}

/** Path parameters addressing a named gateway. */
export interface GatewayNameScope extends ResourceGroupScope {
  gatewayName: string;
}

/** Path parameters addressing a named virtual hub. */
export interface VirtualHubNameScope extends ResourceGroupScope {
  virtualHubName: string;
}

/** Path parameters addressing a hub virtual network connection. */
export interface HubConnectionScope extends VirtualHubNameScope {
  connectionName: string;
}

/** Path parameters addressing a VirtualWAN by its `VirtualWANName` segment. */
export interface VirtualWanNameScope extends ResourceGroupScope {
  VirtualWANName: string;
}

/** Path parameters addressing a VirtualWAN by its `virtualWanName` segment. */
export interface VirtualWanLowerScope extends ResourceGroupScope {
  virtualWanName: string;
}

/** Path parameters addressing a P2SVpnServerConfiguration. */
export interface P2SVpnServerConfigurationScope extends VirtualWanLowerScope {
  p2SVpnServerConfigurationName: string;
}

/** Path parameters addressing a VPN connection. */
export interface VpnConnectionScope extends GatewayNameScope {
  connectionName: string;
}

/** Path parameters addressing a VpnSite. */
export interface VpnSiteNameScope extends ResourceGroupScope {
  vpnSiteName: string;
}

/** Options accepted by subscription-scoped operations. */
export interface ScopedParams extends QueryParams, SubscriptionScope {}

/** Options accepted by resource-group scoped operations. */
export interface ResourceGroupParams extends QueryParams, ResourceGroupScope {}

/** Options accepted by gateway-scoped operations. */
export interface GatewayParams extends QueryParams, GatewayNameScope {}

/** Options accepted by virtual-hub-scoped operations. */
export interface VirtualHubParams extends QueryParams, VirtualHubNameScope {}

/** Options accepted by hub-connection operations. */
export interface HubConnectionParams extends QueryParams, HubConnectionScope {}

/** Options accepted by VirtualWAN operations using `VirtualWANName`. */
export interface VirtualWanNameParams extends QueryParams, VirtualWanNameScope {}

/** Options accepted by VirtualWAN operations using `virtualWANName`. */
export interface VirtualWanUpperParams extends QueryParams, ResourceGroupScope {
  virtualWANName: string;
}

/** Options accepted by VirtualWAN operations using `virtualWanName`. */
export interface VirtualWanLowerParams extends QueryParams, VirtualWanLowerScope {}

/** Options accepted by P2SVpnServerConfiguration operations. */
export interface P2SVpnServerConfigurationParams
  extends QueryParams,
    P2SVpnServerConfigurationScope {}

/** Options accepted by VPN connection operations. */
export interface VpnConnectionParams extends QueryParams, VpnConnectionScope {}

/** Options accepted by VpnSite operations. */
export interface VpnSiteParams extends QueryParams, VpnSiteNameScope {}
