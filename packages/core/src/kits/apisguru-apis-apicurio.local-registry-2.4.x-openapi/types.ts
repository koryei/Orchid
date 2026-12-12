/** One OpenAPI operation exposed by the Registry SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined | readonly (string | number)[];

/** Query-string parameters keyed by name. */
export type QueryParams = Record<string, QueryValue>;

/** Artifact type name (for example `AVRO` or `OPENAPI`). */
export type ArtifactType = string;

/** Lifecycle state of an artifact or artifact version. */
export type ArtifactState = "ENABLED" | "DISABLED" | "DEPRECATED";

/** Name of a rule the registry can enforce. */
export type RuleType = "VALIDITY" | "COMPATIBILITY";

/** Behaviour when content is created for an existing artifact ID. */
export type IfExists = "FAIL" | "UPDATE" | "RETURN" | "RETURN_OR_UPDATE";

/** Sort direction for paged results. */
export type SortOrder = "asc" | "desc";

/** Field paged results can be sorted by. */
export type SortBy = "name" | "createdOn";

/** Role a principal can hold. */
export type RoleType = "READ_ONLY" | "DEVELOPER" | "ADMIN";

/** Logger levels understood by the registry. */
export type LogLevel =
  | "DEBUG"
  | "TRACE"
  | "WARN"
  | "ERROR"
  | "SEVERE"
  | "WARNING"
  | "INFO"
  | "CONFIG"
  | "FINE"
  | "FINER"
  | "FINEST";

/** User-defined name/value pairs. */
export type Properties = Record<string, string>;

/** A reference to another artifact. */
export interface ArtifactReference {
  readonly groupId: string;
  readonly artifactId: string;
  readonly name: string;
  readonly version?: string;
}

/** Metadata describing an artifact. */
export interface ArtifactMetaData {
  readonly id: string;
  readonly createdBy: string;
  readonly createdOn: string;
  readonly modifiedBy: string;
  readonly modifiedOn: string;
  readonly version: string;
  readonly type: ArtifactType;
  readonly globalId: number;
  readonly contentId: number;
  readonly state: ArtifactState;
  readonly groupId?: string;
  readonly name?: string;
  readonly description?: string;
  readonly labels?: readonly string[];
  readonly properties?: Properties;
  readonly references?: readonly ArtifactReference[];
}

/** Metadata describing one artifact version. */
export interface VersionMetaData {
  readonly createdOn: string;
  readonly createdBy: string;
  readonly version: string;
  readonly type: ArtifactType;
  readonly globalId: number;
  readonly id: string;
  readonly contentId: number;
  readonly state?: ArtifactState;
  readonly groupId?: string;
  readonly name?: string;
  readonly description?: string;
  readonly labels?: readonly string[];
  readonly properties?: Properties;
}

/** The user-editable portion of artifact or version metadata. */
export interface EditableMetaData {
  name?: string;
  description?: string;
  labels?: readonly string[];
  properties?: Properties;
}

/** Ownership record of an artifact. */
export interface ArtifactOwner {
  owner?: string;
}

/** Rule configuration payload. */
export interface Rule {
  type?: RuleType;
  config: string;
}

/** Request body used to change an artifact or version state. */
export interface UpdateState {
  state: ArtifactState;
}

/** Mapping between a principal and a role. */
export interface RoleMapping {
  principalId: string;
  role: RoleType;
  principalName?: string;
}

/** Request body used to change a principal's role. */
export interface UpdateRole {
  role: RoleType;
}

/** A single configuration property. */
export interface ConfigurationProperty {
  name: string;
  value: string;
  type: string;
  label: string;
  description: string;
}

/** Request body used to change a configuration property. */
export interface UpdateConfigurationProperty {
  value: string;
}

/** Logger configuration. */
export interface LogConfiguration {
  level: LogLevel;
}

/** Named logger configuration. */
export interface NamedLogConfiguration {
  name: string;
  level: LogLevel;
}

/** Metadata of a group. */
export interface GroupMetaData {
  id: string;
  description: string;
  createdBy: string;
  createdOn: string;
  modifiedBy: string;
  modifiedOn: string;
  properties: Properties;
}

/** Request body used to create a group. */
export interface CreateGroupMetaData {
  id: string;
  description?: string;
  properties?: Properties;
}

