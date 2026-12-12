/**
 * Zero-dependency TypeScript SDK for the Azure Network Management API
 * (virtual networks, subnets and peerings) version 2017-03-01.
 *
 * The request engine, the hostile-input guards and the endpoint manifest live
 * in `@factory/core`, shared with the sibling Azure packages; this module
 * re-exports them under the names this package publishes.
 */
import { SDK_ENDPOINTS as VIRTUAL_NETWORK_ENDPOINTS } from "@factory/core/kits/apisguru-apis-azure.com-network-virtualnetwork-2017-03-01-swagger/client";
import type { EndpointSpec } from "@factory/core/kits/apisguru-apis-azure.com-network-virtualnetwork-2017-03-01-swagger/types";

export {
  OrchidClient,
  createClient,
} from "@factory/core/kits/apisguru-apis-azure.com-network-virtualnetwork-2017-03-01-swagger/sdk";

export {
  ApiError,
  SecurityError,
  TokenRefresher,
  assertPayloadSize,
  assertSafeJsonDepth,
  redactSecrets,
} from "@factory/core/kits/apisguru-apis-azure.com-network-virtualnetwork-2017-03-01-swagger/transport";

export type {
  AddressSpace,
  AzureResource,
  ClientOptions,
  DhcpOptions,
  EndpointSpec,
  FetchLike,
  IPAddressAvailabilityResult,
  QueryValue,
  RequestOptions,
  Subnet,
  SubnetListResult,
  VirtualNetwork,
  VirtualNetworkListResult,
  VirtualNetworkListUsageResult,
  VirtualNetworkPeering,
  VirtualNetworkPeeringListResult,
  VirtualNetworkUsage,
} from "@factory/core/kits/apisguru-apis-azure.com-network-virtualnetwork-2017-03-01-swagger/types";

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = VIRTUAL_NETWORK_ENDPOINTS;
