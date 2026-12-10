/**
 * TypeScript types for the Azure API Management ApiVersionSet API
 * (`2020-06-01-preview`), derived from
 * `specs/valid/azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2020-06-33.json`.
 */

/** Generic JSON object used where the specification keeps a free-form object. */
export type JsonObject = Record<string, unknown>;

/** Error envelope returned by the Azure Resource Manager on failure. */
export interface ErrorResponse {
  code?: string;
  message?: string;
  target?: string | null;
  details?: ErrorResponse[] | null;
  innerError?: { code?: string; message?: string } | null;
}

/** Versioning scheme applied to the APIs grouped by a version set. */
export type VersioningScheme = "Segment" | "Query" | "Header";

/** An API version set resource as returned by the service. */
export interface ApiVersionSetContract {
  id?: string;
  name?: string;
  type?: string;
  properties?: ApiVersionSetContractProperties;
}

/** Properties of an {@link ApiVersionSetContract}. */
export interface ApiVersionSetContractProperties {
  displayName: string;
  versioningScheme: VersioningScheme;
  description?: string | null;
  versionQueryName?: string | null;
  versionHeaderName?: string | null;
}

/** Paged collection of API version sets. */
export interface ApiVersionSetCollection {
  value?: ApiVersionSetContract[];
  count?: number;
  nextLink?: string;
}

/** Body for `PUT .../apiVersionSets/{versionSetId}`. */
export interface ApiVersionSetCreateOrUpdateParameters {
  properties: ApiVersionSetContractProperties;
}

/** Body for `PATCH .../apiVersionSets/{versionSetId}`. */
export interface ApiVersionSetUpdateParameters {
  properties: Partial<ApiVersionSetContractProperties>;
}

/** Common `api-version` query value used by every operation of this document. */
export const API_VERSION = "2020-06-01-preview";
