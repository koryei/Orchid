export {
  ApiError,
  MAX_PATH_PARAM_LENGTH,
  MAX_PAYLOAD_DEPTH,
  MAX_REQUEST_BODY_BYTES,
  MAX_RESPONSE_BODY_BYTES,
  isPlainObject,
  parseBody,
  redactSecrets,
  redactText,
  sanitizeHeaderName,
  sanitizeHeaderValue,
  sanitizePathParam,
  sanitizePayload,
  sanitizeQueryValue,
  sleep,
} from "@factory/core/kits/apisguru-apis-azure.com-network-virtualnetworkgateway-2019-04-01-swagger/guards";

export {
  DEFAULT_API_VERSION,
  DEFAULT_BASE_URL,
  OrchidClient,
  createClient,
} from "@factory/core/kits/apisguru-apis-azure.com-network-virtualnetworkgateway-2019-04-01-swagger/operations";

export {
  OPERATION_IDS,
  StrictOrchidClient,
  isKnownOperation,
} from "@factory/core/kits/apisguru-apis-azure.com-network-virtualnetworkgateway-2019-04-01-swagger/operations-strict";

export { SDK_ENDPOINTS } from "@factory/core/kits/apisguru-apis-azure.com-network-virtualnetworkgateway-2019-04-01-swagger/client";
export type {
  EndpointSpec,
  FetchLike,
  PathValue,
  QueryValue,
} from "@factory/core/kits/apisguru-apis-azure.com-network-virtualnetworkgateway-2019-04-01-swagger/client";

export type {
  AddressSpace,
  BgpPeerStatus,
  BgpPeerStatusListResult,
  BgpSettings,
  ClientOptions,
  ConnectionParams,
  ConnectionResetSharedKey,
  ConnectionSharedKey,
  GatewayRoute,
  GatewayRouteListResult,
  IpsecPolicy,
  LocalNetworkGateway,
  LocalNetworkGatewayListResult,
  LocalNetworkGatewayParams,
  RequestOptions,
  Resource,
  SubResource,
  TagsObject,
  TunnelConnectionHealth,
  VirtualNetworkGateway,
  VirtualNetworkGatewayConnection,
  VirtualNetworkGatewayConnectionListEntity,
  VirtualNetworkGatewayConnectionListResult,
  VirtualNetworkGatewayConnectionPropertiesFormat,
  VirtualNetworkGatewayIPConfiguration,
  VirtualNetworkGatewayListConnectionsResult,
  VirtualNetworkGatewayListResult,
  VirtualNetworkGatewayParams,
  VirtualNetworkGatewayPropertiesFormat,
  VirtualNetworkGatewaySku,
  VpnClientConfiguration,
  VpnClientConnectionHealthDetail,
  VpnClientConnectionHealthDetailListResult,
  VpnClientIPsecParameters,
  VpnClientParameters,
  VpnDeviceScriptParameters,
} from "@factory/core/kits/apisguru-apis-azure.com-network-virtualnetworkgateway-2019-04-01-swagger/types";
