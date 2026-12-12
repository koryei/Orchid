/**
 * Zero-dependency TypeScript SDK for the Azure Virtual Network Gateway API
 * (`apisguru-apis-azure.com-network-virtualnetworkgateway-2019-07-01-swagger`).
 *
 * Connections, local network gateways, virtual network gateways, shared keys,
 * packet capture, VPN client packages and BGP/routing operations, using only
 * Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 *
 * The table-driven engine, the hardened guards and the operation table live in
 * `@factory/core`, so the SDK, the MCP server and every sibling Azure package
 * share one implementation. The named methods below are one-line bindings onto
 * the shared operation table.
 */
import { VirtualNetworkGatewayClient as Engine } from "@factory/core/kits/apisguru-apis-azure.com-network-virtualnetworkgateway-2019-07-01-swagger/client";
import { SDK_ENDPOINTS as ENDPOINTS } from "@factory/core/kits/apisguru-apis-azure.com-network-virtualnetworkgateway-2019-07-01-swagger/routes";
import type {
  BgpPeerStatusListResult,
  ConnectionResetSharedKey,
  ConnectionSharedKey,
  GatewayRouteListResult,
  LocalNetworkGateway,
  LocalNetworkGatewayListResult,
  TagsObject,
  VirtualNetworkGateway,
  VirtualNetworkGatewayConnection,
  VirtualNetworkGatewayConnectionListResult,
  VirtualNetworkGatewayListConnectionsResult,
  VirtualNetworkGatewayListResult,
  VpnClientConnectionHealthDetailListResult,
  VpnClientIPsecParameters,
  VpnClientParameters,
  VpnDeviceScriptParameters,
  VpnPacketCaptureStartParameters,
  VpnPacketCaptureStopParameters,
} from "@factory/core/kits/apisguru-apis-azure.com-network-virtualnetworkgateway-2019-07-01-swagger/models";
import type {
  ClientOptions,
  ConnectionParams,
  EndpointSpec,
  LocalNetworkGatewayParams,
  RequestOptions,
  ResourceGroupParams,
  VirtualNetworkGatewayParams,
} from "@factory/core/kits/apisguru-apis-azure.com-network-virtualnetworkgateway-2019-07-01-swagger/types";

export {
  ApiError,
  DEFAULT_BASE_URL,
  UnsafeInputError,
  VirtualNetworkGatewayClient,
  encodeSegment,
  redactSecrets,
  retryAfterMs,
} from "@factory/core/kits/apisguru-apis-azure.com-network-virtualnetworkgateway-2019-07-01-swagger/client";

export { ARM } from "@factory/core/kits/apisguru-apis-azure.com-network-virtualnetworkgateway-2019-07-01-swagger/routes";

export type {
  AddressSpace,
  ArmResource,
  BgpPeerStatus,
  BgpPeerStatusListResult,
  BgpSettings,
  ConnectionResetSharedKey,
  ConnectionSharedKey,
  GatewayRoute,
  GatewayRouteListResult,
  IpsecPolicy,
  LocalNetworkGateway,
  LocalNetworkGatewayListResult,
  LocalNetworkGatewayPropertiesFormat,
  TagsObject,
  TunnelConnectionHealth,
  VirtualNetworkConnectionGatewayReference,
  VirtualNetworkGateway,
  VirtualNetworkGatewayConnection,
  VirtualNetworkGatewayConnectionListEntity,
  VirtualNetworkGatewayConnectionListResult,
  VirtualNetworkGatewayConnectionPropertiesFormat,
  VirtualNetworkGatewayIPConfiguration,
  VirtualNetworkGatewayListConnectionsResult,
  VirtualNetworkGatewayListResult,
  VirtualNetworkGatewayPropertiesFormat,
  VirtualNetworkGatewaySku,
  VpnClientConfiguration,
  VpnClientConnectionHealthDetail,
  VpnClientConnectionHealthDetailListResult,
  VpnClientIPsecParameters,
  VpnClientParameters,
  VpnClientRevokedCertificate,
  VpnClientRootCertificate,
  VpnDeviceScriptParameters,
  VpnPacketCaptureStartParameters,
  VpnPacketCaptureStopParameters,
} from "@factory/core/kits/apisguru-apis-azure.com-network-virtualnetworkgateway-2019-07-01-swagger/models";

