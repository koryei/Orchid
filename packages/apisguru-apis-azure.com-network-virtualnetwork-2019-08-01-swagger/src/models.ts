/**
 * Data model of the Azure Virtual Network management API
 * (`apisguru-apis-azure.com-network-virtualnetwork-2019-08-01-swagger`).
 */

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Provisioning state of an Azure resource. */
export type ProvisioningState = "Succeeded" | "Updating" | "Deleting" | "Failed";

/** The status of a virtual network peering. */
export type VirtualNetworkPeeringState = "Initiated" | "Connected" | "Disconnected";

/** Reference to another subresource. */
export interface SubResource {
  readonly id?: string;
}

/** Common Azure resource representation. */
export interface Resource {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Readonly<Record<string, string>>;
  readonly type?: string;
}

/** AddressSpace contains the IP ranges usable by subnets of the virtual network. */
export interface AddressSpace {
  readonly addressPrefixes?: readonly string[];
}

/** DHCP options for the virtual network (custom DNS servers). */
export interface DhcpOptions {
  readonly dnsServers?: readonly string[];
}

/** BGP communities advertised over ExpressRoute for this virtual network. */
export interface VirtualNetworkBgpCommunities {
  readonly regionalCommunity?: string;
  readonly virtualNetworkCommunity: string;
}

/** Properties of a service delegation. */
export interface ServiceDelegationPropertiesFormat {
  readonly actions?: readonly string[];
  readonly provisioningState?: ProvisioningState;
  readonly serviceName?: string;
}

/** Details the service to which the subnet is delegated. */
export interface Delegation extends SubResource {
  readonly etag?: string;
  readonly name?: string;
  readonly properties?: ServiceDelegationPropertiesFormat;
}

/** The service endpoint properties. */
export interface ServiceEndpointPropertiesFormat {
  readonly locations?: readonly string[];
  readonly provisioningState?: ProvisioningState;
  readonly service?: string;
}

/** Properties of a resource navigation link. */
export interface ResourceNavigationLinkFormat {
  readonly link?: string;
  readonly linkedResourceType?: string;
  readonly provisioningState?: ProvisioningState;
}

/** ResourceNavigationLink resource. */
export interface ResourceNavigationLink extends SubResource {
  readonly etag?: string;
  readonly name?: string;
  readonly properties?: ResourceNavigationLinkFormat;
  readonly type?: string;
}

/** Properties of a service association link. */
export interface ServiceAssociationLinkPropertiesFormat {
  readonly allowDelete?: boolean;
  readonly link?: string;
  readonly linkedResourceType?: string;
  readonly locations?: readonly string[];
  readonly provisioningState?: ProvisioningState;
}

/** ServiceAssociationLink resource. */
export interface ServiceAssociationLink extends SubResource {
  readonly etag?: string;
  readonly name?: string;
  readonly properties?: ServiceAssociationLinkPropertiesFormat;
  readonly type?: string;
}

/** Properties of the subnet. */
export interface SubnetPropertiesFormat {
  readonly addressPrefix?: string;
  readonly addressPrefixes?: readonly string[];
  readonly delegations?: readonly Delegation[];
  readonly natGateway?: SubResource;
  readonly networkSecurityGroup?: SubResource;
  readonly privateEndpointNetworkPolicies?: string;
  readonly privateEndpoints?: readonly SubResource[];
  readonly privateLinkServiceNetworkPolicies?: string;
  readonly provisioningState?: ProvisioningState;
  readonly purpose?: string;
  readonly resourceNavigationLinks?: readonly ResourceNavigationLink[];
  readonly routeTable?: SubResource;
  readonly serviceAssociationLinks?: readonly ServiceAssociationLink[];
  readonly serviceEndpointPolicies?: readonly SubResource[];
  readonly serviceEndpoints?: readonly ServiceEndpointPropertiesFormat[];
}

/** Subnet in a virtual network resource. */
export interface Subnet extends SubResource {
  readonly etag?: string;
  readonly name?: string;
  readonly properties?: SubnetPropertiesFormat;
}

/** Response for the ListSubnets API service call. */
export interface SubnetListResult {
  readonly nextLink?: string;
  readonly value?: readonly Subnet[];
}

/** Response for ResourceNavigationLinks_List operation. */
export interface ResourceNavigationLinksListResult {
  readonly nextLink?: string;
  readonly value?: readonly ResourceNavigationLink[];
}

/** Response for ServiceAssociationLinks_List operation. */
export interface ServiceAssociationLinksListResult {
  readonly nextLink?: string;
  readonly value?: readonly ServiceAssociationLink[];
}

