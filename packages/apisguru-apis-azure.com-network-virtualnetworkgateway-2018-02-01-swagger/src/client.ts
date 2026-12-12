/**
 * Zero-dependency TypeScript SDK for the Azure Virtual Network Gateway API.
 *
 * The transport, its safety checks and the endpoint table live in the shared
 * `@factory/core` kit for this API; this module is the package-facing surface.
 */
export {
  ApiError,
  SDK_ENDPOINTS,
  VirtualNetworkGatewayClient,
  assertSafeValue,
  createClient,
  fillPath,
  redactSecrets,
  sanitizeHeaderValue,
  type CallOptions,
  type ClientOptions,
  type EndpointSpec,
  type FetchLike,
  type OpMethods,
  type QueryValue,
  type RequestOptions,
  type TokenProvider,
} from "@factory/core/kits/apisguru-apis-azure.com-network-virtualnetworkgateway-2018-02-01-swagger/client-kit";

export type {
  AddressSpace,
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
  LocalNetworkGatewayProperties,
  OperationOutcome,
  ResourceEnvelope,
  SubResource,
  TagsObject,
  TunnelConnectionHealth,
  VirtualNetworkGateway,
  VirtualNetworkGatewayConnection,
  VirtualNetworkGatewayConnectionListResult,
  VirtualNetworkGatewayConnectionProperties,
  VirtualNetworkGatewayListConnectionsResult,
  VirtualNetworkGatewayListResult,
  VirtualNetworkGatewayProperties,
  VirtualNetworkGatewaySku,
  VpnClientConfiguration,
  VpnClientIPsecParameters,
  VpnClientParameters,
  VpnDeviceScriptParameters,
} from "@factory/core/kits/apisguru-apis-azure.com-network-virtualnetworkgateway-2018-02-01-swagger/models";