export type {
  ClientOptions,
  ConnectionParams,
  EndpointSpec,
  FetchLike,
  LocalNetworkGatewayParams,
  QueryValue,
  RequestOptions,
  ResourceGroupParams,
  SubscriptionParams,
  VirtualNetworkGatewayParams,
} from "@factory/core/kits/apisguru-apis-azure.com-network-virtualnetworkgateway-2019-07-01-swagger/types";

/** 100% of the operations defined in the Virtual Network Gateway OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ENDPOINTS;

/** Named SDK surface: every method binds one row of the shared operation table. */
export class OrchidClient extends Engine {
  /** `GET /connections` - list every connection in a resource group. */
  listConnections(p: ResourceGroupParams, o?: RequestOptions): Promise<VirtualNetworkGatewayConnectionListResult> {
    return this.op(0, p, o);
  }

  /** `DELETE /connections/{name}` - delete a connection. */
  async deleteConnection(p: ConnectionParams, o?: RequestOptions): Promise<void> {
    await this.op(1, p, o);
  }

  /** `GET /connections/{name}` - get a connection. */
  getConnection(p: ConnectionParams, o?: RequestOptions): Promise<VirtualNetworkGatewayConnection> {
    return this.op(2, p, o);
  }

  /** `PATCH /connections/{name}` - update connection tags. */
  updateConnectionTags(p: ConnectionParams, body: TagsObject, o?: RequestOptions): Promise<VirtualNetworkGatewayConnection> {
    return this.op(3, p, o, body);
  }

  /** `PUT /connections/{name}` - create or update a connection. */
  createOrUpdateConnection(
    p: ConnectionParams,
    body: VirtualNetworkGatewayConnection,
    o?: RequestOptions
  ): Promise<VirtualNetworkGatewayConnection> {
    return this.op(4, p, o, body);
  }

  /** `GET /connections/{name}/sharedkey` - read the connection shared key. */
  getConnectionSharedKey(p: ConnectionParams, o?: RequestOptions): Promise<ConnectionSharedKey> {
    return this.op(5, p, o);
  }

  /** `PUT /connections/{name}/sharedkey` - set the connection shared key. */
  setConnectionSharedKey(p: ConnectionParams, body: ConnectionSharedKey, o?: RequestOptions): Promise<ConnectionSharedKey> {
    return this.op(6, p, o, body);
  }

  /** `POST /connections/{name}/sharedkey/reset` - reset the connection shared key. */
  resetConnectionSharedKey(
    p: ConnectionParams,
    body: ConnectionResetSharedKey,
    o?: RequestOptions
  ): Promise<ConnectionResetSharedKey> {
    return this.op(7, p, o, body);
  }

  /** `POST /connections/{name}/startPacketCapture` - start capture on a connection. */
  startConnectionPacketCapture(
    p: ConnectionParams,
    body?: VpnPacketCaptureStartParameters,
    o?: RequestOptions
  ): Promise<string> {
    return this.op(8, p, o, body);
  }

  /** `POST /connections/{name}/stopPacketCapture` - stop capture on a connection. */
  stopConnectionPacketCapture(
    p: ConnectionParams,
    body: VpnPacketCaptureStopParameters,
    o?: RequestOptions
  ): Promise<string> {
    return this.op(9, p, o, body);
  }

  /** `POST /connections/{name}/vpndeviceconfigurationscript` - VPN device script. */
  vpnDeviceConfigurationScript(
    p: ConnectionParams,
    body: VpnDeviceScriptParameters,
    o?: RequestOptions
  ): Promise<string> {
    return this.op(10, p, o, body);
  }