/** Properties of the virtual network. */
export interface VirtualNetworkPropertiesFormat {
  readonly addressSpace?: AddressSpace;
  readonly bgpCommunities?: VirtualNetworkBgpCommunities;
  readonly ddosProtectionPlan?: SubResource;
  readonly dhcpOptions?: DhcpOptions;
  readonly enableDdosProtection?: boolean;
  readonly enableVmProtection?: boolean;
  readonly provisioningState?: ProvisioningState;
  readonly resourceGuid?: string;
  readonly subnets?: readonly Subnet[];
  readonly virtualNetworkPeerings?: readonly VirtualNetworkPeering[];
}

/** Virtual Network resource. */
export interface VirtualNetwork extends Resource {
  readonly etag?: string;
  readonly properties?: VirtualNetworkPropertiesFormat;
}

/** Response for the ListVirtualNetworks API service call. */
export interface VirtualNetworkListResult {
  readonly nextLink?: string;
  readonly value?: readonly VirtualNetwork[];
}

/** Usage strings container. */
export interface VirtualNetworkUsageName {
  readonly localizedValue?: string;
  readonly value?: string;
}

/** Usage details for a subnet. */
export interface VirtualNetworkUsage {
  readonly currentValue?: number;
  readonly id?: string;
  readonly limit?: number;
  readonly name?: VirtualNetworkUsageName;
  readonly unit?: string;
}

/** Response for the virtual networks GetUsage API service call. */
export interface VirtualNetworkListUsageResult {
  readonly nextLink?: string;
  readonly value?: readonly VirtualNetworkUsage[];
}

/** Properties of the virtual network peering. */
export interface VirtualNetworkPeeringPropertiesFormat {
  readonly allowForwardedTraffic?: boolean;
  readonly allowGatewayTransit?: boolean;
  readonly allowVirtualNetworkAccess?: boolean;
  readonly peeringState?: VirtualNetworkPeeringState;
  readonly provisioningState?: ProvisioningState;
  readonly remoteAddressSpace?: AddressSpace;
  readonly remoteVirtualNetwork?: SubResource;
  readonly useRemoteGateways?: boolean;
}

/** Peerings in a virtual network resource. */
export interface VirtualNetworkPeering extends SubResource {
  readonly etag?: string;
  readonly name?: string;
  readonly properties?: VirtualNetworkPeeringPropertiesFormat;
}

/** Response for the ListPeerings API service call. */
export interface VirtualNetworkPeeringListResult {
  readonly nextLink?: string;
  readonly value?: readonly VirtualNetworkPeering[];
}

/** Response for CheckIPAddressAvailability API service call. */
export interface IPAddressAvailabilityResult {
  readonly available?: boolean;
  readonly availableIPAddresses?: readonly string[];
}

/** Details of a NetworkIntentPolicyConfiguration for PrepareNetworkPoliciesRequest. */
export interface NetworkIntentPolicyConfiguration {
  readonly networkIntentPolicyName?: string;
  readonly sourceNetworkIntentPolicy?: SubResource;
}

/** Details of PrepareNetworkPolicies for Subnet. */
export interface PrepareNetworkPoliciesRequest {
  readonly networkIntentPolicyConfigurations?: readonly NetworkIntentPolicyConfiguration[];
  readonly serviceName?: string;
}

/** Details of UnprepareNetworkPolicies for Subnet. */
export interface UnprepareNetworkPoliciesRequest {
  readonly serviceName?: string;
}

/** Tags object for patch operations. */
export interface TagsObject {
  readonly tags?: Readonly<Record<string, string>>;
}

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Common parameters for subscription scoped operations. */
export interface SubscriptionParams {
  subscriptionId: string;
  apiVersion?: string;
}

/** Common parameters for resource-group scoped operations. */
export interface ResourceGroupParams extends SubscriptionParams {
  resourceGroupName: string;
}

/** Parameters for virtual-network scoped operations. */
export interface VirtualNetworkParams extends ResourceGroupParams {
  virtualNetworkName: string;
}

/** Parameters for subnet scoped operations. */
export interface SubnetParams extends VirtualNetworkParams {
  subnetName: string;
}

/** Parameters for virtual network peering scoped operations. */
export interface PeeringParams extends VirtualNetworkParams {
  virtualNetworkPeeringName: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter (defaults to the spec version). */
  apiVersion?: string;
  /** Bearer token sent as an `Authorization` header. */
  accessToken?: string;
  /** Refresh hook used to obtain a new bearer token; called at most once concurrently. */
  refreshOAuth?: () => Promise<string | undefined>;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Error thrown for non-2xx responses or malformed payloads. */
export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}
