/** Typed method surface of the SDK client: one method per OpenAPI operation. */
import {
  type BgpPeerStatusListResult,
  type ConnectionParams,
  type ConnectionResetSharedKey,
  type ConnectionSharedKey,
  type GatewayRouteListResult,
  type GetAdvertisedRoutesParams,
  type GetBgpPeerStatusParams,
  type LocalNetworkGateway,
  type LocalNetworkGatewayListResult,
  type LocalNetworkGatewayParams,
  type RequestOptions,
  type ResetParams,
  type ResourceGroupParams,
  type TagsObject,
  type VirtualNetworkGateway,
  type VirtualNetworkGatewayConnection,
  type VirtualNetworkGatewayConnectionListEntity,
  type VirtualNetworkGatewayConnectionListResult,
  type VirtualNetworkGatewayListConnectionsResult,
  type VirtualNetworkGatewayListResult,
  type VirtualNetworkGatewayParams,
  type VpnClientParameters,
  type VpnDeviceScriptParameters,
} from "./types";

export interface OrchidOperations {
  virtualNetworkGatewayConnectionsList(
    p: ResourceGroupParams,
    o?: RequestOptions
  ): Promise<VirtualNetworkGatewayConnectionListResult>;
  virtualNetworkGatewayConnectionsDelete(p: ConnectionParams, o?: RequestOptions): Promise<void>;
  virtualNetworkGatewayConnectionsGet(
    p: ConnectionParams,
    o?: RequestOptions
  ): Promise<VirtualNetworkGatewayConnection>;
  virtualNetworkGatewayConnectionsUpdateTags(
    p: ConnectionParams,
    body: TagsObject,
    o?: RequestOptions
  ): Promise<VirtualNetworkGatewayConnectionListEntity>;
  virtualNetworkGatewayConnectionsCreateOrUpdate(
    p: ConnectionParams,
    body: VirtualNetworkGatewayConnection,
    o?: RequestOptions
  ): Promise<VirtualNetworkGatewayConnection>;
  virtualNetworkGatewayConnectionsGetSharedKey(
    p: ConnectionParams,
    o?: RequestOptions
  ): Promise<ConnectionSharedKey>;
  virtualNetworkGatewayConnectionsSetSharedKey(
    p: ConnectionParams,
    body: ConnectionSharedKey,
    o?: RequestOptions
  ): Promise<ConnectionSharedKey>;
  virtualNetworkGatewayConnectionsResetSharedKey(
    p: ConnectionParams,
    body: ConnectionResetSharedKey,
    o?: RequestOptions
  ): Promise<ConnectionResetSharedKey>;
  virtualNetworkGatewaysVpnDeviceConfigurationScript(
    p: ConnectionParams,
    body: VpnDeviceScriptParameters,
    o?: RequestOptions
  ): Promise<string>;
  localNetworkGatewaysList(p: ResourceGroupParams, o?: RequestOptions): Promise<LocalNetworkGatewayListResult>;
  localNetworkGatewaysDelete(p: LocalNetworkGatewayParams, o?: RequestOptions): Promise<void>;
  localNetworkGatewaysGet(p: LocalNetworkGatewayParams, o?: RequestOptions): Promise<LocalNetworkGateway>;
  localNetworkGatewaysUpdateTags(
    p: LocalNetworkGatewayParams,
    body: TagsObject,
    o?: RequestOptions
  ): Promise<LocalNetworkGateway>;
  localNetworkGatewaysCreateOrUpdate(
    p: LocalNetworkGatewayParams,
    body: LocalNetworkGateway,
    o?: RequestOptions
  ): Promise<LocalNetworkGateway>;
  virtualNetworkGatewaysList(p: ResourceGroupParams, o?: RequestOptions): Promise<VirtualNetworkGatewayListResult>;
  virtualNetworkGatewaysDelete(p: VirtualNetworkGatewayParams, o?: RequestOptions): Promise<void>;
  virtualNetworkGatewaysGet(p: VirtualNetworkGatewayParams, o?: RequestOptions): Promise<VirtualNetworkGateway>;
  virtualNetworkGatewaysUpdateTags(
    p: VirtualNetworkGatewayParams,
    body: TagsObject,
    o?: RequestOptions
  ): Promise<VirtualNetworkGateway>;
  virtualNetworkGatewaysCreateOrUpdate(
    p: VirtualNetworkGatewayParams,
    body: VirtualNetworkGateway,
    o?: RequestOptions
  ): Promise<VirtualNetworkGateway>;
  virtualNetworkGatewaysListConnections(
    p: VirtualNetworkGatewayParams,
    o?: RequestOptions
  ): Promise<VirtualNetworkGatewayListConnectionsResult>;
  virtualNetworkGatewaysGeneratevpnclientpackage(
    p: VirtualNetworkGatewayParams,
    body: VpnClientParameters,
    o?: RequestOptions
  ): Promise<string>;
  virtualNetworkGatewaysGenerateVpnProfile(
    p: VirtualNetworkGatewayParams,
    body: VpnClientParameters,
    o?: RequestOptions
  ): Promise<string>;
  virtualNetworkGatewaysGetAdvertisedRoutes(
    p: GetAdvertisedRoutesParams,
    o?: RequestOptions
  ): Promise<GatewayRouteListResult>;
  virtualNetworkGatewaysGetBgpPeerStatus(
    p: GetBgpPeerStatusParams,
    o?: RequestOptions
  ): Promise<BgpPeerStatusListResult>;
  virtualNetworkGatewaysGetLearnedRoutes(
    p: VirtualNetworkGatewayParams,
    o?: RequestOptions
  ): Promise<GatewayRouteListResult>;
  virtualNetworkGatewaysGetVpnProfilePackageUrl(
    p: VirtualNetworkGatewayParams,
    o?: RequestOptions
  ): Promise<string>;
  virtualNetworkGatewaysReset(p: ResetParams, o?: RequestOptions): Promise<VirtualNetworkGateway>;
  virtualNetworkGatewaysSupportedVpnDevices(p: VirtualNetworkGatewayParams, o?: RequestOptions): Promise<string>;
}
