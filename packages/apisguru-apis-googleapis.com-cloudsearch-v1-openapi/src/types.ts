/**
 * Shared TypeScript types for the Google Cloud Search API v1 SDK.
 *
 * Cloud Search payloads are deeply nested protobuf-JSON objects. Request
 * payloads keep an open index signature (so callers can pass any field of the
 * upstream schema) while response types model the fields the SDK reads.
 */

/** Any JSON value as accepted or returned by the Cloud Search REST API. */
export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

/** A free-form JSON object payload. */
export interface JsonObject {
  [key: string]: unknown;
}

/** Google API `Status` error model used by long-running operations. */
export interface Status {
  code?: number;
  message?: string;
  details?: JsonObject[];
}

/** A long-running operation returned by mutating Cloud Search calls. */
export interface Operation {
  name?: string;
  metadata?: JsonObject;
  done?: boolean;
  error?: Status;
  response?: JsonObject;
}

/** A calendar date without time or timezone. */
export interface Date_ {
  year?: number;
  month?: number;
  day?: number;
}

/** Reference to a user, group or domain. */
export interface Principal extends JsonObject {
  groupResourceName?: string;
  userResourceName?: string;
  gsuitePrincipal?: {
    gsuiteDomain?: boolean;
    gsuiteGroupEmail?: string;
    gsuiteUserEmail?: string;
  };
}

/** Debug options shared by every Cloud Search RPC. */
export interface DebugOptions extends JsonObject {
  enableDebugging?: boolean;
}

/** Access control list of an indexed item. */
export interface ItemAcl extends JsonObject {
  aclInheritanceType?: "NOT_APPLICABLE" | "CHILD_OVERRIDE" | "PARENT_OVERRIDE" | "BOTH_PERMIT";
  deniedReaders?: Principal[];
  inheritAclFrom?: string;
  owners?: Principal[];
  readers?: Principal[];
}

/** Content of an item to be indexed. */
export interface ItemContent extends JsonObject {
  contentDataRef?: { name?: string };
  contentFormat?: "UNSPECIFIED" | "HTML" | "TEXT" | "RAW";
  hash?: string;
  inlineContent?: string;
}

/** Metadata attached to an indexed item. */
export interface ItemMetadata extends JsonObject {
  containerName?: string;
  contentLanguage?: string;
  createTime?: string;
  hash?: string;
  mimeType?: string;
  objectType?: string;
  sourceRepositoryUrl?: string;
  title?: string;
  updateTime?: string;
}

/** Status of an indexed item. */
export interface ItemStatus extends JsonObject {
  code?: "CODE_UNSPECIFIED" | "ERROR" | "MODIFIED" | "NEW_ITEM" | "ACCEPTED";
  processingErrors?: JsonObject[];
  repositoryErrors?: JsonObject[];
}

/** A single object in the search index. */
export interface Item extends JsonObject {
  name?: string;
  acl?: ItemAcl;
  content?: ItemContent;
  itemType?: "UNSPECIFIED" | "CONTENT_ITEM" | "CONTAINER_ITEM" | "VIRTUAL_CONTAINER_ITEM";
  metadata?: ItemMetadata;
  payload?: string;
  queue?: string;
  status?: ItemStatus;
  structuredData?: JsonObject;
  version?: string;
}

/** A data source registration. */
export interface DataSource extends JsonObject {
  name?: string;
  displayName?: string;
  shortName?: string;
  disableModifications?: boolean;
  disableServing?: boolean;
  indexingServiceAccounts?: string[];
  itemsVisibility?: JsonObject[];
  operationIds?: string[];
  returnThumbnailUrls?: boolean;
}

/** A search application registration. */
export interface SearchApplication extends JsonObject {
  name?: string;
  displayName?: string;
  dataSourceRestrictions?: JsonObject[];
  defaultFacetOptions?: JsonObject[];
  defaultSortOptions?: JsonObject;
  enableAuditLog?: boolean;
  operationIds?: string[];
  queryInterpretationConfig?: JsonObject;
  returnResultThumbnailUrls?: boolean;
  scoringConfig?: JsonObject;
  sourceConfig?: JsonObject[];
}

/** Customer-level settings. */
export interface CustomerSettings extends JsonObject {
  auditLoggingSettings?: JsonObject;
  vpcSettings?: JsonObject;
}

/** The schema registered for a data source. */
export interface Schema extends JsonObject {
  objectDefinitions?: JsonObject[];
  operationIds?: string[];
}

/** Media payload used by the resumable media upload endpoint. */
export interface Media extends JsonObject {
  resourceName?: string;
}

/** The search API request. */
export interface SearchRequest extends JsonObject {
  query?: string;
  pageSize?: number;
  start?: number;
  contextAttributes?: JsonObject[];
  dataSourceRestrictions?: JsonObject[];
  facetOptions?: JsonObject[];
  queryInterpretationOptions?: JsonObject;
  requestOptions?: JsonObject;
  sortOptions?: JsonObject;
}

/** A single search hit. */
export interface SearchResult extends JsonObject {
  title?: string;
  url?: string;
  snippet?: JsonObject;
  metadata?: JsonObject;
  clusteredResults?: SearchResult[];
  debugInfo?: JsonObject;
}

/** The search API response. */
export interface SearchResponse extends JsonObject {
  results?: SearchResult[];
  facetResults?: JsonObject[];
  hasMoreResults?: boolean;
  queryInterpretation?: JsonObject;
  resultCountEstimate?: string;
  resultCountExact?: string;
  resultCounts?: JsonObject;
  spellResults?: JsonObject[];
  structuredResults?: JsonObject[];
  debugInfo?: JsonObject;
  errorInfo?: JsonObject;
}

/** The suggest API request. */
export interface SuggestRequest extends JsonObject {
  query?: string;
  dataSourceRestrictions?: JsonObject[];
  requestOptions?: JsonObject;
}

/** The suggest API response. */
export interface SuggestResponse extends JsonObject {
  suggestResults?: JsonObject[];
}

/** A source the caller may search. */
export interface QuerySource extends JsonObject {
  displayName?: string;
  operators?: JsonObject[];
  shortName?: string;
  source?: JsonObject;
}

/** Response of the query sources listing. */
export interface ListQuerySourcesResponse extends JsonObject {
  nextPageToken?: string;
  sources?: QuerySource[];
}

/** Response of the operation listing. */
export interface ListOperationsResponse extends JsonObject {
  nextPageToken?: string;
  operations?: Operation[];
}

/** Response of the data source listing. */
export interface ListDataSourceResponse extends JsonObject {
  nextPageToken?: string;
  sources?: DataSource[];
}

/** Response of the search application listing. */
export interface ListSearchApplicationsResponse extends JsonObject {
  nextPageToken?: string;
  searchApplications?: SearchApplication[];
}
