/**
 * Public types of the Azure ExpressRoute circuit SDK.
 *
 * They mirror the schemas of the OpenAPI document and are shared by the SDK
 * client, the MCP server and the generated Zod input schemas.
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

/** Common Azure resource envelope. */
export interface Resource {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Readonly<Record<string, string>>;
  readonly type?: string;
}

/** Tags object accepted by PATCH operations. */
export interface TagsObject {
  readonly tags?: Readonly<Record<string, string>>;
}

/** ExpressRouteCircuit SKU. */
export interface ExpressRouteCircuitSku {
  readonly family?: "UnlimitedData" | "MeteredData" | string;
  readonly name?: string;
  readonly tier?: "Standard" | "Premium" | "Basic" | string;
}

/** Service provider properties of a circuit. */
export interface ExpressRouteCircuitServiceProviderProperties {
  readonly bandwidthInMbps?: number;
  readonly peeringLocation?: string;
  readonly serviceProviderName?: string;
}

/** Sub-resource reference. */
export interface SubResource {
  readonly id?: string;
}

/** Stats associated with a circuit or peering. */
export interface ExpressRouteCircuitStats {
  readonly primarybytesIn?: number;
  readonly primarybytesOut?: number;
  readonly secondarybytesIn?: number;
  readonly secondarybytesOut?: number;
}

/** Authorization properties. */
export interface AuthorizationPropertiesFormat {
  readonly authorizationKey?: string;
  readonly authorizationUseStatus?: "Available" | "InUse" | string;
  readonly provisioningState?: string;
}

/** Authorization in an ExpressRouteCircuit resource. */
export interface ExpressRouteCircuitAuthorization {
  readonly etag?: string;
  readonly id?: string;
  readonly name?: string;
  readonly properties?: AuthorizationPropertiesFormat;
}

/** Response for the authorization list operation. */
export interface AuthorizationListResult {
  readonly nextLink?: string;
  readonly value?: readonly ExpressRouteCircuitAuthorization[];
}

/** Circuit properties. */
export interface ExpressRouteCircuitPropertiesFormat {
  readonly allowClassicOperations?: boolean;
  readonly allowGlobalReach?: boolean;
  readonly authorizations?: readonly ExpressRouteCircuitAuthorization[];
  readonly bandwidthInGbps?: number;
  readonly circuitProvisioningState?: string;
  readonly expressRoutePort?: SubResource;
  readonly gatewayManagerEtag?: string;
  readonly peerings?: readonly ExpressRouteCircuitPeering[];
  readonly provisioningState?: string;
  readonly serviceKey?: string;
  readonly serviceProviderNotes?: string;
  readonly serviceProviderProperties?: ExpressRouteCircuitServiceProviderProperties;
  readonly serviceProviderProvisioningState?:
    | "NotProvisioned"
    | "Provisioning"
    | "Provisioned"
    | "Deprovisioning"
    | string;
  readonly stag?: number;
}

/** ExpressRouteCircuit resource. */
export interface ExpressRouteCircuit extends Resource {
  readonly etag?: string;
  readonly properties?: ExpressRouteCircuitPropertiesFormat;
  readonly sku?: ExpressRouteCircuitSku;
}

/** Response for the circuit list operation. */
export interface ExpressRouteCircuitListResult {
  readonly nextLink?: string;
  readonly value?: readonly ExpressRouteCircuit[];
}

/** Bandwidths offered by a service provider. */
export interface ExpressRouteServiceProviderBandwidthsOffered {
  readonly offerName?: string;
  readonly valueInMbps?: number;
}

/** Service provider properties. */
export interface ExpressRouteServiceProviderPropertiesFormat {
  readonly bandwidthsOffered?: readonly ExpressRouteServiceProviderBandwidthsOffered[];
  readonly peeringLocations?: readonly string[];
  readonly provisioningState?: string;
}

/** ExpressRoute service provider resource. */
export interface ExpressRouteServiceProvider extends Resource {
  readonly properties?: ExpressRouteServiceProviderPropertiesFormat;
}

/** Response for the service provider list operation. */
export interface ExpressRouteServiceProviderListResult {
  readonly nextLink?: string;
  readonly value?: readonly ExpressRouteServiceProvider[];
}

/** Peering configuration. */
export interface ExpressRouteCircuitPeeringConfig {
  readonly advertisedCommunities?: readonly string[];
  readonly advertisedPublicPrefixes?: readonly string[];
  readonly advertisedPublicPrefixesState?: string;
  readonly customerASN?: number;
  readonly legacyMode?: number;
  readonly routingRegistryName?: string;
}

/** IPv6 peering configuration. */
export interface Ipv6ExpressRouteCircuitPeeringConfig {
  readonly microsoftPeeringConfig?: ExpressRouteCircuitPeeringConfig;
  readonly primaryPeerAddressPrefix?: string;
  readonly secondaryPeerAddressPrefix?: string;
  readonly state?: "Disabled" | "Enabled" | string;
}

