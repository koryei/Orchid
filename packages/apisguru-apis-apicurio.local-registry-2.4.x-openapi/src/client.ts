/**
 * Zero-dependency TypeScript SDK for the Apicurio Registry API v2 (2.4.x)
 * (`apisguru-apis-apicurio.local-registry-2.4.x-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */
import {
  SecurityError,
  assertBodySize,
  assertNoPrototypePollution,
  assertSafeHeaderName,
  assertSafeHeaderValue,
  assertSafePathParam,
  assertSafeQueryKey,
  assertSafeQueryValue,
  redactSecrets,
  sensitiveHeaderValues,
  stripPollutionInPlace,
} from "./security";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/admin/artifactTypes", operationId: "listArtifactTypes" },
  { method: "GET", path: "/admin/config/properties", operationId: "listConfigProperties" },
  { method: "DELETE", path: "/admin/config/properties/{propertyName}", operationId: "resetConfigProperty" },
  { method: "GET", path: "/admin/config/properties/{propertyName}", operationId: "getConfigProperty" },
  { method: "PUT", path: "/admin/config/properties/{propertyName}", operationId: "updateConfigProperty" },
  { method: "GET", path: "/admin/export", operationId: "exportData" },
  { method: "POST", path: "/admin/import", operationId: "importData" },
  { method: "GET", path: "/admin/loggers", operationId: "listLogConfigurations" },
  { method: "DELETE", path: "/admin/loggers/{logger}", operationId: "removeLogConfiguration" },
  { method: "GET", path: "/admin/loggers/{logger}", operationId: "getLogConfiguration" },
  { method: "PUT", path: "/admin/loggers/{logger}", operationId: "setLogConfiguration" },
  { method: "GET", path: "/admin/roleMappings", operationId: "listRoleMappings" },
  { method: "POST", path: "/admin/roleMappings", operationId: "createRoleMapping" },
  { method: "DELETE", path: "/admin/roleMappings/{principalId}", operationId: "deleteRoleMapping" },
  { method: "GET", path: "/admin/roleMappings/{principalId}", operationId: "getRoleMapping" },
  { method: "PUT", path: "/admin/roleMappings/{principalId}", operationId: "updateRoleMapping" },
  { method: "DELETE", path: "/admin/rules", operationId: "deleteAllGlobalRules" },
  { method: "GET", path: "/admin/rules", operationId: "listGlobalRules" },
  { method: "POST", path: "/admin/rules", operationId: "createGlobalRule" },
  { method: "DELETE", path: "/admin/rules/{rule}", operationId: "deleteGlobalRule" },
  { method: "GET", path: "/admin/rules/{rule}", operationId: "getGlobalRuleConfig" },
  { method: "PUT", path: "/admin/rules/{rule}", operationId: "updateGlobalRuleConfig" },
  { method: "GET", path: "/groups", operationId: "listGroups" },
  { method: "POST", path: "/groups", operationId: "createGroup" },
  { method: "DELETE", path: "/groups/{groupId}", operationId: "deleteGroupById" },
  { method: "GET", path: "/groups/{groupId}", operationId: "getGroupById" },
  { method: "DELETE", path: "/groups/{groupId}/artifacts", operationId: "deleteArtifactsInGroup" },
  { method: "GET", path: "/groups/{groupId}/artifacts", operationId: "listArtifactsInGroup" },
  { method: "POST", path: "/groups/{groupId}/artifacts", operationId: "createArtifact" },
  { method: "DELETE", path: "/groups/{groupId}/artifacts/{artifactId}", operationId: "deleteArtifact" },
  { method: "GET", path: "/groups/{groupId}/artifacts/{artifactId}", operationId: "getLatestArtifact" },
  { method: "PUT", path: "/groups/{groupId}/artifacts/{artifactId}", operationId: "updateArtifact" },
  { method: "GET", path: "/groups/{groupId}/artifacts/{artifactId}/meta", operationId: "getArtifactMetaData" },
  {
    method: "POST",
    path: "/groups/{groupId}/artifacts/{artifactId}/meta",
    operationId: "getArtifactVersionMetaDataByContent",
  },
  { method: "PUT", path: "/groups/{groupId}/artifacts/{artifactId}/meta", operationId: "updateArtifactMetaData" },
  { method: "GET", path: "/groups/{groupId}/artifacts/{artifactId}/owner", operationId: "getArtifactOwner" },
  { method: "PUT", path: "/groups/{groupId}/artifacts/{artifactId}/owner", operationId: "updateArtifactOwner" },
  { method: "DELETE", path: "/groups/{groupId}/artifacts/{artifactId}/rules", operationId: "deleteArtifactRules" },
  { method: "GET", path: "/groups/{groupId}/artifacts/{artifactId}/rules", operationId: "listArtifactRules" },
  { method: "POST", path: "/groups/{groupId}/artifacts/{artifactId}/rules", operationId: "createArtifactRule" },
  {
    method: "DELETE",
    path: "/groups/{groupId}/artifacts/{artifactId}/rules/{rule}",
    operationId: "deleteArtifactRule",
  },
  {
    method: "GET",
    path: "/groups/{groupId}/artifacts/{artifactId}/rules/{rule}",
    operationId: "getArtifactRuleConfig",
  },
  {
    method: "PUT",
    path: "/groups/{groupId}/artifacts/{artifactId}/rules/{rule}",
    operationId: "updateArtifactRuleConfig",
  },
  { method: "PUT", path: "/groups/{groupId}/artifacts/{artifactId}/state", operationId: "updateArtifactState" },
  { method: "PUT", path: "/groups/{groupId}/artifacts/{artifactId}/test", operationId: "testUpdateArtifact" },
  { method: "GET", path: "/groups/{groupId}/artifacts/{artifactId}/versions", operationId: "listArtifactVersions" },
  { method: "POST", path: "/groups/{groupId}/artifacts/{artifactId}/versions", operationId: "createArtifactVersion" },
  {
    method: "DELETE",
    path: "/groups/{groupId}/artifacts/{artifactId}/versions/{version}",
    operationId: "deleteArtifactVersion",
  },
  {
    method: "GET",
    path: "/groups/{groupId}/artifacts/{artifactId}/versions/{version}",
    operationId: "getArtifactVersion",
  },
  {
    method: "DELETE",
    path: "/groups/{groupId}/artifacts/{artifactId}/versions/{version}/meta",
    operationId: "deleteArtifactVersionMetaData",
  },
  {
    method: "GET",
    path: "/groups/{groupId}/artifacts/{artifactId}/versions/{version}/meta",
    operationId: "getArtifactVersionMetaData",
  },
  {
    method: "PUT",
    path: "/groups/{groupId}/artifacts/{artifactId}/versions/{version}/meta",
    operationId: "updateArtifactVersionMetaData",
  },
  {
    method: "GET",
    path: "/groups/{groupId}/artifacts/{artifactId}/versions/{version}/references",
    operationId: "getArtifactVersionReferences",
  },
  {
    method: "PUT",
    path: "/groups/{groupId}/artifacts/{artifactId}/versions/{version}/state",
    operationId: "updateArtifactVersionState",
  },
  { method: "GET", path: "/ids/contentHashes/{contentHash}/", operationId: "getContentByHash" },
  { method: "GET", path: "/ids/contentHashes/{contentHash}/references", operationId: "referencesByContentHash" },
  { method: "GET", path: "/ids/contentIds/{contentId}/", operationId: "getContentById" },
  { method: "GET", path: "/ids/contentIds/{contentId}/references", operationId: "referencesByContentId" },
  { method: "GET", path: "/ids/globalIds/{globalId}", operationId: "getContentByGlobalId" },
  { method: "GET", path: "/ids/globalIds/{globalId}/references", operationId: "referencesByGlobalId" },
  { method: "GET", path: "/search/artifacts", operationId: "searchArtifacts" },
  { method: "POST", path: "/search/artifacts", operationId: "searchArtifactsByContent" },
  { method: "GET", path: "/system/info", operationId: "getSystemInfo" },
  { method: "GET", path: "/system/limits", operationId: "getResourceLimits" },
  { method: "GET", path: "/users/me", operationId: "getCurrentUserInfo" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined | readonly (string | number)[];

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

/** Filters accepted by {@link OrchidClient.searchArtifacts}. */
export interface SearchArtifactsParams extends PageParams {
  name?: string;
  labels?: readonly string[];
  properties?: readonly string[];
  description?: string;
  group?: string;
  globalId?: number;
  contentId?: number;
}

/** Filters accepted by {@link OrchidClient.searchArtifactsByContent}. */
export interface SearchArtifactsByContentParams {
  canonical?: boolean;
  artifactType?: ArtifactType;
  offset?: number;
  limit?: number;
  order?: SortOrder;
  orderby?: SortBy;
}

/** Internal request description shared by every SDK method. */
interface RequestConfig {
  method: string;
  path: string;
  pathParams?: Record<string, string | number>;
  query?: Record<string, QueryValue>;
  headers?: Record<string, string>;
  body?: unknown;
  options?: RequestOptions;
}

/** Error thrown for non-2xx responses (message is redacted of credentials). */
export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

const DEFAULT_BASE_URL = "https://registry.apicurio.io/apis/registry/v2";
const DEFAULT_MAX_RESPONSE_CHARS = 8 * 1024 * 1024;
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const MAX_RETRY_AFTER_MS = 2_000;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function fillPath(template: string, params: Record<string, string | number> | undefined): string {
  if (!params) {
    return template;
  }
  return template.replace(/\{([^}]+)\}/g, (match, key: string) => {
    const value = params[key];
    if (value === undefined) {
      return match;
    }
    const raw = String(value);
    assertSafePathParam(key, raw);
    return encodeURIComponent(raw);
  });
}