/** A group entry returned by the search API. */
export interface SearchedGroup {
  description: string;
  createdBy: string;
  createdOn: string;
  modifiedBy: string;
  modifiedOn: string;
  id: string;
}

/** Paginated group search response. */
export interface GroupSearchResults {
  count: number;
  groups: readonly SearchedGroup[];
}

/** An artifact entry returned by the search API. */
export interface SearchedArtifact {
  createdBy: string;
  createdOn: string;
  id: string;
  type: ArtifactType;
  state: ArtifactState;
  groupId?: string;
  name?: string;
  description?: string;
  labels?: readonly string[];
  modifiedBy?: string;
  modifiedOn?: string;
}

/** A version entry returned by the search API. */
export interface SearchedVersion {
  createdBy: string;
  createdOn: string;
  type: ArtifactType;
  state: ArtifactState;
  globalId: number;
  version: string;
  contentId: number;
  references: readonly ArtifactReference[];
  name?: string;
  description?: string;
  labels?: readonly string[];
  properties?: Properties;
}

/** Paginated artifact search response. */
export interface ArtifactSearchResults {
  count: number;
  artifacts: readonly SearchedArtifact[];
}

/** Paginated version search response. */
export interface VersionSearchResults {
  count: number;
  versions: readonly SearchedVersion[];
}

/** Information about the running registry system. */
export interface SystemInfo {
  name?: string;
  description?: string;
  version?: string;
  builtOn?: string;
}

/** Resource limits applied by the running registry. */
export interface Limits {
  maxTotalSchemasCount?: number;
  maxSchemaSizeBytes?: number;
  maxArtifactsCount?: number;
  maxVersionsPerArtifactCount?: number;
  maxArtifactPropertiesCount?: number;
  maxPropertyKeySizeBytes?: number;
  maxPropertyValueSizeBytes?: number;
  maxArtifactLabelsCount?: number;
  maxLabelSizeBytes?: number;
  maxArtifactNameLengthChars?: number;
  maxArtifactDescriptionLengthChars?: number;
  maxRequestsPerSecondCount?: number;
}

/** Information about the authenticated user. */
export interface UserInfo {
  username?: string;
  displayName?: string;
  admin?: boolean;
  developer?: boolean;
  viewer?: boolean;
}

/** Download link returned by the export operation. */
export interface DownloadRef {
  downloadId: string;
  href?: string;
}

/** Artifact type descriptor. */
export interface ArtifactTypeInfo {
  name?: string;
}

/** Error payload returned by the registry for 4xx/5xx responses. */
export interface RegistryError {
  error_code?: number;
  message?: string;
  detail?: string;
  name?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the public Apicurio Registry v2 root. */
  baseUrl?: string;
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
  /** Hard cap on a single response body, in characters (default 8 MiB). */
  maxResponseChars?: number;
}

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Artifact headers accepted when content is written. */
export interface ArtifactHeaders {
  artifactType?: ArtifactType;
  artifactId?: string;
  version?: string;
  name?: string;
  nameEncoded?: string;
  description?: string;
  descriptionEncoded?: string;
  contentHash?: string;
  hashAlgorithm?: "SHA256" | "MD5";
}

/** Paging parameters shared by list operations. */
export interface PageParams {
  limit?: number;
  offset?: number;
  order?: SortOrder;
  orderby?: SortBy;
}

/** Filters accepted by the artifact search operation. */
export interface SearchArtifactsParams extends PageParams {
  name?: string;
  labels?: readonly string[];
  properties?: readonly string[];
  description?: string;
  group?: string;
  globalId?: number;
  contentId?: number;
}

/** Filters accepted by the content-based artifact search operation. */
export interface SearchArtifactsByContentParams {
  canonical?: boolean;
  artifactType?: ArtifactType;
  offset?: number;
  limit?: number;
  order?: SortOrder;
  orderby?: SortBy;
}

/** Positional values for `{placeholder}` path segments, in template order. */
export type PathParams = readonly (string | number)[];

/** Header parameters keyed by header name. */
export type HeaderParams = Record<string, string>;

/** Any object usable as a query-string parameter bag. */
export type QueryInput = object;

/** One low-level request description accepted by {@link OrchidClient.dispatch}. */
export interface Dispatch {
  method: string;
  path: string;
  pathParams?: PathParams;
  query?: QueryInput;
  headers?: HeaderParams;
  body?: unknown;
  signal?: AbortSignal;
}