/** Express Route Circuit Connection properties. */
export interface ExpressRouteCircuitConnectionPropertiesFormat {
  readonly addressPrefix?: string;
  readonly authorizationKey?: string;
  readonly circuitConnectionStatus?: "Connected" | "Connecting" | "Disconnected" | string;
  readonly expressRouteCircuitPeering?: SubResource;
  readonly peerExpressRouteCircuitPeering?: SubResource;
  readonly provisioningState?: string;
}

/** Express Route Circuit Connection resource. */
export interface ExpressRouteCircuitConnection {
  readonly etag?: string;
  readonly id?: string;
  readonly name?: string;
  readonly properties?: ExpressRouteCircuitConnectionPropertiesFormat;
}

/** Response for the connection list operation. */
export interface ExpressRouteCircuitConnectionListResult {
  readonly nextLink?: string;
  readonly value?: readonly ExpressRouteCircuitConnection[];
}

/** Peering properties. */
export interface ExpressRouteCircuitPeeringPropertiesFormat {
  readonly azureASN?: number;
  readonly connections?: readonly ExpressRouteCircuitConnection[];
  readonly expressRouteConnection?: { readonly id?: string };
  readonly gatewayManagerEtag?: string;
  readonly ipv6PeeringConfig?: Ipv6ExpressRouteCircuitPeeringConfig;
  readonly lastModifiedBy?: string;
  readonly microsoftPeeringConfig?: ExpressRouteCircuitPeeringConfig;
  readonly peerASN?: number;
  readonly peeringType?: "AzurePublicPeering" | "AzurePrivatePeering" | "MicrosoftPeering" | string;
  readonly primaryAzurePort?: string;
  readonly primaryPeerAddressPrefix?: string;
  readonly provisioningState?: string;
  readonly secondaryAzurePort?: string;
  readonly secondaryPeerAddressPrefix?: string;
  readonly sharedKey?: string;
  readonly state?: "Disabled" | "Enabled" | string;
  readonly stats?: ExpressRouteCircuitStats;
  readonly vlanId?: number;
}

/** Peering in an ExpressRouteCircuit resource. */
export interface ExpressRouteCircuitPeering {
  readonly etag?: string;
  readonly id?: string;
  readonly name?: string;
  readonly properties?: ExpressRouteCircuitPeeringPropertiesFormat;
}

/** Response for the peering list operation. */
export interface ExpressRouteCircuitPeeringListResult {
  readonly nextLink?: string;
  readonly value?: readonly ExpressRouteCircuitPeering[];
}

/** The ARP table associated with the ExpressRouteCircuit. */
export interface ExpressRouteCircuitArpTable {
  readonly age?: number;
  readonly interface?: string;
  readonly ipAddress?: string;
  readonly macAddress?: string;
}

/** Response for ListArpTable. */
export interface ExpressRouteCircuitsArpTableListResult {
  readonly nextLink?: string;
  readonly value?: readonly ExpressRouteCircuitArpTable[];
}

/** The routes table associated with the ExpressRouteCircuit. */
export interface ExpressRouteCircuitRoutesTable {
  readonly locPrf?: string;
  readonly network?: string;
  readonly nextHop?: string;
  readonly path?: string;
  readonly weight?: number;
}

/** Response for ListRoutesTable. */
export interface ExpressRouteCircuitsRoutesTableListResult {
  readonly nextLink?: string;
  readonly value?: readonly ExpressRouteCircuitRoutesTable[];
}

/** The routes table summary associated with the ExpressRouteCircuit. */
export interface ExpressRouteCircuitRoutesTableSummary {
  readonly as?: number;
  readonly neighbor?: string;
  readonly statePfxRcd?: string;
  readonly upDown?: string;
  readonly v?: number;
}

/** Response for ListRoutesTableSummary. */
export interface ExpressRouteCircuitsRoutesTableSummaryListResult {
  readonly nextLink?: string;
  readonly value?: readonly ExpressRouteCircuitRoutesTableSummary[];
}

/** Constructor options for the ExpressRoute circuit client. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2018-10-01`. */
  apiVersion?: string;
  /** OAuth2 bearer token sent as `Authorization: Bearer <token>`. */
  token?: string;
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

/** One table row: HTTP metadata plus the SDK method and MCP tool names. */
export type ExpressRouteRow = readonly [
  method: string,
  path: string,
  operationId: string,
  sdkMethod: string,
  toolName: string,
  description: string,
];

/**
 * Positional method surface installed on the client from the operation table.
 *
 * Every method mirrors one OpenAPI operation: path parameters first, then the
 * JSON body for PUT/PATCH rows, then the per-call options.
 */
