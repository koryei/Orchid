/**
 * Data model for the Azure Network management API (virtualNetworks, 2019-02-01).
 *
 * Property names mirror the OpenAPI document so payloads round-trip unchanged.
 * Every property is optional: Azure returns partial documents and callers may
 * build requests incrementally.
 */

/** Reference to another Azure sub-resource (only the ARM id is carried). */
export interface SubResource {
  id?: string;
}

/** Common envelope shared by ARM resources. */
export interface ResourceBase extends SubResource {
  name?: string;
  type?: string;
  location?: string;
  tags?: Record<string, string>;
}

/** Tags-only payload used by PATCH operations. */
export interface TagsObject {
  tags?: Record<string, string>;
}

/** AddressSpace contains the CIDR ranges usable by subnets of a virtual network. */
export interface AddressSpace {
  addressPrefixes?: string[];
}

/** DHCP options (custom DNS servers) for a virtual network. */
export interface DhcpOptions {
  dnsServers?: string[];
}

/** A service delegation on a subnet. */
export interface Delegation extends SubResource {
  etag?: string;
  name?: string;
  properties?: ServiceDelegationPropertiesFormat;
}

/** Properties of a service delegation. */
export interface ServiceDelegationPropertiesFormat {
  actions?: string[];
  provisioningState?: string;
  serviceName?: string;
}

/** A service endpoint bound to a subnet. */
export interface ServiceEndpointPropertiesFormat {
  locations?: string[];
  provisioningState?: string;
  service?: string;
}

/** Properties of the subnet resource. */
export interface SubnetPropertiesFormat {
  addressPrefix?: string;
  addressPrefixes?: string[];
  delegations?: Delegation[];
  interfaceEndpoints?: SubResource[];
  ipConfigurationProfiles?: SubResource[];
  ipConfigurations?: SubResource[];
  natGateway?: SubResource;
  networkSecurityGroup?: SubResource;
  provisioningState?: string;
  purpose?: string;
  resourceNavigationLinks?: SubResource[];
  routeTable?: SubResource;
  serviceAssociationLinks?: SubResource[];
  serviceEndpointPolicies?: SubResource[];
  serviceEndpoints?: ServiceEndpointPropertiesFormat[];
}

/** Subnet in a virtual network resource. */
export interface Subnet extends SubResource {
  etag?: string;
  name?: string;
  properties?: SubnetPropertiesFormat;
}

/** Response for the ListSubnets operation. */
export interface SubnetListResult {
  value?: Subnet[];
  nextLink?: string;
}

/** Properties of a virtual network peering. */
export interface VirtualNetworkPeeringPropertiesFormat {
  allowForwardedTraffic?: boolean;
  allowGatewayTransit?: boolean;
  allowVirtualNetworkAccess?: boolean;
  peeringState?: "Initiated" | "Connected" | "Disconnected" | string;
  provisioningState?: string;
  remoteAddressSpace?: AddressSpace;
  remoteVirtualNetwork?: SubResource;
  useRemoteGateways?: boolean;
}

/** Peerings in a virtual network resource. */
export interface VirtualNetworkPeering extends SubResource {
  etag?: string;
  name?: string;
  properties?: VirtualNetworkPeeringPropertiesFormat;
}

/** Response for the ListPeerings operation. */
export interface VirtualNetworkPeeringListResult {
  value?: VirtualNetworkPeering[];
  nextLink?: string;
}

/** Properties of a virtual network. */
export interface VirtualNetworkPropertiesFormat {
  addressSpace?: AddressSpace;
  ddosProtectionPlan?: SubResource;
  dhcpOptions?: DhcpOptions;
  enableDdosProtection?: boolean;
  enableVmProtection?: boolean;
  provisioningState?: string;
  resourceGuid?: string;
  subnets?: Subnet[];
  virtualNetworkPeerings?: VirtualNetworkPeering[];
}

/** Virtual Network resource. */
export interface VirtualNetwork extends ResourceBase {
  etag?: string;
  properties?: VirtualNetworkPropertiesFormat;
}

/** Response for the ListVirtualNetworks operation. */
export interface VirtualNetworkListResult {
  value?: VirtualNetwork[];
  nextLink?: string;
}

/** Usage strings container. */
export interface VirtualNetworkUsageName {
  localizedValue?: string;
  value?: string;
}

/** Usage details for a subnet. */
export interface VirtualNetworkUsage {
  currentValue?: number;
  id?: string;
  limit?: number;
  name?: VirtualNetworkUsageName;
  unit?: string;
}

/** Response for the virtual networks GetUsage operation. */
export interface VirtualNetworkListUsageResult {
  value?: VirtualNetworkUsage[];
  nextLink?: string;
}

/** Response for CheckIPAddressAvailability. */
export interface IPAddressAvailabilityResult {
  available?: boolean;
  availableIPAddresses?: string[];
}

/** Network Intent Policy resource. */
export interface NetworkIntentPolicy extends ResourceBase {
  etag?: string;
}

/** Details of a NetworkIntentPolicyConfiguration. */
export interface NetworkIntentPolicyConfiguration {
  networkIntentPolicyName?: string;
  sourceNetworkIntentPolicy?: NetworkIntentPolicy;
}

/** Request body for PrepareNetworkPolicies. */
export interface PrepareNetworkPoliciesRequest {
  networkIntentPolicyConfigurations?: NetworkIntentPolicyConfiguration[];
  resourceGroupName?: string;
  serviceName?: string;
}

/** A resource navigation link. */
export interface ResourceNavigationLink extends SubResource {
  etag?: string;
  name?: string;
  properties?: ResourceNavigationLinkFormat;
}

/** Properties of a resource navigation link. */
export interface ResourceNavigationLinkFormat {
  link?: string;
  linkedResourceType?: string;
  provisioningState?: string;
}

/** Response for ResourceNavigationLinks_Get. */
export interface ResourceNavigationLinksListResult {
  value?: ResourceNavigationLink[];
  nextLink?: string;
}

/** A service association link. */
export interface ServiceAssociationLink extends SubResource {
  etag?: string;
  name?: string;
  properties?: ServiceAssociationLinkPropertiesFormat;
}

/** Properties of a service association link. */
export interface ServiceAssociationLinkPropertiesFormat {
  link?: string;
  linkedResourceType?: string;
  provisioningState?: string;
}

/** Response for ServiceAssociationLinks_Get. */
export interface ServiceAssociationLinksListResult {
  value?: ServiceAssociationLink[];
  nextLink?: string;
}
