/**
 * Parameter surface of the Azure Batch Management SDK: the options bag of the
 * client, the per-call options, and one scope type per ARM resource depth.
 */
import type { FetchLike, TokenProvider } from "./models";

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter (defaults to the spec version). */
  apiVersion?: string;
  /** Bearer token sent as an `Authorization` header. */
  accessToken?: string;
  /** OAuth token provider; concurrent callers share one in-flight refresh. */
  getAccessToken?: TokenProvider;
  /** Lifetime in milliseconds of a token returned by `getAccessToken` (default 60000). */
  tokenTtlMs?: number;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Upper bound for a server supplied retry delay in milliseconds (default 2000). */
  maxRetryDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Options accepted by `Operations_List`. */
export interface OperationsListParams {
  apiVersion?: string;
}

/** Subscription-scoped parameters. */
export interface SubscriptionParams {
  subscriptionId: string;
  apiVersion?: string;
}

/** Parameters accepted by `Location_CheckNameAvailability` and `Location_GetQuotas`. */
export interface LocationParams {
  subscriptionId: string;
  locationName: string;
  apiVersion?: string;
}

/** Parameters accepted by resource-group-scoped list operations. */
export interface ResourceGroupParams {
  subscriptionId: string;
  resourceGroupName: string;
  apiVersion?: string;
}

/** Parameters accepted by account-scoped operations. */
export interface AccountParams {
  subscriptionId: string;
  resourceGroupName: string;
  accountName: string;
  apiVersion?: string;
  /** Optional `If-Match` entity state header. */
  ifMatch?: string;
  /** Optional `If-None-Match` entity state header. */
  ifNoneMatch?: string;
}

/** Parameters accepted by application-scoped operations. */
export interface ApplicationParams extends AccountParams {
  applicationName: string;
}

/** Parameters accepted by application-package-scoped operations. */
export interface ApplicationPackageParams extends ApplicationParams {
  versionName: string;
}

/** Parameters accepted by certificate-scoped operations. */
export interface CertificateParams extends AccountParams {
  certificateName: string;
}

/** Parameters accepted by pool-scoped operations. */
export interface PoolParams extends AccountParams {
  poolName: string;
}

/** Pagination parameters accepted by list operations. */
export interface ListParams {
  /** The maximum number of items to return in the response. */
  maxresults?: number;
  /** Comma separated list of properties that should be returned. */
  select?: string;
  /** OData filter expression. */
  filter?: string;
}
