/**
 * Domain types of the Azure Network Management API (2017-03-01) plus the
 * option and callback types the SDK and the MCP server share.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Generic Azure resource envelope shared by every payload. */
export interface AzureResource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly location?: string;
  readonly tags?: Record<string, string>;
  readonly etag?: string;
  readonly [key: string]: unknown;
}

/** Address space of a virtual network. */
export interface AddressSpace {
  readonly addressPrefixes?: readonly string[];
}

/** DHCP options (custom DNS servers) of a virtual network. */
export interface DhcpOptions {
  readonly dnsServers?: readonly string[];
}

/** Subnet resource inside a virtual network. */
export interface Subnet extends AzureResource {
  readonly properties?: {
    readonly addressPrefix?: string;
    readonly provisioningState?: string;
    readonly [key: string]: unknown;
  };
}

/** Peering between two virtual networks. */
export interface VirtualNetworkPeering extends AzureResource {
  readonly properties?: {
    readonly allowForwardedTraffic?: boolean;
    readonly allowGatewayTransit?: boolean;
    readonly allowVirtualNetworkAccess?: boolean;
    readonly peeringState?: string;
    readonly provisioningState?: string;
    readonly useRemoteGateways?: boolean;
    readonly [key: string]: unknown;
  };
}

/** Virtual network resource. */
export interface VirtualNetwork extends AzureResource {
  readonly properties?: {
    readonly addressSpace?: AddressSpace;
    readonly dhcpOptions?: DhcpOptions;
    readonly provisioningState?: string;
    readonly resourceGuid?: string;
    readonly subnets?: readonly Subnet[];
    readonly virtualNetworkPeerings?: readonly VirtualNetworkPeering[];
  };
}

/** Paged list of virtual networks. */
export interface VirtualNetworkListResult {
  readonly value?: readonly VirtualNetwork[];
  readonly nextLink?: string;
}

/** Paged list of subnets. */
export interface SubnetListResult {
  readonly value?: readonly Subnet[];
  readonly nextLink?: string;
}

/** Paged list of peerings. */
export interface VirtualNetworkPeeringListResult {
  readonly value?: readonly VirtualNetworkPeering[];
  readonly nextLink?: string;
}

/** Usage entry for a subnet of a virtual network. */
export interface VirtualNetworkUsage {
  readonly currentValue?: number;
  readonly id?: string;
  readonly limit?: number;
  readonly name?: { readonly localizedValue?: string; readonly value?: string };
  readonly unit?: string;
}

/** Paged list of virtual network usages. */
export interface VirtualNetworkListUsageResult {
  readonly value?: readonly VirtualNetworkUsage[];
  readonly nextLink?: string;
}

/** Result of the private IP availability probe. */
export interface IPAddressAvailabilityResult {
  readonly available?: boolean;
  readonly availableIPAddresses?: readonly string[];
}

/** Constructor options for the SDK client. */
export interface ClientOptions {
  /** Management endpoint, defaults to `https://management.azure.com`. */
  baseUrl?: string;
  /** Azure subscription id used for every request path. */
  subscriptionId?: string;
  /** `api-version` query value, defaults to `2017-03-01`. */
  apiVersion?: string;
  /** Bearer token sent as the `Authorization` header. */
  accessToken?: string;
  /** Resource group used when a call does not pass one explicitly. */
  resourceGroupName?: string;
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
  /** Single-flight OAuth token refresh callback, used when a request returns 401. */
  refreshToken?: () => Promise<string>;
}

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** One tool call result returned to an MCP host. */
export interface McpTextContent {
  readonly type: "text";
  readonly text: string;
}

/** Result envelope returned by an MCP tool handler. */
export interface McpToolResult {
  readonly content: readonly McpTextContent[];
  readonly isError?: boolean;
}
