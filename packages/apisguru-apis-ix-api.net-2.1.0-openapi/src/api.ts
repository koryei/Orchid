/**
 * Public type surface of the IX-API SDK.
 *
 * Everything here is erased at compile time: it costs nothing in the bundle
 * yet keeps the runtime table-driven client fully typed.
 */

/** Any JSON value returned by IX-API. */
export type Json = null | boolean | number | string | Json[] | { [key: string]: Json };

/** Value accepted as a path parameter. */
export type PathValue = string | number;

/** Value accepted as a query-string parameter (arrays are comma-joined). */
export type QueryValue = string | number | boolean | readonly (string | number)[] | null | undefined;

/** Query-string bag, e.g. `{ state: "production", id: ["a", "b"] }`. */
export type QueryParams = Record<string, QueryValue>;

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Parameters accepted by `IxApiClient.requestOperation`. */
export interface OperationParams {
  readonly path?: Record<string, PathValue>;
  readonly query?: QueryParams;
  readonly body?: unknown;
  readonly signal?: AbortSignal;
}

/** Constructor options for `IxApiClient`. */
export interface ClientOptions {
  /** API root, defaults to the IX-API server URL. */
  baseUrl?: string;
  /** Bearer token sent as `Authorization: Bearer <token>`. */
  accessToken?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Upper bound for a single backoff wait in milliseconds (default 2000). */
  maxRetryDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** An IX-API authentication token pair. */
export interface AuthToken {
  readonly access_token: string;
  readonly refresh_token: string;
}

/** Cancellation policy of a service or config. */
export interface CancellationPolicy {
  readonly decommission_at: string;
  readonly charged_until: string;
}

/** RFC 7807 problem document returned on errors. */
export interface ProblemResponse {
  readonly type?: string;
  readonly title?: string;
  readonly status?: number;
  readonly detail?: string;
  readonly instance?: string;
}

/**
 * Convenience methods, one per OpenAPI operation.
 *
 * They are installed on `IxApiClient.prototype` from the endpoint table at
 * load time; this interface is the type-level half of that mechanism, so it is
 * completely erased from the emitted bundle.
 */
export interface ApiMethods {
  accountsList(query?: QueryParams, signal?: AbortSignal): Promise<Json>;
  accountsCreate(body: unknown, signal?: AbortSignal): Promise<Json>;
  accountsDestroy(id: PathValue, body?: unknown, signal?: AbortSignal): Promise<Json>;
  accountsRead(id: PathValue, signal?: AbortSignal): Promise<Json>;
  accountsPartialUpdate(id: PathValue, body: unknown, signal?: AbortSignal): Promise<Json>;
  accountsUpdate(id: PathValue, body: unknown, signal?: AbortSignal): Promise<Json>;
  authTokenRefresh(body: unknown, signal?: AbortSignal): Promise<AuthToken>;
  authTokenCreate(body: unknown, signal?: AbortSignal): Promise<AuthToken>;
  connectionsList(query?: QueryParams, signal?: AbortSignal): Promise<Json>;
  connectionsRead(id: PathValue, signal?: AbortSignal): Promise<Json>;
  contactsList(query?: QueryParams, signal?: AbortSignal): Promise<Json>;
  contactsCreate(body: unknown, signal?: AbortSignal): Promise<Json>;
  contactsDestroy(id: PathValue, body?: unknown, signal?: AbortSignal): Promise<Json>;
  contactsRead(id: PathValue, signal?: AbortSignal): Promise<Json>;
  contactsPartialUpdate(id: PathValue, body: unknown, signal?: AbortSignal): Promise<Json>;
  contactsUpdate(id: PathValue, body: unknown, signal?: AbortSignal): Promise<Json>;
  devicesList(query?: QueryParams, signal?: AbortSignal): Promise<Json>;
  devicesRead(id: PathValue, signal?: AbortSignal): Promise<Json>;
  facilitiesList(query?: QueryParams, signal?: AbortSignal): Promise<Json>;
  facilitiesRead(id: PathValue, signal?: AbortSignal): Promise<Json>;
  apiHealthRead(signal?: AbortSignal): Promise<Json>;
  apiImplementationRead(signal?: AbortSignal): Promise<Json>;
  ipsList(query?: QueryParams, signal?: AbortSignal): Promise<Json>;
  ipsCreate(body: unknown, signal?: AbortSignal): Promise<Json>;
  ipsRead(id: PathValue, signal?: AbortSignal): Promise<Json>;
  ipsPartialUpdate(id: PathValue, body: unknown, signal?: AbortSignal): Promise<Json>;
  ipsUpdate(id: PathValue, body: unknown, signal?: AbortSignal): Promise<Json>;
  macsList(query?: QueryParams, signal?: AbortSignal): Promise<Json>;
  macsCreate(body: unknown, signal?: AbortSignal): Promise<Json>;
  macsDestroy(id: PathValue, body?: unknown, signal?: AbortSignal): Promise<Json>;
  macsRead(id: PathValue, signal?: AbortSignal): Promise<Json>;
  memberJoiningRulesList(query?: QueryParams, signal?: AbortSignal): Promise<Json>;
  memberJoiningRulesCreate(body: unknown, signal?: AbortSignal): Promise<Json>;
  memberJoiningRulesDestroy(id: PathValue, body?: unknown, signal?: AbortSignal): Promise<Json>;
  memberJoiningRulesRead(id: PathValue, signal?: AbortSignal): Promise<Json>;
  memberJoiningRulesPartialUpdate(id: PathValue, body: unknown, signal?: AbortSignal): Promise<Json>;
  memberJoiningRulesUpdate(id: PathValue, body: unknown, signal?: AbortSignal): Promise<Json>;
  metroAreaNetworksList(query?: QueryParams, signal?: AbortSignal): Promise<Json>;
  metroAreaNetworksRead(id: PathValue, signal?: AbortSignal): Promise<Json>;
  metroAreasList(query?: QueryParams, signal?: AbortSignal): Promise<Json>;
  metroAreasRead(id: PathValue, signal?: AbortSignal): Promise<Json>;
  networkFeatureConfigsList(query?: QueryParams, signal?: AbortSignal): Promise<Json>;
  networkFeatureConfigsCreate(body: unknown, signal?: AbortSignal): Promise<Json>;
  networkFeatureConfigsDestroy(id: PathValue, body?: unknown, signal?: AbortSignal): Promise<Json>;
  networkFeatureConfigsRead(id: PathValue, signal?: AbortSignal): Promise<Json>;
  networkFeatureConfigsPartialUpdate(id: PathValue, body: unknown, signal?: AbortSignal): Promise<Json>;
  networkFeatureConfigsUpdate(id: PathValue, body: unknown, signal?: AbortSignal): Promise<Json>;
  networkFeaturesList(query?: QueryParams, signal?: AbortSignal): Promise<Json>;
  networkFeaturesRead(id: PathValue, signal?: AbortSignal): Promise<Json>;
  networkServiceConfigsList(query?: QueryParams, signal?: AbortSignal): Promise<Json>;
  networkServiceConfigsCreate(body: unknown, signal?: AbortSignal): Promise<Json>;
  networkServiceConfigsDestroy(id: PathValue, body?: unknown, signal?: AbortSignal): Promise<Json>;
  networkServiceConfigsRead(id: PathValue, signal?: AbortSignal): Promise<Json>;
  networkServiceConfigsPartialUpdate(id: PathValue, body: unknown, signal?: AbortSignal): Promise<Json>;
  networkServiceConfigsUpdate(id: PathValue, body: unknown, signal?: AbortSignal): Promise<Json>;
  networkServiceConfigCancellationPolicyRead(
    id: PathValue,
    query?: QueryParams,
    signal?: AbortSignal
  ): Promise<CancellationPolicy>;
  networkServicesList(query?: QueryParams, signal?: AbortSignal): Promise<Json>;
  networkServicesCreate(body: unknown, signal?: AbortSignal): Promise<Json>;
  networkServicesDestroy(id: PathValue, body?: unknown, signal?: AbortSignal): Promise<Json>;
  networkServicesRead(id: PathValue, signal?: AbortSignal): Promise<Json>;
  networkServicesPartialUpdate(id: PathValue, body: unknown, signal?: AbortSignal): Promise<Json>;
  networkServicesUpdate(id: PathValue, body: unknown, signal?: AbortSignal): Promise<Json>;
  networkServiceCancellationPolicyRead(
    id: PathValue,
    query?: QueryParams,
    signal?: AbortSignal
  ): Promise<CancellationPolicy>;
  networkServiceChangeRequestDestroy(id: PathValue, body?: unknown, signal?: AbortSignal): Promise<Json>;
  networkServiceChangeRequestRead(id: PathValue, signal?: AbortSignal): Promise<Json>;
  networkServiceChangeRequestCreate(id: PathValue, body: unknown, signal?: AbortSignal): Promise<Json>;
  popsList(query?: QueryParams, signal?: AbortSignal): Promise<Json>;
  popsRead(id: PathValue, signal?: AbortSignal): Promise<Json>;
  portsList(query?: QueryParams, signal?: AbortSignal): Promise<Json>;
  portsRead(id: PathValue, signal?: AbortSignal): Promise<Json>;
  productOfferingsList(query?: QueryParams, signal?: AbortSignal): Promise<Json>;
  productOfferingsRead(id: PathValue, signal?: AbortSignal): Promise<Json>;
  roleAssignmentsList(query?: QueryParams, signal?: AbortSignal): Promise<Json>;
  roleAssignmentsCreate(body: unknown, signal?: AbortSignal): Promise<Json>;
  roleAssignmentsDestroy(assignmentId: PathValue, signal?: AbortSignal): Promise<Json>;
  roleAssignmentsRead(assignmentId: PathValue, signal?: AbortSignal): Promise<Json>;
  rolesList(query?: QueryParams, signal?: AbortSignal): Promise<Json>;
  rolesRead(id: PathValue, query?: QueryParams, signal?: AbortSignal): Promise<Json>;
}
