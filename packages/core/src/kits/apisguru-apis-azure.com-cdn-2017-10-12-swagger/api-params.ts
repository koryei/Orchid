/**
 * Call parameters, client options and the generated method surface of the
 * Azure CDN Management API SDK.
 */

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Constructor options for the CDN client. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter (defaults to the spec version). */
  apiVersion?: string;
  /** Bearer token sent as an `Authorization` header. */
  accessToken?: string;
  /** Async token source; concurrent callers share a single in-flight refresh. */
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

/** Parameters addressing a subscription-scoped collection. */
export interface SubscriptionParams {
  readonly subscriptionId: string;
  readonly apiVersion?: string;
}

/** Parameters addressing a profile. */
export interface ProfileParams extends SubscriptionParams {
  readonly resourceGroupName: string;
  readonly profileName: string;
}

/** Parameters addressing an endpoint. */
export interface EndpointParams extends ProfileParams {
  readonly endpointName: string;
}

/** Parameters addressing an origin. */
export interface OriginParams extends EndpointParams {
  readonly originName: string;
}

/** Parameters addressing a custom domain. */
export interface CustomDomainParams extends EndpointParams {
  readonly customDomainName: string;
}

/** Parameters addressing a resource-group scoped collection. */
export interface ResourceGroupParams extends SubscriptionParams {
  readonly resourceGroupName: string;
}

/** Optional `api-version` for provider-level calls. */
export interface ApiVersionParams {
  readonly apiVersion?: string;
}

/** Addressable ARM scope: every nested resource is optional. */
export interface ApiParams {
  readonly subscriptionId?: string;
  readonly resourceGroupName?: string;
  readonly profileName?: string;
  readonly endpointName?: string;
  readonly originName?: string;
  readonly customDomainName?: string;
  readonly apiVersion?: string;
}

/** Camel-cased method name of every OpenAPI operation. */
export type OperationMethod =
  | "checkNameAvailability"
  | "checkNameAvailabilityWithSubscription"
  | "customDomainsCreate"
  | "customDomainsDelete"
  | "customDomainsDisableCustomHttps"
  | "customDomainsEnableCustomHttps"
  | "customDomainsGet"
  | "customDomainsListByEndpoint"
  | "edgeNodesList"
  | "endpointsCreate"
  | "endpointsDelete"
  | "endpointsGet"
  | "endpointsListByProfile"
  | "endpointsListResourceUsage"
  | "endpointsLoadContent"
  | "endpointsPurgeContent"
  | "endpointsStart"
  | "endpointsStop"
  | "endpointsUpdate"
  | "endpointsValidateCustomDomain"
  | "operationsList"
  | "originsGet"
  | "originsListByEndpoint"
  | "originsUpdate"
  | "profilesCreate"
  | "profilesDelete"
  | "profilesGenerateSsoUri"
  | "profilesGet"
  | "profilesList"
  | "profilesListByResourceGroup"
  | "profilesListResourceUsage"
  | "profilesListSupportedOptimizationTypes"
  | "profilesUpdate"
  | "resourceUsageList"
  | "validateProbe";

/** Shape of every route-bound SDK method. */
export type ApiMethod = (
  params?: ApiParams,
  body?: unknown,
  options?: RequestOptions
) => Promise<unknown>;

/** Route-bound methods keyed by camel-cased operation id. */
export type ApiMethods = Record<OperationMethod, ApiMethod>;
