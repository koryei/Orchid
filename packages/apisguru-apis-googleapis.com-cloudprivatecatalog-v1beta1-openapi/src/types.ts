/**
 * Response and request shapes for the Google Cloud Private Catalog API v1beta1.
 *
 * Derived from `specs/valid/apisguru-apis-googleapis.com-cloudprivatecatalog-v1beta1-openapi.json`.
 */

/** The readonly representation of a catalog computed with a given resource context. */
export interface Catalog {
  /** Output only. The time when the catalog was created. */
  createTime?: string;
  /** Output only. The description of the catalog. */
  description?: string;
  /** Output only. The descriptive name of the catalog as it appears in UIs. */
  displayName?: string;
  /** Output only. The resource name of the target catalog, in the format of `catalogs/{catalog_id}`. */
  name?: string;
  /** Output only. The time when the catalog was last updated. */
  updateTime?: string;
}

/** The readonly representation of a product computed with a given resource context. */
export interface Product {
  /** Output only. The type of the product asset. */
  assetType?: string;
  /** Output only. The time when the product was created. */
  createTime?: string;
  /** Output only. The display metadata used to describe the product. */
  displayMetadata?: Record<string, unknown>;
  /** Output only. The icon URI of the product. */
  iconUri?: string;
  /** Output only. The resource name of the target product. */
  name?: string;
  /** Output only. The time when the product was last updated. */
  updateTime?: string;
}

/** The consumer representation of a version, a child resource under a product. */
export interface Version {
  /** Output only. The validated asset ready to be provisioned. */
  asset?: Record<string, unknown>;
  /** Output only. The time when the version was created. */
  createTime?: string;
  /** Output only. The user-supplied description of the version. */
  description?: string;
  /** Output only. The resource name of the version. */
  name?: string;
  /** Output only. The time when the version was last updated. */
  updateTime?: string;
}

/** Response message for PrivateCatalog.SearchCatalogs. */
export interface SearchCatalogsResponse {
  /** The catalogs computed from the resource context. */
  catalogs?: Catalog[];
  /** Pagination token for the next page, absent on the last page. */
  nextPageToken?: string;
}

/** Response message for PrivateCatalog.SearchProducts. */
export interface SearchProductsResponse {
  /** Pagination token for the next page, absent on the last page. */
  nextPageToken?: string;
  /** The product resources computed from the resource context. */
  products?: Product[];
}

/** Response message for PrivateCatalog.SearchVersions. */
export interface SearchVersionsResponse {
  /** Pagination token for the next page, absent on the last page. */
  nextPageToken?: string;
  /** The version resources computed from the resource context. */
  versions?: Version[];
}

/**
 * Query parameters shared by every search operation.
 *
 * `resource`-scoped filters (`pageSize`, `pageToken`, `query`) are documented
 * per operation; the remaining fields mirror the Google common parameters.
 */
export interface SearchQueryParams {
  /** The maximum number of entries that are requested. */
  pageSize?: number;
  /** Pagination token returned from a previous search call. */
  pageToken?: string;
  /** The query used to filter the returned resources. */
  query?: string;
  /** V1 error format: `1` or `2`. */
  xgafv?: "1" | "2";
  /** OAuth 2.0 token for the current user. */
  oauthToken?: string;
  /** JSONP callback name. */
  callback?: string;
  /** Data format for the response. */
  alt?: "json" | "media" | "proto";
  /** API key identifying the calling project. */
  key?: string;
  /** OAuth access token, alternative to the bearer header. */
  accessToken?: string;
  /** Upload protocol for media requests. */
  uploadProtocol?: string;
  /** Returns the response with indentation and line breaks. */
  prettyPrint?: boolean;
  /** Quota bucket identifier, up to 40 arbitrary characters. */
  quotaUser?: string;
  /** Selector specifying which fields to include in a partial response. */
  fields?: string;
  /** Legacy upload protocol for media requests. */
  uploadType?: string;
}

/**
 * Resource context accepted by the search endpoints, in one of the following
 * forms: `projects/{project_id}`, `folders/{folder_id}` or
 * `organizations/{organization_id}`.
 */
export type ResourceContext = string;
