import type { ApiParams, RequestOptions } from "./client";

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
