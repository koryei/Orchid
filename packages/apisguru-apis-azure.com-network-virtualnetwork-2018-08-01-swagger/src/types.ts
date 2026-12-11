/**
 * Public types for the Azure Network Virtual Networks REST API
 * (Microsoft.Network 2018-08-01). Pure type declarations: erased at build time.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export interface Resource {
  id?: string;
  name?: string;
  type?: string;
  location?: string;
  tags?: Record<string, string>;
}

export interface AddressSpace {
  addressPrefixes?: string[];
}

export interface DhcpOptions {
  dnsServers?: string[];
}

export interface ServiceEndpointPropertiesFormat {
  locations?: string[];
  provisioningState?: string;
  service?: string;
}

export interface SubResource {
  id?: string;
}

export interface DelegationProperties {
  actions?: string[];
  provisioningState?: string;
  serviceName?: string;
}

export interface Delegation extends SubResource {
  etag?: string;
  name?: string;
  properties?: DelegationProperties;
}

export interface ResourceNavigationLinkProperties {
  link?: string;
  linkedResourceType?: string;
  provisioningState?: string;
}

export interface ResourceNavigationLink extends SubResource {
  etag?: string;
  name?: string;
  properties?: ResourceNavigationLinkProperties;
}

export interface ServiceAssociationLink extends SubResource {
  etag?: string;
  name?: string;
  properties?: ResourceNavigationLinkProperties;
}

export interface SubnetPropertiesFormat {
  addressPrefix?: string;
  addressPrefixes?: string[];
  delegations?: Delegation[];
  ipConfigurationProfiles?: SubResource[];
  ipConfigurations?: SubResource[];
  networkSecurityGroup?: SubResource;
  provisioningState?: string;
  purpose?: string;
  resourceNavigationLinks?: ResourceNavigationLink[];
  routeTable?: SubResource;
  serviceAssociationLinks?: ServiceAssociationLink[];
  serviceEndpointPolicies?: SubResource[];
  serviceEndpoints?: ServiceEndpointPropertiesFormat[];
}

export interface Subnet extends SubResource {
  etag?: string;
  name?: string;
  properties?: SubnetPropertiesFormat;
}

export interface SubnetListResult {
  nextLink?: string;
  value?: Subnet[];
}

export type VirtualNetworkPeeringState = "Initiated" | "Connected" | "Disconnected";

export interface VirtualNetworkPeeringPropertiesFormat {
  allowForwardedTraffic?: boolean;
  allowGatewayTransit?: boolean;
  allowVirtualNetworkAccess?: boolean;
  peeringState?: VirtualNetworkPeeringState;
  provisioningState?: string;
  remoteAddressSpace?: AddressSpace;
  remoteVirtualNetwork?: SubResource;
  useRemoteGateways?: boolean;
}

export interface VirtualNetworkPeering extends SubResource {
  etag?: string;
  name?: string;
  properties?: VirtualNetworkPeeringPropertiesFormat;
}

export interface VirtualNetworkPeeringListResult {
  nextLink?: string;
  value?: VirtualNetworkPeering[];
}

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

export interface VirtualNetwork extends Resource {
  etag?: string;
  properties?: VirtualNetworkPropertiesFormat;
}

export interface VirtualNetworkListResult {
  nextLink?: string;
  value?: VirtualNetwork[];
}

export interface VirtualNetworkUsageName {
  localizedValue?: string;
  value?: string;
}

export interface VirtualNetworkUsage {
  currentValue?: number;
  id?: string;
  limit?: number;
  name?: VirtualNetworkUsageName;
  unit?: string;
}

export interface VirtualNetworkListUsageResult {
  nextLink?: string;
  value?: VirtualNetworkUsage[];
}

export interface IPAddressAvailabilityResult {
  available?: boolean;
  availableIPAddresses?: string[];
}

export interface TagsObject {
  tags?: Record<string, string>;
}

export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

/** A static access token or an async provider invoked at most once per refresh. */
export type AccessTokenSource = string | (() => Promise<string>);

export interface ClientOptions extends RetryOptions {
  baseUrl?: string;
  fetch?: typeof globalThis.fetch;
  headers?: Record<string, string>;
  apiVersion?: string;
  accessToken?: AccessTokenSource;
}

export interface SubscriptionScope {
  subscriptionId: string;
}

export interface ResourceGroupScope extends SubscriptionScope {
  resourceGroupName: string;
}

export interface VirtualNetworkScope extends ResourceGroupScope {
  virtualNetworkName: string;
}

export interface SubnetScope extends VirtualNetworkScope {
  subnetName: string;
}

export interface PeeringScope extends VirtualNetworkScope {
  virtualNetworkPeeringName: string;
}

export interface CreateVirtualNetworkParams extends VirtualNetworkScope {
  body: VirtualNetwork;
}

export interface UpdateVirtualNetworkParams extends VirtualNetworkScope {
  body: TagsObject;
}

export interface CheckIPAddressAvailabilityParams extends VirtualNetworkScope {
  ipAddress: string;
}

export interface CreateSubnetParams extends SubnetScope {
  body: Subnet;
}

export interface CreatePeeringParams extends PeeringScope {
  body: VirtualNetworkPeering;
}
