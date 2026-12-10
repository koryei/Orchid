/**
 * Hand-written TypeScript models for the Azure API Management ApiVersionSet
 * API (`2021-12-01-preview`). All interfaces are structural and dependency
 * free so they can be consumed by the SDK, the MCP server and downstream code.
 */

/** A single Api Version Set entity as returned by the management plane. */
export interface ApiVersionSetContract {
  /** Resource identifier of the version set. */
  id?: string;
  /** Resource name of the version set. */
  name?: string;
  /** Resource type, always `Microsoft.ApiManagement/service/apiVersionSets`. */
  type?: string;
  /** Resource properties. */
  properties?: ApiVersionSetContractProperties;
}

/** Properties of an {@link ApiVersionSetContract}. */
export interface ApiVersionSetContractProperties {
  /** Free-form description of the version set. */
  description?: string;
  /** Name displayed in the developer portal. */
  displayName: string;
  /** Scheme used to version the grouped APIs. */
  versioningScheme: "Segment" | "Query" | "Header";
  /** Header name used when `versioningScheme` is `Header`. */
  versionHeaderName?: string;
  /** Query parameter name used when `versioningScheme` is `Query`. */
  versionQueryName?: string;
}

/** Paged collection of Api Version Sets. */
export interface ApiVersionSetCollection {
  /** The page of version set entities. */
  value?: ApiVersionSetContract[];
  /** Absolute URL of the next page, when more results exist. */
  nextLink?: string;
  /** Number of entities in `value`. */
  count?: number;
}

/** Payload accepted by the create-or-update operation. */
export interface ApiVersionSetUpdateParameters {
  /** Resource properties to update. */
  properties?: ApiVersionSetContractProperties;
}

/** Error envelope returned by the Azure management plane. */
export interface ErrorResponse {
  /** Top-level error code, e.g. `ResourceNotFound`. */
  code?: string;
  /** Human readable error message. */
  message?: string;
  /** Additional error details. */
  details?: ErrorFieldContract[];
}

/** A single field-level error detail. */
export interface ErrorFieldContract {
  /** Machine readable error code. */
  code?: string;
  /** Target field or resource. */
  target?: string;
  /** Human readable message. */
  message?: string;
}