export interface ExpressRouteMethods {
  listAllExpressRouteCircuits(subscriptionId: string, options?: RequestOptions): Promise<ExpressRouteCircuitListResult>;
  listExpressRouteServiceProviders(
    subscriptionId: string,
    options?: RequestOptions
  ): Promise<ExpressRouteServiceProviderListResult>;
  listExpressRouteCircuits(
    subscriptionId: string,
    resourceGroupName: string,
    options?: RequestOptions
  ): Promise<ExpressRouteCircuitListResult>;
  deleteExpressRouteCircuit(
    subscriptionId: string,
    resourceGroupName: string,
    circuitName: string,
    options?: RequestOptions
  ): Promise<void>;
  getExpressRouteCircuit(
    subscriptionId: string,
    resourceGroupName: string,
    circuitName: string,
    options?: RequestOptions
  ): Promise<ExpressRouteCircuit>;
  updateExpressRouteCircuitTags(
    subscriptionId: string,
    resourceGroupName: string,
    circuitName: string,
    body: TagsObject,
    options?: RequestOptions
  ): Promise<ExpressRouteCircuit>;
  createOrUpdateExpressRouteCircuit(
    subscriptionId: string,
    resourceGroupName: string,
    circuitName: string,
    body: ExpressRouteCircuit,
    options?: RequestOptions
  ): Promise<ExpressRouteCircuit>;
  listExpressRouteCircuitAuthorizations(
    subscriptionId: string,
    resourceGroupName: string,
    circuitName: string,
    options?: RequestOptions
  ): Promise<AuthorizationListResult>;
  deleteExpressRouteCircuitAuthorization(
    subscriptionId: string,
    resourceGroupName: string,
    circuitName: string,
    authorizationName: string,
    options?: RequestOptions
  ): Promise<void>;
  getExpressRouteCircuitAuthorization(
    subscriptionId: string,
    resourceGroupName: string,
    circuitName: string,
    authorizationName: string,
    options?: RequestOptions
  ): Promise<ExpressRouteCircuitAuthorization>;
  createOrUpdateExpressRouteCircuitAuthorization(
    subscriptionId: string,
    resourceGroupName: string,
    circuitName: string,
    authorizationName: string,
    body: ExpressRouteCircuitAuthorization,
    options?: RequestOptions
  ): Promise<ExpressRouteCircuitAuthorization>;
  listExpressRouteCircuitPeerings(
    subscriptionId: string,
    resourceGroupName: string,
    circuitName: string,
    options?: RequestOptions
  ): Promise<ExpressRouteCircuitPeeringListResult>;
  deleteExpressRouteCircuitPeering(
    subscriptionId: string,
    resourceGroupName: string,
    circuitName: string,
    peeringName: string,
    options?: RequestOptions
  ): Promise<void>;
  getExpressRouteCircuitPeering(
    subscriptionId: string,
    resourceGroupName: string,
    circuitName: string,
    peeringName: string,
    options?: RequestOptions
  ): Promise<ExpressRouteCircuitPeering>;
  createOrUpdateExpressRouteCircuitPeering(
    subscriptionId: string,
    resourceGroupName: string,
    circuitName: string,
    peeringName: string,
    body: ExpressRouteCircuitPeering,
    options?: RequestOptions
  ): Promise<ExpressRouteCircuitPeering>;
  listArpTable(
    subscriptionId: string,
    resourceGroupName: string,
    circuitName: string,
    peeringName: string,
    devicePath: string,
    options?: RequestOptions
  ): Promise<ExpressRouteCircuitsArpTableListResult>;
  listExpressRouteCircuitConnections(
    subscriptionId: string,
    resourceGroupName: string,
    circuitName: string,
    peeringName: string,
    options?: RequestOptions
  ): Promise<ExpressRouteCircuitConnectionListResult>;
  deleteExpressRouteCircuitConnection(
    subscriptionId: string,
    resourceGroupName: string,
    circuitName: string,
    peeringName: string,
    connectionName: string,
    options?: RequestOptions
  ): Promise<void>;
  getExpressRouteCircuitConnection(
    subscriptionId: string,
    resourceGroupName: string,
    circuitName: string,
    peeringName: string,
    connectionName: string,
    options?: RequestOptions
  ): Promise<ExpressRouteCircuitConnection>;
  createOrUpdateExpressRouteCircuitConnection(
    subscriptionId: string,
    resourceGroupName: string,
    circuitName: string,
    peeringName: string,
    connectionName: string,
    body: ExpressRouteCircuitConnection,
    options?: RequestOptions
  ): Promise<ExpressRouteCircuitConnection>;
  listRoutesTable(
    subscriptionId: string,
    resourceGroupName: string,
    circuitName: string,
    peeringName: string,
    devicePath: string,
    options?: RequestOptions
  ): Promise<ExpressRouteCircuitsRoutesTableListResult>;
  listRoutesTableSummary(
    subscriptionId: string,
    resourceGroupName: string,
    circuitName: string,
    peeringName: string,
    devicePath: string,
    options?: RequestOptions
  ): Promise<ExpressRouteCircuitsRoutesTableSummaryListResult>;
  getPeeringStats(
    subscriptionId: string,
    resourceGroupName: string,
    circuitName: string,
    peeringName: string,
    options?: RequestOptions
  ): Promise<ExpressRouteCircuitStats>;
  getStats(
    subscriptionId: string,
    resourceGroupName: string,
    circuitName: string,
    options?: RequestOptions
  ): Promise<ExpressRouteCircuitStats>;
}
