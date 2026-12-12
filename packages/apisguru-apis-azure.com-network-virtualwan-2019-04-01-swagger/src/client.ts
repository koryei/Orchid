/**
 * Zero-dependency TypeScript SDK for the Azure VirtualWAN management API
 * (`apisguru-apis-azure.com-network-virtualwan-2019-04-01-swagger`).
 *
 * The request engine, the route table and the typed method surface live in
 * `@factory/core`, shared with the sibling Azure packages; this module only
 * re-exports them under the names this package publishes.
 */
import { VIRTUAL_WAN_ENDPOINTS } from "@factory/core/kits/apisguru-apis-azure.com-network-virtualwan-2019-04-01-swagger/endpoints";
import type { EndpointSpec } from "@factory/core/kits/apisguru-apis-azure.com-network-virtualwan-2019-04-01-swagger/types";

export {
  ApiError,
  DEFAULT_API_VERSION,
  DEFAULT_BASE_URL,
  VirtualWanClient,
  assertSafePayload,
  createClient,
  fillArgs,
  redactSecrets,
} from "@factory/core/kits/apisguru-apis-azure.com-network-virtualwan-2019-04-01-swagger/client";

export type {
  AddressSpace,
  BgpSettings,
  ClientOptions,
  DeviceProperties,
  EndpointSpec,
  FetchLike,
  GetVpnSitesConfigurationRequest,
  HubVirtualNetworkConnection,
  HubVirtualNetworkConnectionProperties,
  IpsecPolicy,
  ListHubVirtualNetworkConnectionsResult,
  ListP2SVpnGatewaysResult,
  ListP2SVpnServerConfigurationsResult,
  ListVirtualHubsResult,
  ListVirtualWANsResult,
  ListVpnConnectionsResult,
  ListVpnGatewaysResult,
  ListVpnSitesResult,
  P2SVpnGateway,
  P2SVpnGatewayProperties,
  P2SVpnProfileParameters,
  P2SVpnServerConfigRadiusClientRootCertificate,
  P2SVpnServerConfigRadiusServerRootCertificate,
  P2SVpnServerConfigVpnClientRevokedCertificate,
  P2SVpnServerConfigVpnClientRootCertificate,
  P2SVpnServerConfiguration,
  P2SVpnServerConfigurationProperties,
  QueryValue,
  RequestOptions,
  SubResource,
  TagsObject,
  VirtualHub,
  VirtualHubProperties,
  VirtualHubRoute,
  VirtualHubRouteTable,
  VirtualWAN,
  VirtualWanProperties,
  VirtualWanSecurityProvider,
  VirtualWanSecurityProviders,
  VpnClientConnectionHealth,
  VpnConnection,
  VpnConnectionProperties,
  VpnGateway,
  VpnGatewayProperties,
  VpnProfileResponse,
  VpnSite,
  VpnSiteProperties,
} from "@factory/core/kits/apisguru-apis-azure.com-network-virtualwan-2019-04-01-swagger/types";

/** 100% of the operations defined in the VirtualWAN OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = VIRTUAL_WAN_ENDPOINTS;
