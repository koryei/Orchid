/**
 * Public type surface of the Azure Peering SDK.
 *
 * Every declaration here is erased at build time, so the runtime bundle only
 * carries the route table, the transport and the generated dispatch.
 */

/** One OpenAPI operation exposed by the SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Map of query-string parameters. */
export type QueryRecord = Record<string, QueryValue>;

/** JSON scalar or composite value. */
export type JsonValue = string | number | boolean | null | JsonValue[] | JsonObject;

/** JSON object with arbitrary members. */
export interface JsonObject {
  readonly [key: string]: JsonValue | undefined;
}

/** Provisioning state of a Peering resource. */
export type ProvisioningState = "Succeeded" | "Updating" | "Deleting" | "Failed";

/** Validation state of a peer ASN. */
export type ValidationState = "None" | "Pending" | "Approved" | "Failed";

/** Kind of a peering. */
export type PeeringKind = "Direct" | "Exchange";

/** Base Azure Resource Manager resource. */
export interface Resource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** Resource tags payload. */
export interface ResourceTags {
  readonly tags?: Record<string, string>;
}

/** Contact information of a peer. */
export interface ContactInfo {
  readonly emails?: readonly string[];
  readonly phone?: readonly string[];
}

/** Properties that define a peer ASN. */
export interface PeerAsnProperties {
  readonly peerAsn?: number;
  readonly peerName?: string;
  readonly peerContactInfo?: ContactInfo;
  readonly validationState?: ValidationState;
}

/** Essential information related to the peer's ASN. */
export interface PeerAsn extends Resource {
  readonly properties?: PeerAsnProperties;
}

/** Paginated list of peer ASNs. */
export interface PeerAsnListResult {
  readonly value?: readonly PeerAsn[];
  readonly nextLink?: string;
}

/** Information related to an operation. */
export interface OperationDisplayInfo {
  readonly provider?: string;
  readonly resource?: string;
  readonly operation?: string;
  readonly description?: string;
}

/** A Peering API operation. */
export interface Operation {
  readonly name?: string;
  readonly display?: OperationDisplayInfo;
  readonly isDataAction?: boolean;
}

/** Paginated list of Peering API operations. */
export interface OperationListResult {
  readonly value?: readonly Operation[];
  readonly nextLink?: string;
}

/** Input for the service provider availability check. */
export interface CheckServiceProviderAvailabilityInput {
  readonly peeringServiceLocation?: string;
  readonly peeringServiceProvider?: string;
}

/** SKU that defines tier and kind of a peering. */
export interface PeeringSku {
  readonly name?: string;
  readonly family?: string;
  readonly size?: string;
  readonly tier?: string;
}

/** Properties that define connectivity to the Microsoft Cloud Edge. */
export interface PeeringProperties {
  readonly peeringLocation?: string;
  readonly provisioningState?: ProvisioningState;
  readonly direct?: JsonObject;
  readonly exchange?: JsonObject;
}

/** Logical representation of connections to the Microsoft Cloud Edge. */
export interface Peering extends Resource {
  readonly kind?: PeeringKind;
  readonly location?: string;
  readonly sku?: PeeringSku;
  readonly tags?: Record<string, string>;
  readonly properties?: PeeringProperties;
}

/** Paginated list of peerings. */
export interface PeeringListResult {
  readonly value?: readonly Peering[];
  readonly nextLink?: string;
}

/** Properties that define connectivity to the Peering Service. */
export interface PeeringServiceProperties {
  readonly peeringServiceLocation?: string;
  readonly peeringServiceProvider?: string;
  readonly provisioningState?: ProvisioningState;
}

/** Peering Service resource. */
export interface PeeringService extends Resource {
  readonly location?: string;
  readonly tags?: Record<string, string>;
  readonly properties?: PeeringServiceProperties;
}

/** Paginated list of peering services. */
export interface PeeringServiceListResult {
  readonly value?: readonly PeeringService[];
  readonly nextLink?: string;
}

/** Properties of a peering service prefix. */
export interface PeeringServicePrefixProperties {
  readonly prefix?: string;
  readonly learnedType?: string;
  readonly prefixValidationState?: string;
  readonly provisioningState?: ProvisioningState;
}

/** Peering service prefix resource. */
export interface PeeringServicePrefix extends Resource {
  readonly properties?: PeeringServicePrefixProperties;
}

/** Paginated list of peering service prefixes. */
export interface PeeringServicePrefixListResult {
  readonly value?: readonly PeeringServicePrefix[];
  readonly nextLink?: string;
}

/** Peering service location resource. */
export interface PeeringServiceLocation extends Resource {
  readonly properties?: {
    readonly azureRegion?: string;
    readonly country?: string;
    readonly state?: string;
  };
}

/** Paginated list of peering service locations. */
export interface PeeringServiceLocationListResult {
  readonly value?: readonly PeeringServiceLocation[];
  readonly nextLink?: string;
}

/** Peering service provider resource. */
export interface PeeringServiceProvider extends Resource {
  readonly properties?: { readonly serviceProviderName?: string };
}

/** Paginated list of peering service providers. */
export interface PeeringServiceProviderListResult {
  readonly value?: readonly PeeringServiceProvider[];
  readonly nextLink?: string;
}

/** Peering location resource. */
export interface PeeringLocation extends Resource {
  readonly kind?: PeeringKind;
  readonly properties?: JsonObject;
}

/** Paginated list of peering locations. */
export interface PeeringLocationListResult {
  readonly value?: readonly PeeringLocation[];
  readonly nextLink?: string;
}

/** Error detail returned by the service. */
export interface ErrorResponse {
  readonly code?: string;
  readonly message?: string;
}

/** Response envelope carrying the parsed body and the `ETag` header. */
export interface EntityResponse<T> {
  readonly etag: string | null;
  readonly value: T;
}

/** Query parameters of `LegacyPeerings_List`. */
export interface LegacyPeeringsQuery {
  readonly peeringLocation: string;
  readonly kind: PeeringKind;
}

/** Query parameters of `PeeringLocations_List`. */
export interface PeeringLocationsQuery {
  readonly kind: PeeringKind;
  readonly directPeeringType?: "Edge" | "Transit" | "Cdn" | "Internal";
}

/** Constructor options for `OrchidClient`. */
export interface ClientOptions {
  /** API root, defaults to `https://management.azure.com`. */
  readonly baseUrl?: string;
  /** Default `api-version` query value (default `2019-08-01-preview`). */
  readonly apiVersion?: string;
  /** Bearer token sent in the `Authorization` header. */
  readonly accessToken?: string;
  /** Extra headers merged into every request. */
  readonly headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  readonly timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  readonly maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  readonly baseDelayMs?: number;
  /** Upper bound of a single backoff delay in milliseconds (default 2000). */
  readonly maxDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  readonly fetch?: FetchLike;
}

/** Per-call options. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
  /** Overrides the client `api-version` for this call. */
  readonly apiVersion?: string;
}

/** Raw response returned by the transport layer. */
export interface RawResponse {
  readonly status: number;
  readonly etag: string | null;
  readonly body: unknown;
}

/** One dispatch: query object, JSON body and per-call options are optional. */
export interface CallInit {
  query?: QueryRecord;
  body?: unknown;
  options?: RequestOptions;
}