function parseText(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    const parsed: unknown = JSON.parse(text);
    stripPollutionInPlace(parsed);
    return parsed;
  } catch {
    return text;
  }
}

function serializeBody(body: unknown): string {
  if (typeof body === "string") {
    return assertBodySize(body);
  }
  assertNoPrototypePollution(body);
  return assertBodySize(JSON.stringify(body));
}

function toHeaders(values: ArtifactHeaders): Record<string, string> {
  const pairs: readonly (readonly [string, string | undefined])[] = [
    ["X-Registry-ArtifactType", values.artifactType],
    ["X-Registry-ArtifactId", values.artifactId],
    ["X-Registry-Version", values.version],
    ["X-Registry-Name", values.name],
    ["X-Registry-Name-Encoded", values.nameEncoded],
    ["X-Registry-Description", values.description],
    ["X-Registry-Description-Encoded", values.descriptionEncoded],
    ["X-Registry-Content-Hash", values.contentHash],
    ["X-Registry-Hash-Algorithm", values.hashAlgorithm],
  ];
  const headers: Record<string, string> = {};
  for (const [key, value] of pairs) {
    if (value !== undefined) {
      headers[key] = value;
    }
  }
  return headers;
}

/** True when `child` is `parent` or nested below it, segment by segment. */
function isWithinPath(parent: string, child: string): boolean {
  const base = parent.endsWith("/") ? parent.slice(0, -1) : parent;
  if (base === "") {
    return true;
  }
  const normalized = child.endsWith("/") ? child.slice(0, -1) : child;
  return normalized === base || normalized.startsWith(`${base}/`);
}

