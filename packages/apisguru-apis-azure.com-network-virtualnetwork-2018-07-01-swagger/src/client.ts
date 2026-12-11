/**
 * Zero-dependency TypeScript SDK entry point for the Azure Virtual Network API
 * (`apisguru-apis-azure.com-network-virtualnetwork-2018-07-01-swagger`).
 */

export {
  ApiError,
  type AddressSpace,
  type ClientOptions,
  type DhcpOptions,
  type ExpandOptions,
  type FetchLike,
  type IPAddressAvailabilityResult,
  type QueryValue,
  type RequestOptions,
  type ResourceNavigationLink,
  type ResourceNavigationLinkFormat,
  type ServiceEndpointPolicy,
  type ServiceEndpointPolicyDefinition,
  type ServiceEndpointPolicyDefinitionPropertiesFormat,
  type ServiceEndpointPolicyPropertiesFormat,
  type ServiceEndpointPropertiesFormat,
  type SubResource,
  type Subnet,
  type SubnetListResult,
  type SubnetPropertiesFormat,
  type TagsObject,
  type VirtualNetwork,
  type VirtualNetworkListResult,
  type VirtualNetworkListUsageResult,
  type VirtualNetworkPeering,
  type VirtualNetworkPeeringListResult,
  type VirtualNetworkPeeringPropertiesFormat,
  type VirtualNetworkPeeringState,
  type VirtualNetworkPropertiesFormat,
  type VirtualNetworkUsage,
  type VirtualNetworkUsageName,
} from "./types.js";

export { VirtualNetworkClient, createClient } from "./client-core.js";

export {
  MAX_BODY_BYTES,
  MAX_BODY_DEPTH,
  MAX_PARAM_LENGTH,
  MAX_URL_LENGTH,
  assertNoPrototypePollution,
  assertSafePath,
  assertSafeQueryKey,
  assertSafeQueryValue,
  normalizeToken,
  redactSecret,
  sanitizeHeaderValue,
  serializeBody,
} from "./security.js";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SUBSCRIPTIONS = "/subscriptions/{subscriptionId}";
const RESOURCE_GROUP = `${SUBSCRIPTIONS}/resourceGroups/{resourceGroupName}`;
const VNET = `${RESOURCE_GROUP}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}`;
const PEERING = `${VNET}/virtualNetworkPeerings/{virtualNetworkPeeringName}`;

/** 100% of the operations defined in the Virtual Network OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "GET",
    path: `${SUBSCRIPTIONS}/providers/Microsoft.Network/virtualNetworks`,
    operationId: "VirtualNetworks_ListAll",
  },
  {
    method: "GET",
    path: `${RESOURCE_GROUP}/providers/Microsoft.Network/virtualNetworks`,
    operationId: "VirtualNetworks_List",
  },
  { method: "DELETE", path: VNET, operationId: "VirtualNetworks_Delete" },
  { method: "GET", path: VNET, operationId: "VirtualNetworks_Get" },
  { method: "PATCH", path: VNET, operationId: "VirtualNetworks_UpdateTags" },
  { method: "PUT", path: VNET, operationId: "VirtualNetworks_CreateOrUpdate" },
  {
    method: "GET",
    path: `${VNET}/CheckIPAddressAvailability`,
    operationId: "VirtualNetworks_CheckIPAddressAvailability",
  },
  { method: "GET", path: `${VNET}/subnets`, operationId: "Subnets_List" },
  { method: "DELETE", path: `${VNET}/subnets/{subnetName}`, operationId: "Subnets_Delete" },
  { method: "GET", path: `${VNET}/subnets/{subnetName}`, operationId: "Subnets_Get" },
  { method: "PUT", path: `${VNET}/subnets/{subnetName}`, operationId: "Subnets_CreateOrUpdate" },
  { method: "GET", path: `${VNET}/usages`, operationId: "VirtualNetworks_ListUsage" },
  { method: "GET", path: `${VNET}/virtualNetworkPeerings`, operationId: "VirtualNetworkPeerings_List" },
  { method: "DELETE", path: PEERING, operationId: "VirtualNetworkPeerings_Delete" },
  { method: "GET", path: PEERING, operationId: "VirtualNetworkPeerings_Get" },
  { method: "PUT", path: PEERING, operationId: "VirtualNetworkPeerings_CreateOrUpdate" },
];
