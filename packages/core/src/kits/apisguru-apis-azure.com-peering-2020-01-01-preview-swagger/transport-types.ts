/**
 * Transport-level types of the Azure Peering SDK: operation result models,
 * client options and the arguments of a generic table-driven call.
 */
import type { ArmResource, FetchLike, QueryValue } from "./types";

/** The properties that define a peering service location. */
export interface PeeringServiceLocationProperties {
  azureRegion?: string;
  country?: string;
  state?: string;
}

/** The peering service location. */
export interface PeeringServiceLocation extends ArmResource {
  properties?: PeeringServiceLocationProperties;
}

/** A paginated list of peering service locations. */
export interface PeeringServiceLocationListResult {
  value?: PeeringServiceLocation[];
  nextLink?: string;
}

/** The properties that define connectivity to a peering service provider. */
export interface PeeringServiceProviderProperties {
  serviceProviderName?: string;
}

/** A peering service provider. */
export interface PeeringServiceProvider extends ArmResource {
  properties?: PeeringServiceProviderProperties;
}

/** A paginated list of peering service providers. */
export interface PeeringServiceProviderListResult {
  value?: PeeringServiceProvider[];
  nextLink?: string;
}

/** The SKU that defines the type of the peering service. */
export interface PeeringServiceSku {
  name?: string;
}

/** The properties that define connectivity to the peering service. */
export interface PeeringServiceProperties {
  peeringServiceLocation?: string;
  peeringServiceProvider?: string;
  provisioningState?: string;
}

/** Peering Service. */
export interface PeeringService extends ArmResource {
  location?: string;
  properties?: PeeringServiceProperties;
  sku?: PeeringServiceSku;
  tags?: Record<string, string>;
}

/** A paginated list of peering services. */
export interface PeeringServiceListResult {
  value?: PeeringService[];
  nextLink?: string;
}

/** An event associated with a peering service prefix. */
export interface PeeringServicePrefixEvent {
  eventDescription?: string;
  eventLevel?: string;
  eventSummary?: string;
  eventTimestamp?: string;
  eventType?: string;
}

/** The peering service prefix properties. */
export interface PeeringServicePrefixProperties {
  errorMessage?: string;
  events?: PeeringServicePrefixEvent[];
  learnedType?: string;
  peeringServicePrefixKey?: string;
  prefix?: string;
  prefixValidationState?: string;
  provisioningState?: string;
}

/** The peering service prefix class. */
export interface PeeringServicePrefix extends ArmResource {
  properties?: PeeringServicePrefixProperties;
}

/** A paginated list of peering service prefixes. */
export interface PeeringServicePrefixListResult {
  value?: PeeringServicePrefix[];
  nextLink?: string;
}

/** The properties that define a registered ASN. */
export interface PeeringRegisteredAsnProperties {
  asn?: number;
  peeringServicePrefixKey?: string;
  provisioningState?: string;
}

/** The customer's ASN registered by the peering service provider. */
export interface PeeringRegisteredAsn extends ArmResource {
  properties?: PeeringRegisteredAsnProperties;
}

/** A paginated list of peering registered ASNs. */
export interface PeeringRegisteredAsnListResult {
  value?: PeeringRegisteredAsn[];
  nextLink?: string;
}

/** The properties that define a registered prefix. */
export interface PeeringRegisteredPrefixProperties {
  errorMessage?: string;
  peeringServicePrefixKey?: string;
  prefix?: string;
  prefixValidationState?: string;
  provisioningState?: string;
}

/** The customer's prefix registered by the peering service provider. */
export interface PeeringRegisteredPrefix extends ArmResource {
  properties?: PeeringRegisteredPrefixProperties;
}

/** A paginated list of peering registered prefixes. */
export interface PeeringRegisteredPrefixListResult {
  value?: PeeringRegisteredPrefix[];
  nextLink?: string;
}

/** The display information of an operation. */
export interface OperationDisplayInfo {
  description?: string;
  operation?: string;
  provider?: string;
  resource?: string;
}

/** The peering API operation. */
export interface Operation {
  display?: OperationDisplayInfo;
  isDataAction?: boolean;
  name?: string;
}

/** A paginated list of peering API operations. */
export interface OperationListResult {
  value?: Operation[];
  nextLink?: string;
}

/** The error body returned for failed requests. */
export interface ErrorResponseBody {
  code?: string;
  message?: string;
}

/** The error response that indicates why an operation has failed. */
export interface ErrorResponse {
  code?: string;
  message?: string;
  error?: ErrorResponseBody;
}

/** Constructor options for the SDK client. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** ARM API version, defaults to `2020-01-01-preview`. */
  apiVersion?: string;
  /** Default subscription id used by subscription-scoped operations. */
  subscriptionId?: string;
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
  /** Optional access-token provider; concurrent requests share one refresh. */
  getAccessToken?: () => Promise<string>;
  /** Maximum accepted response payload size in characters (default 8 MiB). */
  maxResponseBytes?: number;
  /** Maximum accepted request payload size in characters (default 4 MiB). */
  maxRequestBytes?: number;
  /** Maximum accepted JSON nesting depth (default 24). */
  maxDepth?: number;
}

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Extra query parameters accepted by the prefix read operations. */
export interface PrefixReadParams {
  expand?: string;
  subscriptionId?: string;
}

/** Options accepted by `listLegacyPeerings`. */
export interface ListLegacyPeeringsParams {
  peeringLocation: string;
  kind: string;
  asn?: number;
  subscriptionId?: string;
}

/** Body of the service provider availability probe. */
export interface CheckServiceProviderAvailabilityInput {
  peeringServiceLocation?: string;
  peeringServiceProvider?: string;
}

/** Arguments of a generic SDK call: path parameters, query and body. */
export interface CallArgs {
  /** Values for the `{param}` placeholders of the endpoint path. */
  path?: Record<string, string | number | boolean | undefined>;
  /** Query-string parameters (`api-version` is added automatically). */
  query?: Record<string, QueryValue>;
  /** JSON request body. */
  body?: unknown;
  /** Abort signal forwarded to fetch. */
  signal?: AbortSignal;
}
