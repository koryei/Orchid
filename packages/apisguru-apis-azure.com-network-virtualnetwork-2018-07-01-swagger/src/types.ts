/**
 * Public types of the Azure Virtual Network SDK.
 */

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Tags object used by PATCH operations. */
export interface TagsObject {
  readonly tags?: Readonly<Record<string, string>>;
}

/** Address space of a virtual network. */
export interface AddressSpace {
  readonly addressPrefixes?: readonly string[];
}

/** DHCP options of a virtual network. */
export interface DhcpOptions {
  readonly dnsServers?: readonly string[];
}

/** Result of an IP address availability check. */
export interface IPAddressAvailabilityResult {
  readonly available?: boolean;
  readonly availableIPAddresses?: readonly string[];
}

/** Service endpoint properties. */
export interface ServiceEndpointPropertiesFormat {
  readonly locations?: readonly string[];
  readonly provisioningState?: string;
  readonly service?: string;
}

/** Reference to another subresource. */
export interface SubResource {
  readonly id?: string;
}

/** Service endpoint policy definition properties. */
export interface ServiceEndpointPolicyDefinitionPropertiesFormat {
  readonly description?: string;
  readonly provisioningState?: string;
  readonly service?: string;
  readonly serviceResources?: readonly string[];
}

/** Service endpoint policy definition. */
export interface ServiceEndpointPolicyDefinition extends SubResource {
  readonly etag?: string;
  readonly name?: string;
  readonly properties?: ServiceEndpointPolicyDefinitionPropertiesFormat;
}

/** Service endpoint policy properties. */
export interface ServiceEndpointPolicyPropertiesFormat {
  readonly provisioningState?: string;
  readonly resourceGuid?: string;
  readonly serviceEndpointPolicyDefinitions?: readonly ServiceEndpointPolicyDefinition[];
}

/** Service endpoint policy. */
export interface ServiceEndpointPolicy extends SubResource {
  readonly etag?: string;
  readonly location?: string;
  readonly name?: string;
  readonly properties?: ServiceEndpointPolicyPropertiesFormat;
  readonly tags?: Readonly<Record<string, string>>;
  readonly type?: string;
}

/** Resource navigation link format. */
export interface ResourceNavigationLinkFormat {
  readonly link?: string;
  readonly linkedResourceType?: string;
  readonly provisioningState?: string;
}

/** Resource navigation link. */
export interface ResourceNavigationLink extends SubResource {
  readonly etag?: string;
  readonly name?: string;
  readonly properties?: ResourceNavigationLinkFormat;
}

/** Properties of a subnet. */
export interface SubnetPropertiesFormat {
  readonly addressPrefix?: string;
  readonly ipConfigurations?: readonly SubResource[];
  readonly networkSecurityGroup?: SubResource;
  readonly provisioningState?: string;
  readonly resourceNavigationLinks?: readonly ResourceNavigationLink[];
  readonly routeTable?: SubResource;
  readonly serviceEndpointPolicies?: readonly ServiceEndpointPolicy[];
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

/** Properties of a virtual network. */
export interface VirtualNetworkPropertiesFormat {
  readonly addressSpace?: AddressSpace;
  readonly ddosProtectionPlan?: SubResource;
  readonly dhcpOptions?: DhcpOptions;
  readonly enableDdosProtection?: boolean;
  readonly enableVmProtection?: boolean;
  readonly provisioningState?: string;
  readonly resourceGuid?: string;
  readonly subnets?: readonly Subnet[];
  readonly virtualNetworkPeerings?: readonly VirtualNetworkPeering[];
}

/** Virtual Network resource. */
export interface VirtualNetwork extends SubResource {
  readonly etag?: string;
  readonly location?: string;
  readonly name?: string;
  readonly properties?: VirtualNetworkPropertiesFormat;
  readonly tags?: Readonly<Record<string, string>>;
  readonly type?: string;
}

/** Response for the ListVirtualNetworks API service call. */
export interface VirtualNetworkListResult {
  readonly nextLink?: string;
  readonly value?: readonly VirtualNetwork[];
}

/** Peering status. */
export type VirtualNetworkPeeringState = "Initiated" | "Connected" | "Disconnected";

/** Properties of the virtual network peering. */
export interface VirtualNetworkPeeringPropertiesFormat {
  readonly allowForwardedTraffic?: boolean;
  readonly allowGatewayTransit?: boolean;
  readonly allowVirtualNetworkAccess?: boolean;
  readonly peeringState?: VirtualNetworkPeeringState | string;
  readonly provisioningState?: string;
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

/** Usage strings container. */
export interface VirtualNetworkUsageName {
  readonly localizedValue?: string;
  readonly value?: string;
}

/** Usage details for subnet. */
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

/** Constructor options for `VirtualNetworkClient`. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2018-07-01`. */
  apiVersion?: string;
  /** OAuth2 bearer token sent as `Authorization: Bearer <token>`. */
  token?: string;
  /** Callback returning a fresh bearer token when the current one is rejected (401). */
  tokenProvider?: () => Promise<string>;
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

/** Per-call options. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
}

/** Filter options accepted by the list operations. */
export interface ExpandOptions {
  readonly expand?: string;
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