/**
 * Typed client for the Apicurio Registry API v2.
 *
 * @example
 * const client = new OrchidClient();
 * const info = await client.getSystemInfo();
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly maxResponseChars: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.maxResponseChars = options.maxResponseChars ?? DEFAULT_MAX_RESPONSE_CHARS;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /**
   * Build a same-origin URL for a known endpoint path.
   *
   * Rejects non-HTTP(S) schemes, origin overrides, `@`-userinfo tricks,
   * dot-segment escapes out of the configured base path and unsafe
   * path/query values.
   */
  buildUrl(
    path: string,
    pathParams?: Record<string, string | number>,
    query?: Record<string, QueryValue>
  ): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const baseUrl = new URL(base);
    if (baseUrl.protocol !== "https:" && baseUrl.protocol !== "http:") {
      throw new SecurityError(`Unsupported protocol: ${baseUrl.protocol}`);
    }
    if (baseUrl.username !== "" || baseUrl.password !== "") {
      throw new SecurityError("Credentials embedded in baseUrl are not allowed");
    }
    if (!path.startsWith("/")) {
      throw new SecurityError(`Endpoint path must be absolute: ${JSON.stringify(path.slice(0, 32))}`);
    }
    const resolved = fillPath(path, pathParams);
    let url: URL;
    try {
      url = new URL(`${base}${resolved}`);
    } catch {
      throw new SecurityError("Malformed request URL");
    }
    if (url.origin !== baseUrl.origin) {
      throw new SecurityError("URL origin mismatch (SSRF blocked)");
    }
    if (url.username !== "" || url.password !== "") {
      throw new SecurityError("URL userinfo is not allowed (SSRF blocked)");
    }
    if (!isWithinPath(baseUrl.pathname, url.pathname)) {
      throw new SecurityError("URL escaped the configured base path (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value === undefined || value === null || value === "") {
        continue;
      }
      assertSafeQueryKey(key);
      if (Array.isArray(value)) {
        for (const item of value) {
          url.searchParams.append(key, assertSafeQueryValue(key, String(item)));
        }
      } else {
        url.searchParams.set(key, assertSafeQueryValue(key, String(value)));
      }
    }
    return url;
  }

  // ---------------------------------------------------------------- admin

  /** `GET /admin/artifactTypes` */
  async listArtifactTypes(options: RequestOptions = {}): Promise<ArtifactTypeInfo[]> {
    return this.send({ method: "GET", path: "/admin/artifactTypes", options });
  }

  /** `GET /admin/config/properties` */
  async listConfigProperties(options: RequestOptions = {}): Promise<ConfigurationProperty[]> {
    return this.send({ method: "GET", path: "/admin/config/properties", options });
  }

  /** `DELETE /admin/config/properties/{propertyName}` */
  async resetConfigProperty(propertyName: string, options: RequestOptions = {}): Promise<void> {
    return this.send({
      method: "DELETE",
      path: "/admin/config/properties/{propertyName}",
      pathParams: { propertyName },
      options,
    });
  }

  /** `GET /admin/config/properties/{propertyName}` */
  async getConfigProperty(propertyName: string, options: RequestOptions = {}): Promise<ConfigurationProperty> {
    return this.send({
      method: "GET",
      path: "/admin/config/properties/{propertyName}",
      pathParams: { propertyName },
      options,
    });
  }

  /** `PUT /admin/config/properties/{propertyName}` */
  async updateConfigProperty(
    propertyName: string,
    body: UpdateConfigurationProperty,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.send({
      method: "PUT",
      path: "/admin/config/properties/{propertyName}",
      pathParams: { propertyName },
      body,
      options,
    });
  }

  /** `GET /admin/export` */
  async exportData(params: { forBrowser?: boolean } = {}, options: RequestOptions = {}): Promise<DownloadRef | string> {
    return this.send({
      method: "GET",
      path: "/admin/export",
      query: { forBrowser: params.forBrowser },
      options,
    });
  }

  /** `POST /admin/import` */
  async importData(
    body: unknown,
    params: { preserveGlobalId?: boolean; preserveContentId?: boolean } = {},
    options: RequestOptions = {}
  ): Promise<void> {
    return this.send({
      method: "POST",
      path: "/admin/import",
      headers: {
        "X-Registry-Preserve-GlobalId": params.preserveGlobalId === undefined ? "" : String(params.preserveGlobalId),
        "X-Registry-Preserve-ContentId": params.preserveContentId === undefined ? "" : String(params.preserveContentId),
      },
      body,
      options,
    });
  }

  /** `GET /admin/loggers` */
  async listLogConfigurations(options: RequestOptions = {}): Promise<NamedLogConfiguration[]> {
    return this.send({ method: "GET", path: "/admin/loggers", options });
  }

  /** `DELETE /admin/loggers/{logger}` */
  async removeLogConfiguration(logger: string, options: RequestOptions = {}): Promise<NamedLogConfiguration> {
    return this.send({ method: "DELETE", path: "/admin/loggers/{logger}", pathParams: { logger }, options });
  }

  /** `GET /admin/loggers/{logger}` */
  async getLogConfiguration(logger: string, options: RequestOptions = {}): Promise<NamedLogConfiguration> {
    return this.send({ method: "GET", path: "/admin/loggers/{logger}", pathParams: { logger }, options });
  }

  /** `PUT /admin/loggers/{logger}` */
  async setLogConfiguration(
    logger: string,
    body: LogConfiguration,
    options: RequestOptions = {}
  ): Promise<NamedLogConfiguration> {
    return this.send({ method: "PUT", path: "/admin/loggers/{logger}", pathParams: { logger }, body, options });
  }

  /** `GET /admin/roleMappings` */
  async listRoleMappings(options: RequestOptions = {}): Promise<RoleMapping[]> {
    return this.send({ method: "GET", path: "/admin/roleMappings", options });
  }

  /** `POST /admin/roleMappings` */
  async createRoleMapping(body: RoleMapping, options: RequestOptions = {}): Promise<void> {
    return this.send({ method: "POST", path: "/admin/roleMappings", body, options });
  }

  /** `DELETE /admin/roleMappings/{principalId}` */
  async deleteRoleMapping(principalId: string, options: RequestOptions = {}): Promise<void> {
    return this.send({
      method: "DELETE",
      path: "/admin/roleMappings/{principalId}",
      pathParams: { principalId },
      options,
    });
  }

  /** `GET /admin/roleMappings/{principalId}` */
  async getRoleMapping(principalId: string, options: RequestOptions = {}): Promise<RoleMapping> {
    return this.send({
      method: "GET",
      path: "/admin/roleMappings/{principalId}",
      pathParams: { principalId },
      options,
    });
  }

  /** `PUT /admin/roleMappings/{principalId}` */
  async updateRoleMapping(principalId: string, body: UpdateRole, options: RequestOptions = {}): Promise<void> {
    return this.send({
      method: "PUT",
      path: "/admin/roleMappings/{principalId}",
      pathParams: { principalId },
      body,
      options,
    });
  }

  /** `DELETE /admin/rules` */
  async deleteAllGlobalRules(options: RequestOptions = {}): Promise<void> {
    return this.send({ method: "DELETE", path: "/admin/rules", options });
  }

  /** `GET /admin/rules` */
  async listGlobalRules(options: RequestOptions = {}): Promise<RuleType[]> {
    return this.send({ method: "GET", path: "/admin/rules", options });
  }

  /** `POST /admin/rules` */
  async createGlobalRule(body: Rule, options: RequestOptions = {}): Promise<void> {
    return this.send({ method: "POST", path: "/admin/rules", body, options });
  }

  /** `DELETE /admin/rules/{rule}` */
  async deleteGlobalRule(rule: RuleType, options: RequestOptions = {}): Promise<void> {
    return this.send({ method: "DELETE", path: "/admin/rules/{rule}", pathParams: { rule }, options });
  }

  /** `GET /admin/rules/{rule}` */
  async getGlobalRuleConfig(rule: RuleType, options: RequestOptions = {}): Promise<Rule> {
    return this.send({ method: "GET", path: "/admin/rules/{rule}", pathParams: { rule }, options });
  }

  /** `PUT /admin/rules/{rule}` */
  async updateGlobalRuleConfig(rule: RuleType, body: Rule, options: RequestOptions = {}): Promise<Rule> {
    return this.send({ method: "PUT", path: "/admin/rules/{rule}", pathParams: { rule }, body, options });
  }

  // --------------------------------------------------------------- groups

  /** `GET /groups` */
  async listGroups(params: PageParams = {}, options: RequestOptions = {}): Promise<GroupSearchResults> {
    return this.send({
      method: "GET",
      path: "/groups",
      query: { limit: params.limit, offset: params.offset, order: params.order, orderby: params.orderby },
      options,
    });
  }

  /** `POST /groups` */
  async createGroup(body: CreateGroupMetaData, options: RequestOptions = {}): Promise<GroupMetaData> {
    return this.send({ method: "POST", path: "/groups", body, options });
  }

  /** `DELETE /groups/{groupId}` */
  async deleteGroupById(groupId: string, options: RequestOptions = {}): Promise<void> {
    return this.send({ method: "DELETE", path: "/groups/{groupId}", pathParams: { groupId }, options });
  }

  /** `GET /groups/{groupId}` */
  async getGroupById(groupId: string, options: RequestOptions = {}): Promise<GroupMetaData> {
    return this.send({ method: "GET", path: "/groups/{groupId}", pathParams: { groupId }, options });
  }

  /** `DELETE /groups/{groupId}/artifacts` */
  async deleteArtifactsInGroup(groupId: string, options: RequestOptions = {}): Promise<void> {
    return this.send({ method: "DELETE", path: "/groups/{groupId}/artifacts", pathParams: { groupId }, options });
  }

  /** `GET /groups/{groupId}/artifacts` */
  async listArtifactsInGroup(
    groupId: string,
    params: PageParams = {},
    options: RequestOptions = {}
  ): Promise<ArtifactSearchResults> {
    return this.send({
      method: "GET",
      path: "/groups/{groupId}/artifacts",
      pathParams: { groupId },
      query: { limit: params.limit, offset: params.offset, order: params.order, orderby: params.orderby },
      options,
    });
  }

  /** `POST /groups/{groupId}/artifacts` */
  async createArtifact(
    groupId: string,
    body: unknown,
    params: ArtifactHeaders & { ifExists?: IfExists; canonical?: boolean } = {},
    options: RequestOptions = {}
  ): Promise<ArtifactMetaData> {
    return this.send({
      method: "POST",
      path: "/groups/{groupId}/artifacts",
      pathParams: { groupId },
      query: { ifExists: params.ifExists, canonical: params.canonical },
      headers: toHeaders(params),
      body,
      options,
    });
  }

  // ------------------------------------------------------ single artifact

  /** `DELETE /groups/{groupId}/artifacts/{artifactId}` */
  async deleteArtifact(groupId: string, artifactId: string, options: RequestOptions = {}): Promise<void> {
    return this.send({
      method: "DELETE",
      path: "/groups/{groupId}/artifacts/{artifactId}",
      pathParams: { groupId, artifactId },
      options,
    });
  }

  /** `GET /groups/{groupId}/artifacts/{artifactId}` */
  async getLatestArtifact(
    groupId: string,
    artifactId: string,
    params: { dereference?: boolean } = {},
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.send({
      method: "GET",
      path: "/groups/{groupId}/artifacts/{artifactId}",
      pathParams: { groupId, artifactId },
      query: { dereference: params.dereference },
      options,
    });
  }

  /** `PUT /groups/{groupId}/artifacts/{artifactId}` */
  async updateArtifact(
    groupId: string,
    artifactId: string,
    body: unknown,
    params: ArtifactHeaders = {},
    options: RequestOptions = {}
  ): Promise<ArtifactMetaData> {
    return this.send({
      method: "PUT",
      path: "/groups/{groupId}/artifacts/{artifactId}",
      pathParams: { groupId, artifactId },
      headers: toHeaders(params),
      body,
      options,
    });
  }

  /** `GET /groups/{groupId}/artifacts/{artifactId}/meta` */
  async getArtifactMetaData(
    groupId: string,
    artifactId: string,
    options: RequestOptions = {}
  ): Promise<ArtifactMetaData> {
    return this.send({
      method: "GET",
      path: "/groups/{groupId}/artifacts/{artifactId}/meta",
      pathParams: { groupId, artifactId },
      options,
    });
  }

  /** `POST /groups/{groupId}/artifacts/{artifactId}/meta` */
  async getArtifactVersionMetaDataByContent(
    groupId: string,
    artifactId: string,
    body: unknown,
    params: { canonical?: boolean } = {},
    options: RequestOptions = {}
  ): Promise<VersionMetaData> {
    return this.send({
      method: "POST",
      path: "/groups/{groupId}/artifacts/{artifactId}/meta",
      pathParams: { groupId, artifactId },
      query: { canonical: params.canonical },
      body,
      options,
    });
  }

  /** `PUT /groups/{groupId}/artifacts/{artifactId}/meta` */
  async updateArtifactMetaData(
    groupId: string,
    artifactId: string,
    body: EditableMetaData,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.send({
      method: "PUT",
      path: "/groups/{groupId}/artifacts/{artifactId}/meta",
      pathParams: { groupId, artifactId },
      body,
      options,
    });
  }

  /** `GET /groups/{groupId}/artifacts/{artifactId}/owner` */
  async getArtifactOwner(groupId: string, artifactId: string, options: RequestOptions = {}): Promise<ArtifactOwner> {
    return this.send({
      method: "GET",
      path: "/groups/{groupId}/artifacts/{artifactId}/owner",
      pathParams: { groupId, artifactId },
      options,
    });
  }

  /** `PUT /groups/{groupId}/artifacts/{artifactId}/owner` */
  async updateArtifactOwner(
    groupId: string,
    artifactId: string,
    body: ArtifactOwner,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.send({
      method: "PUT",
      path: "/groups/{groupId}/artifacts/{artifactId}/owner",
      pathParams: { groupId, artifactId },
      body,
      options,
    });
  }

  /** `DELETE /groups/{groupId}/artifacts/{artifactId}/rules` */
  async deleteArtifactRules(groupId: string, artifactId: string, options: RequestOptions = {}): Promise<void> {
    return this.send({
      method: "DELETE",
      path: "/groups/{groupId}/artifacts/{artifactId}/rules",
      pathParams: { groupId, artifactId },
      options,
    });
  }

  /** `GET /groups/{groupId}/artifacts/{artifactId}/rules` */
  async listArtifactRules(groupId: string, artifactId: string, options: RequestOptions = {}): Promise<RuleType[]> {
    return this.send({
      method: "GET",
      path: "/groups/{groupId}/artifacts/{artifactId}/rules",
      pathParams: { groupId, artifactId },
      options,
    });
  }

  /** `POST /groups/{groupId}/artifacts/{artifactId}/rules` */
  async createArtifactRule(
    groupId: string,
    artifactId: string,
    body: Rule,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.send({
      method: "POST",
      path: "/groups/{groupId}/artifacts/{artifactId}/rules",
      pathParams: { groupId, artifactId },
      body,
      options,
    });
  }

  /** `DELETE /groups/{groupId}/artifacts/{artifactId}/rules/{rule}` */
  async deleteArtifactRule(
    groupId: string,
    artifactId: string,
    rule: RuleType,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.send({
      method: "DELETE",
      path: "/groups/{groupId}/artifacts/{artifactId}/rules/{rule}",
      pathParams: { groupId, artifactId, rule },
      options,
    });
  }

  /** `GET /groups/{groupId}/artifacts/{artifactId}/rules/{rule}` */
  async getArtifactRuleConfig(
    groupId: string,
    artifactId: string,
    rule: RuleType,
    options: RequestOptions = {}
  ): Promise<Rule> {
    return this.send({
      method: "GET",
      path: "/groups/{groupId}/artifacts/{artifactId}/rules/{rule}",
      pathParams: { groupId, artifactId, rule },
      options,
    });
  }

  /** `PUT /groups/{groupId}/artifacts/{artifactId}/rules/{rule}` */
  async updateArtifactRuleConfig(
    groupId: string,
    artifactId: string,
    rule: RuleType,
    body: Rule,
    options: RequestOptions = {}
  ): Promise<Rule> {
    return this.send({
      method: "PUT",
      path: "/groups/{groupId}/artifacts/{artifactId}/rules/{rule}",
      pathParams: { groupId, artifactId, rule },
      body,
      options,
    });
  }

  /** `PUT /groups/{groupId}/artifacts/{artifactId}/state` */
  async updateArtifactState(
    groupId: string,
    artifactId: string,
    body: UpdateState,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.send({
      method: "PUT",
      path: "/groups/{groupId}/artifacts/{artifactId}/state",
      pathParams: { groupId, artifactId },
      body,
      options,
    });
  }

  /** `PUT /groups/{groupId}/artifacts/{artifactId}/test` */
  async testUpdateArtifact(
    groupId: string,
    artifactId: string,
    body: unknown,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.send({
      method: "PUT",
      path: "/groups/{groupId}/artifacts/{artifactId}/test",
      pathParams: { groupId, artifactId },
      body,
      options,
    });
  }

  // ------------------------------------------------------------- versions

  /** `GET /groups/{groupId}/artifacts/{artifactId}/versions` */
  async listArtifactVersions(
    groupId: string,
    artifactId: string,
    params: { offset?: number; limit?: number } = {},
    options: RequestOptions = {}
  ): Promise<VersionSearchResults> {
    return this.send({
      method: "GET",
      path: "/groups/{groupId}/artifacts/{artifactId}/versions",
      pathParams: { groupId, artifactId },
      query: { offset: params.offset, limit: params.limit },
      options,
    });
  }

  /** `POST /groups/{groupId}/artifacts/{artifactId}/versions` */
  async createArtifactVersion(
    groupId: string,
    artifactId: string,
    body: unknown,
    params: ArtifactHeaders = {},
    options: RequestOptions = {}
  ): Promise<VersionMetaData> {
    return this.send({
      method: "POST",
      path: "/groups/{groupId}/artifacts/{artifactId}/versions",
      pathParams: { groupId, artifactId },
      headers: toHeaders(params),
      body,
      options,
    });
  }

  /** `DELETE /groups/{groupId}/artifacts/{artifactId}/versions/{version}` */
  async deleteArtifactVersion(
    groupId: string,
    artifactId: string,
    version: string,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.send({
      method: "DELETE",
      path: "/groups/{groupId}/artifacts/{artifactId}/versions/{version}",
      pathParams: { groupId, artifactId, version },
      options,
    });
  }

  /** `GET /groups/{groupId}/artifacts/{artifactId}/versions/{version}` */
  async getArtifactVersion(
    groupId: string,
    artifactId: string,
    version: string,
    params: { dereference?: boolean } = {},
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.send({
      method: "GET",
      path: "/groups/{groupId}/artifacts/{artifactId}/versions/{version}",
      pathParams: { groupId, artifactId, version },
      query: { dereference: params.dereference },
      options,
    });
  }

  /** `DELETE /groups/{groupId}/artifacts/{artifactId}/versions/{version}/meta` */
  async deleteArtifactVersionMetaData(
    groupId: string,
    artifactId: string,
    version: string,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.send({
      method: "DELETE",
      path: "/groups/{groupId}/artifacts/{artifactId}/versions/{version}/meta",
      pathParams: { groupId, artifactId, version },
      options,
    });
  }

  /** `GET /groups/{groupId}/artifacts/{artifactId}/versions/{version}/meta` */
  async getArtifactVersionMetaData(
    groupId: string,
    artifactId: string,
    version: string,
    options: RequestOptions = {}
  ): Promise<VersionMetaData> {
    return this.send({
      method: "GET",
      path: "/groups/{groupId}/artifacts/{artifactId}/versions/{version}/meta",
      pathParams: { groupId, artifactId, version },
      options,
    });
  }

  /** `PUT /groups/{groupId}/artifacts/{artifactId}/versions/{version}/meta` */
  async updateArtifactVersionMetaData(
    groupId: string,
    artifactId: string,
    version: string,
    body: EditableMetaData,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.send({
      method: "PUT",
      path: "/groups/{groupId}/artifacts/{artifactId}/versions/{version}/meta",
      pathParams: { groupId, artifactId, version },
      body,
      options,
    });
  }

  /** `GET /groups/{groupId}/artifacts/{artifactId}/versions/{version}/references` */
  async getArtifactVersionReferences(
    groupId: string,
    artifactId: string,
    version: string,
    options: RequestOptions = {}
  ): Promise<ArtifactReference[]> {
    return this.send({
      method: "GET",
      path: "/groups/{groupId}/artifacts/{artifactId}/versions/{version}/references",
      pathParams: { groupId, artifactId, version },
      options,
    });
  }

  /** `PUT /groups/{groupId}/artifacts/{artifactId}/versions/{version}/state` */
  async updateArtifactVersionState(
    groupId: string,
    artifactId: string,
    version: string,
    body: UpdateState,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.send({
      method: "PUT",
      path: "/groups/{groupId}/artifacts/{artifactId}/versions/{version}/state",
      pathParams: { groupId, artifactId, version },
      body,
      options,
    });
  }

  // ------------------------------------------------------- content by id

  /** `GET /ids/contentHashes/{contentHash}/` */
  async getContentByHash(contentHash: string, options: RequestOptions = {}): Promise<unknown> {
    return this.send({
      method: "GET",
      path: "/ids/contentHashes/{contentHash}/",
      pathParams: { contentHash },
      options,
    });
  }

  /** `GET /ids/contentHashes/{contentHash}/references` */
  async referencesByContentHash(contentHash: string, options: RequestOptions = {}): Promise<ArtifactReference[]> {
    return this.send({
      method: "GET",
      path: "/ids/contentHashes/{contentHash}/references",
      pathParams: { contentHash },
      options,
    });
  }

  /** `GET /ids/contentIds/{contentId}/` */
  async getContentById(contentId: number, options: RequestOptions = {}): Promise<unknown> {
    return this.send({ method: "GET", path: "/ids/contentIds/{contentId}/", pathParams: { contentId }, options });
  }

  /** `GET /ids/contentIds/{contentId}/references` */
  async referencesByContentId(contentId: number, options: RequestOptions = {}): Promise<ArtifactReference[]> {
    return this.send({
      method: "GET",
      path: "/ids/contentIds/{contentId}/references",
      pathParams: { contentId },
      options,
    });
  }

  /** `GET /ids/globalIds/{globalId}` */
  async getContentByGlobalId(
    globalId: number,
    params: { dereference?: boolean } = {},
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.send({
      method: "GET",
      path: "/ids/globalIds/{globalId}",
      pathParams: { globalId },
      query: { dereference: params.dereference },
      options,
    });
  }

  /** `GET /ids/globalIds/{globalId}/references` */
  async referencesByGlobalId(globalId: number, options: RequestOptions = {}): Promise<ArtifactReference[]> {
    return this.send({
      method: "GET",
      path: "/ids/globalIds/{globalId}/references",
      pathParams: { globalId },
      options,
    });
  }

  // --------------------------------------------------------------- search

  /** `GET /search/artifacts` */
  async searchArtifacts(
    params: SearchArtifactsParams = {},
    options: RequestOptions = {}
  ): Promise<ArtifactSearchResults> {
    return this.send({
      method: "GET",
      path: "/search/artifacts",
      query: {
        name: params.name,
        offset: params.offset,
        limit: params.limit,
        order: params.order,
        orderby: params.orderby,
        labels: params.labels,
        properties: params.properties,
        description: params.description,
        group: params.group,
        globalId: params.globalId,
        contentId: params.contentId,
      },
      options,
    });
  }

  /** `POST /search/artifacts` */
  async searchArtifactsByContent(
    body: unknown,
    params: SearchArtifactsByContentParams = {},
    options: RequestOptions = {}
  ): Promise<ArtifactSearchResults> {
    return this.send({
      method: "POST",
      path: "/search/artifacts",
      query: {
        canonical: params.canonical,
        artifactType: params.artifactType,
        offset: params.offset,
        limit: params.limit,
        order: params.order,
        orderby: params.orderby,
      },
      body,
      options,
    });
  }

  // --------------------------------------------------------------- system

  /** `GET /system/info` */
  async getSystemInfo(options: RequestOptions = {}): Promise<SystemInfo> {
    return this.send({ method: "GET", path: "/system/info", options });
  }

  /** `GET /system/limits` */
  async getResourceLimits(options: RequestOptions = {}): Promise<Limits> {
    return this.send({ method: "GET", path: "/system/limits", options });
  }

  /** `GET /users/me` */
  async getCurrentUserInfo(options: RequestOptions = {}): Promise<UserInfo> {
    return this.send({ method: "GET", path: "/users/me", options });
  }

  /**
   * Execute one request with timeout, abort forwarding and bounded retries.
   *
   * Security violations are never retried and never echoed back with
   * credential material: error messages are redacted before leaving the SDK.
   */
  private async send<T>(cfg: RequestConfig): Promise<T> {
    const url = this.buildUrl(cfg.path, cfg.pathParams, cfg.query);
    const secrets = sensitiveHeaderValues(this.headers);
    const redact = (text: string): string => redactSecrets(text, secrets);

    try {
      for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), this.timeoutMs);
        const forwardAbort = (): void => controller.abort();
        cfg.options?.signal?.addEventListener("abort", forwardAbort, { once: true });
        try {
          const headers = new Headers();
          for (const [key, value] of Object.entries(this.headers)) {
            headers.set(assertSafeHeaderName(key), assertSafeHeaderValue(value));
          }
          for (const [key, value] of Object.entries(cfg.headers ?? {})) {
            if (value !== "") {
              headers.set(assertSafeHeaderName(key), assertSafeHeaderValue(value));
            }
          }
          headers.set("Accept", "application/json");

          let payload: string | undefined;
          if (cfg.body !== undefined) {
            payload = serializeBody(cfg.body);
            headers.set("Content-Type", "application/json");
          }

          const response = await this.fetchFn(url, {
            method: cfg.method,
            headers,
            body: payload,
            signal: controller.signal,
          });
          const rawText = await response.text();
          if (rawText.length > this.maxResponseChars) {
            throw new SecurityError(
              `Response body is ${rawText.length} characters, exceeds limit of ${this.maxResponseChars}`
            );
          }
          const parsed = parseText(rawText);

          if (response.ok) {
            return parsed as T;
          }
          if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
            await sleep(this.retryDelay(response, attempt));
            continue;
          }
          throw new ApiError(
            redact(`HTTP ${response.status} for ${cfg.method} ${cfg.path}`),
            response.status,
            parsed
          );
        } catch (error) {
          if (error instanceof ApiError || error instanceof SecurityError) {
            throw error;
          }
          if (attempt < this.maxRetries) {
            await sleep(this.baseDelayMs * (attempt + 1));
            continue;
          }
          if (error instanceof Error) {
            throw new Error(redact(error.message));
          }
          throw new Error(redact(`Request failed: ${cfg.method} ${cfg.path}`));
        } finally {
          clearTimeout(timer);
          cfg.options?.signal?.removeEventListener("abort", forwardAbort);
        }
      }
    } catch (error) {
      if (error instanceof Error && !(error instanceof SecurityError)) {
        error.message = redact(error.message);
      }
      throw error;
    }

    throw new Error(redact(`Request failed: ${cfg.method} ${cfg.path}`));
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, MAX_RETRY_AFTER_MS);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