  /** `GET /localNetworkGateways` - list local network gateways. */
  listLocalNetworkGateways(p: ResourceGroupParams, o?: RequestOptions): Promise<LocalNetworkGatewayListResult> {
    return this.op(11, p, o);
  }

  /** `DELETE /localNetworkGateways/{name}` - delete a local network gateway. */
  async deleteLocalNetworkGateway(p: LocalNetworkGatewayParams, o?: RequestOptions): Promise<void> {
    await this.op(12, p, o);
  }

  /** `GET /localNetworkGateways/{name}` - get a local network gateway. */
  getLocalNetworkGateway(p: LocalNetworkGatewayParams, o?: RequestOptions): Promise<LocalNetworkGateway> {
    return this.op(13, p, o);
  }

  /** `PATCH /localNetworkGateways/{name}` - update local network gateway tags. */
  updateLocalNetworkGatewayTags(
    p: LocalNetworkGatewayParams,
    body: TagsObject,
    o?: RequestOptions
  ): Promise<LocalNetworkGateway> {
    return this.op(14, p, o, body);
  }

  /** `PUT /localNetworkGateways/{name}` - create or update a local network gateway. */
  createOrUpdateLocalNetworkGateway(
    p: LocalNetworkGatewayParams,
    body: LocalNetworkGateway,
    o?: RequestOptions
  ): Promise<LocalNetworkGateway> {
    return this.op(15, p, o, body);
  }

  /** `GET /virtualNetworkGateways` - list virtual network gateways. */
  listVirtualNetworkGateways(p: ResourceGroupParams, o?: RequestOptions): Promise<VirtualNetworkGatewayListResult> {
    return this.op(16, p, o);
  }

  /** `DELETE /virtualNetworkGateways/{name}` - delete a virtual network gateway. */
  async deleteVirtualNetworkGateway(p: VirtualNetworkGatewayParams, o?: RequestOptions): Promise<void> {
    await this.op(17, p, o);
  }

  /** `GET /virtualNetworkGateways/{name}` - get a virtual network gateway. */
  getVirtualNetworkGateway(p: VirtualNetworkGatewayParams, o?: RequestOptions): Promise<VirtualNetworkGateway> {
    return this.op(18, p, o);
  }

  /** `PATCH /virtualNetworkGateways/{name}` - update virtual network gateway tags. */
  updateVirtualNetworkGatewayTags(
    p: VirtualNetworkGatewayParams,
    body: TagsObject,
    o?: RequestOptions
  ): Promise<VirtualNetworkGateway> {
    return this.op(19, p, o, body);
  }

  /** `PUT /virtualNetworkGateways/{name}` - create or update a virtual network gateway. */
  createOrUpdateVirtualNetworkGateway(
    p: VirtualNetworkGatewayParams,
    body: VirtualNetworkGateway,
    o?: RequestOptions
  ): Promise<VirtualNetworkGateway> {
    return this.op(20, p, o, body);
  }

  /** `GET /virtualNetworkGateways/{name}/connections` - list gateway connections. */
  listVirtualNetworkGatewayConnections(
    p: VirtualNetworkGatewayParams,
    o?: RequestOptions
  ): Promise<VirtualNetworkGatewayListConnectionsResult> {
    return this.op(21, p, o);
  }

  /** `POST /virtualNetworkGateways/{name}/generatevpnclientpackage` - VPN client package. */
  generateVpnClientPackage(p: VirtualNetworkGatewayParams, body: VpnClientParameters, o?: RequestOptions): Promise<string> {
    return this.op(22, p, o, body);
  }

  /** `POST /virtualNetworkGateways/{name}/generatevpnprofile` - VPN profile. */
  generateVpnProfile(p: VirtualNetworkGatewayParams, body: VpnClientParameters, o?: RequestOptions): Promise<string> {
    return this.op(23, p, o, body);
  }

