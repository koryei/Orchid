/**
 * Route table and shared constants for the Azure Network SDK client.
 *
 * Kept in its own module so `client.ts` stays focused on request handling and
 * so the endpoint table can be reviewed in one small place.
 */

const SUB = "/subscriptions/{subscriptionId}";
const ALL = `${SUB}/providers/Microsoft.Network/virtualNetworks`;
const COL = `${SUB}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks`;
const VNET = `${COL}/{virtualNetworkName}`;
const SUBNET = `${VNET}/subnets/{subnetName}`;
const PEERING = `${VNET}/virtualNetworkPeerings/{virtualNetworkPeeringName}`;

/** Default API root taken from the OpenAPI document servers. */
export const DEFAULT_BASE_URL = "https://management.azure.com";

/** Default Azure API version of the OpenAPI document. */
export const DEFAULT_API_VERSION = "2019-06-01";

/** Statuses worth retrying (rate limit and transient gateway failures). */
export const RETRYABLE_STATUSES: readonly number[] = [429, 502, 503, 504];

/** `[method, path, operationId]` for 100% of the OpenAPI operations. */
export const ROWS: readonly (readonly [string, string, string])[] = [
  ["GET", ALL, "VirtualNetworks_ListAll"],
  ["GET", COL, "VirtualNetworks_List"],
  ["DELETE", VNET, "VirtualNetworks_Delete"],
  ["GET", VNET, "VirtualNetworks_Get"],
  ["PATCH", VNET, "VirtualNetworks_UpdateTags"],
  ["PUT", VNET, "VirtualNetworks_CreateOrUpdate"],
  ["GET", `${VNET}/CheckIPAddressAvailability`, "VirtualNetworks_CheckIPAddressAvailability"],
  ["GET", `${VNET}/subnets`, "Subnets_List"],
  ["DELETE", SUBNET, "Subnets_Delete"],
  ["GET", SUBNET, "Subnets_Get"],
  ["PUT", SUBNET, "Subnets_CreateOrUpdate"],
  ["POST", `${SUBNET}/PrepareNetworkPolicies`, "Subnets_PrepareNetworkPolicies"],
  ["GET", `${SUBNET}/ResourceNavigationLinks`, "ResourceNavigationLinks_List"],
  ["GET", `${SUBNET}/ServiceAssociationLinks`, "ServiceAssociationLinks_List"],
  ["POST", `${SUBNET}/UnprepareNetworkPolicies`, "Subnets_UnprepareNetworkPolicies"],
  ["GET", `${VNET}/usages`, "VirtualNetworks_ListUsage"],
  ["GET", `${VNET}/virtualNetworkPeerings`, "VirtualNetworkPeerings_List"],
  ["DELETE", PEERING, "VirtualNetworkPeerings_Delete"],
  ["GET", PEERING, "VirtualNetworkPeerings_Get"],
  ["PUT", PEERING, "VirtualNetworkPeerings_CreateOrUpdate"],
];
