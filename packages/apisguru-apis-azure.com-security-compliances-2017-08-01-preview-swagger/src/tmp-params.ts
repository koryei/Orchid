/**
 * Shared operation parameter contracts for the Microsoft.Security Compliances API.
 *
 * These types mirror the OpenAPI path/query parameters of the Compliances
 * operations and are reused by the SDK client methods, the MCP tool input
 * schemas and the package re-exports so every surface stays in agreement.
 */

/** Optional api-version override for a single call. */
export interface ApiVersionParam {
  apiVersion?: string;
}

/**
 * Scope of the query, can be subscription
 * (`/subscriptions/0b06d9ea-afe6-4779-bd59-30e5c2d9d13f`) or management group
 * (`/providers/Microsoft.Management/managementGroups/mgName`).
 */
export interface ScopeParams {
  scope: string;
}

/** Parameters for listing the compliance scores of a scope. */
export interface ListCompliancesParams extends ScopeParams, ApiVersionParam {}

/** Parameters for reading a single compliance. */
export interface GetComplianceParams extends ScopeParams {
  /** Name of the compliance, for example `2018-01-01Z`. */
  complianceName: string;
}