  /** `POST /virtualNetworkGateways/{name}/getAdvertisedRoutes` - advertised routes. */
  getAdvertisedRoutes(p: VirtualNetworkGatewayParams, peer: string, o?: RequestOptions): Promise<GatewayRouteListResult> {
    return this.op(24, p, o, undefined, { peer });
  }

  /** `POST /virtualNetworkGateways/{name}/getBgpPeerStatus` - BGP peer status. */
  getBgpPeerStatus(p: VirtualNetworkGatewayParams, peer?: string, o?: RequestOptions): Promise<BgpPeerStatusListResult> {
    return this.op(25, p, o, undefined, { peer });
  }

  /** `POST /virtualNetworkGateways/{name}/getLearnedRoutes` - learned routes. */
  getLearnedRoutes(p: VirtualNetworkGatewayParams, o?: RequestOptions): Promise<GatewayRouteListResult> {
    return this.op(26, p, o);
  }

  /** `POST /virtualNetworkGateways/{name}/getVpnClientConnectionHealth` - P2S health. */
  getVpnClientConnectionHealth(
    p: VirtualNetworkGatewayParams,
    o?: RequestOptions
  ): Promise<VpnClientConnectionHealthDetailListResult> {
    return this.op(27, p, o);
  }

  /** `POST /virtualNetworkGateways/{name}/getvpnclientipsecparameters` - P2S IPSec parameters. */
  getVpnClientIpsecParameters(p: VirtualNetworkGatewayParams, o?: RequestOptions): Promise<VpnClientIPsecParameters> {
    return this.op(28, p, o);
  }

  /** `POST /virtualNetworkGateways/{name}/getvpnprofilepackageurl` - profile package URL. */
  getVpnProfilePackageUrl(p: VirtualNetworkGatewayParams, o?: RequestOptions): Promise<string> {
    return this.op(29, p, o);
  }

  /** `POST /virtualNetworkGateways/{name}/reset` - reset the primary gateway instance. */
  resetVirtualNetworkGateway(
    p: VirtualNetworkGatewayParams,
    gatewayVip?: string,
    o?: RequestOptions
  ): Promise<VirtualNetworkGateway> {
    return this.op(30, p, o, undefined, { gatewayVip });
  }

  /** `POST /virtualNetworkGateways/{name}/resetvpnclientsharedkey` - reset VPN client key. */
  async resetVpnClientSharedKey(p: VirtualNetworkGatewayParams, o?: RequestOptions): Promise<void> {
    await this.op(31, p, o);
  }

  /** `POST /virtualNetworkGateways/{name}/setvpnclientipsecparameters` - set P2S IPSec. */
  setVpnClientIpsecParameters(
    p: VirtualNetworkGatewayParams,
    body: VpnClientIPsecParameters,
    o?: RequestOptions
  ): Promise<VpnClientIPsecParameters> {
    return this.op(32, p, o, body);
  }

  /** `POST /virtualNetworkGateways/{name}/startPacketCapture` - start capture on a gateway. */
  startVirtualNetworkGatewayPacketCapture(
    p: VirtualNetworkGatewayParams,
    body?: VpnPacketCaptureStartParameters,
    o?: RequestOptions
  ): Promise<string> {
    return this.op(33, p, o, body);
  }

  /** `POST /virtualNetworkGateways/{name}/stopPacketCapture` - stop capture on a gateway. */
  stopVirtualNetworkGatewayPacketCapture(
    p: VirtualNetworkGatewayParams,
    body: VpnPacketCaptureStopParameters,
    o?: RequestOptions
  ): Promise<string> {
    return this.op(34, p, o, body);
  }

  /** `POST /virtualNetworkGateways/{name}/supportedvpndevices` - supported VPN devices XML. */
  supportedVpnDevices(p: VirtualNetworkGatewayParams, o?: RequestOptions): Promise<string> {
    return this.op(35, p, o);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
