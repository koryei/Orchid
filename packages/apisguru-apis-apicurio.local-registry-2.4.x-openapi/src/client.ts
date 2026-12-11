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

// Shared path prefixes: every route is composed from these so each literal
// appears exactly once in the bundle.
const ADMIN = "/admin";
const CFG = `${ADMIN}/config/properties/{propertyName}`;
const LOG = `${ADMIN}/loggers/{logger}`;
const ROLE = `${ADMIN}/roleMappings/{principalId}`;
const RULE = `${ADMIN}/rules/{rule}`;
const GROUP = "/groups/{groupId}";
const ART = `${GROUP}/artifacts/{artifactId}`;
const RULES = `${ART}/rules`;
const ART_RULE = `${RULES}/{rule}`;
const VERSIONS = `${ART}/versions`;
const VERSION = `${VERSIONS}/{version}`;
const VERSION_META = `${VERSION}/meta`;
const HASH = "/ids/contentHashes/{contentHash}";
const CID = "/ids/contentIds/{contentId}";
const GID = "/ids/globalIds/{globalId}";
const SEARCH = "/search/artifacts";

const ROUTES: readonly (readonly [string, string, string])[] = [
  ["GET", `${ADMIN}/artifactTypes`, "listArtifactTypes"],
  ["GET", `${ADMIN}/config/properties`, "listConfigProperties"],
  ["DELETE", CFG, "resetConfigProperty"],
  ["GET", CFG, "getConfigProperty"],
  ["PUT", CFG, "updateConfigProperty"],
  ["GET", `${ADMIN}/export`, "exportData"],
  ["POST", `${ADMIN}/import`, "importData"],
  ["GET", `${ADMIN}/loggers`, "listLogConfigurations"],
  ["DELETE", LOG, "removeLogConfiguration"],
  ["GET", LOG, "getLogConfiguration"],
  ["PUT", LOG, "setLogConfiguration"],
  ["GET", `${ADMIN}/roleMappings`, "listRoleMappings"],
  ["POST", `${ADMIN}/roleMappings`, "createRoleMapping"],
  ["DELETE", ROLE, "deleteRoleMapping"],
  ["GET", ROLE, "getRoleMapping"],
  ["PUT", ROLE, "updateRoleMapping"],
  ["DELETE", `${ADMIN}/rules`, "deleteAllGlobalRules"],
  ["GET", `${ADMIN}/rules`, "listGlobalRules"],
  ["POST", `${ADMIN}/rules`, "createGlobalRule"],
  ["DELETE", RULE, "deleteGlobalRule"],
  ["GET", RULE, "getGlobalRuleConfig"],
  ["PUT", RULE, "updateGlobalRuleConfig"],
  ["GET", "/groups", "listGroups"],
  ["POST", "/groups", "createGroup"],
  ["DELETE", GROUP, "deleteGroupById"],
  ["GET", GROUP, "getGroupById"],
  ["DELETE", `${GROUP}/artifacts`, "deleteArtifactsInGroup"],
  ["GET", `${GROUP}/artifacts`, "listArtifactsInGroup"],
  ["POST", `${GROUP}/artifacts`, "createArtifact"],
  ["DELETE", ART, "deleteArtifact"],
  ["GET", ART, "getLatestArtifact"],
  ["PUT", ART, "updateArtifact"],
  ["GET", `${ART}/meta`, "getArtifactMetaData"],
  ["POST", `${ART}/meta`, "getArtifactVersionMetaDataByContent"],
  ["PUT", `${ART}/meta`, "updateArtifactMetaData"],
  ["GET", `${ART}/owner`, "getArtifactOwner"],
  ["PUT", `${ART}/owner`, "updateArtifactOwner"],
  ["DELETE", RULES, "deleteArtifactRules"],
  ["GET", RULES, "listArtifactRules"],
  ["POST", RULES, "createArtifactRule"],
  ["DELETE", ART_RULE, "deleteArtifactRule"],
  ["GET", ART_RULE, "getArtifactRuleConfig"],
  ["PUT", ART_RULE, "updateArtifactRuleConfig"],
  ["PUT", `${ART}/state`, "updateArtifactState"],
  ["PUT", `${ART}/test`, "testUpdateArtifact"],
  ["GET", VERSIONS, "listArtifactVersions"],
  ["POST", VERSIONS, "createArtifactVersion"],
  ["DELETE", VERSION, "deleteArtifactVersion"],
  ["GET", VERSION, "getArtifactVersion"],
  ["DELETE", VERSION_META, "deleteArtifactVersionMetaData"],
  ["GET", VERSION_META, "getArtifactVersionMetaData"],
  ["PUT", VERSION_META, "updateArtifactVersionMetaData"],
  ["GET", `${VERSION}/references`, "getArtifactVersionReferences"],
  ["PUT", `${VERSION}/state`, "updateArtifactVersionState"],
  ["GET", `${HASH}/`, "getContentByHash"],
  ["GET", `${HASH}/references`, "referencesByContentHash"],
  ["GET", `${CID}/`, "getContentById"],
  ["GET", `${CID}/references`, "referencesByContentId"],
  ["GET", GID, "getContentByGlobalId"],
  ["GET", `${GID}/references`, "referencesByGlobalId"],
  ["GET", SEARCH, "searchArtifacts"],
  ["POST", SEARCH, "searchArtifactsByContent"],
  ["GET", "/system/info", "getSystemInfo"],
  ["GET", "/system/limits", "getResourceLimits"],
  ["GET", "/users/me", "getCurrentUserInfo"],
];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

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

const BASE_URL = "https://registry.apicurio.io/apis/registry/v2";
const MAX_RESPONSE = 8388608;
const MAX_RETRY_AFTER_MS = 2000;
const SSRF = " (SSRF blocked)";
const X_REGISTRY = "X-Registry-";
const JSON_TYPE = "application/json";

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function fillPath(template: string, values: PathParams | undefined): string {
  if (!values) {
    return template;
  }
  let index = 0;
  return template.replace(/\{([^}]+)\}/g, (match, key: string) => {
    const value = values[index];
    index += 1;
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

/** Header names of the artifact metadata headers, keyed by SDK option. */
const HEADER_NAMES: Record<string, string> = {
  artifactType: "ArtifactType",
  artifactId: "ArtifactId",
  version: "Version",
  name: "Name",
  nameEncoded: "Name-Encoded",
  description: "Description",
  descriptionEncoded: "Description-Encoded",
  contentHash: "Content-Hash",
  hashAlgorithm: "Hash-Algorithm",
};

function toHeaders(values: ArtifactHeaders): HeaderParams {
  const headers: HeaderParams = {};
  for (const [key, value] of Object.entries(values)) {
    const header = HEADER_NAMES[key];
    if (value !== undefined && header !== undefined) {
      headers[X_REGISTRY + header] = String(value);
    }
  }
  return headers;
}

/** True when `child` is `parent` or nested below it, segment by segment. */
function isWithinPath(parent: string, child: string): boolean {
  const base = parent.replace(/\/$/, "");
  return base === "" || child === base || child.startsWith(`${base}/`);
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
  private readonly headers: HeaderParams;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly maxResponseChars: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? BASE_URL;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.maxResponseChars = options.maxResponseChars ?? MAX_RESPONSE;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /**
   * Build a same-origin URL for a known endpoint path.
   *
   * Rejects non-HTTP(S) schemes, origin overrides, `@`-userinfo tricks,
   * dot-segment escapes out of the configured base path and unsafe
   * path/query values.
   */
  buildUrl(path: string, pathParams?: PathParams, query?: QueryInput): URL {
    const base = this.baseUrl.replace(/\/$/, "");
    const root = new URL(base);
    if (root.protocol !== "https:" && root.protocol !== "http:") {
      throw new SecurityError(`Unsupported protocol: ${root.protocol}`);
    }
    if (root.username || root.password) {
      throw new SecurityError("Credentials embedded in baseUrl are not allowed");
    }
    if (!path.startsWith("/")) {
      throw new SecurityError(`Endpoint path must be absolute: ${JSON.stringify(path.slice(0, 32))}`);
    }
    let url: URL;
    try {
      url = new URL(base + fillPath(path, pathParams));
    } catch {
      throw new SecurityError("Malformed request URL");
    }
    if (url.origin !== root.origin) {
      throw new SecurityError(`URL origin mismatch${SSRF}`);
    }
    if (url.username || url.password) {
      throw new SecurityError(`URL userinfo is not allowed${SSRF}`);
    }
    if (!isWithinPath(root.pathname, url.pathname)) {
      throw new SecurityError(`URL escaped the configured base path${SSRF}`);
    }
    for (const [key, value] of Object.entries(query ?? {}) as [string, QueryValue][]) {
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

  /**
   * Dispatch one request by method and path.
   *
   * This is the single generic entry point every generated operation method
   * (and every MCP tool handler) funnels through, which keeps the client
   * table-driven and small.
   */
  dispatch<T>(request: Dispatch): Promise<T> {
    return this.call<T>(
      request.method,
      request.path,
      request.signal === undefined ? undefined : { signal: request.signal },
      request.pathParams,
      request.query,
      request.headers,
      request.body
    );
  }

  // ---------------------------------------------------------------- admin

  /** `GET /admin/artifactTypes` */
  listArtifactTypes(o?: RequestOptions): Promise<ArtifactTypeInfo[]> {
    return this.call("GET", `${ADMIN}/artifactTypes`, o);
  }

  /** `GET /admin/config/properties` */
  listConfigProperties(o?: RequestOptions): Promise<ConfigurationProperty[]> {
    return this.call("GET", `${ADMIN}/config/properties`, o);
  }

  /** `DELETE /admin/config/properties/{propertyName}` */
  resetConfigProperty(propertyName: string, o?: RequestOptions): Promise<void> {
    return this.call("DELETE", CFG, o, [propertyName]);
  }

  /** `GET /admin/config/properties/{propertyName}` */
  getConfigProperty(propertyName: string, o?: RequestOptions): Promise<ConfigurationProperty> {
    return this.call("GET", CFG, o, [propertyName]);
  }

  /** `PUT /admin/config/properties/{propertyName}` */
  updateConfigProperty(
    propertyName: string,
    body: UpdateConfigurationProperty,
    o?: RequestOptions
  ): Promise<void> {
    return this.call("PUT", CFG, o, [propertyName], undefined, undefined, body);
  }

  /** `GET /admin/export` */
  exportData(params: { forBrowser?: boolean } = {}, o?: RequestOptions): Promise<DownloadRef | string> {
    return this.call("GET", `${ADMIN}/export`, o, undefined, params);
  }

  /** `POST /admin/import` */
  importData(
    body: unknown,
    params: { preserveGlobalId?: boolean; preserveContentId?: boolean } = {},
    o?: RequestOptions
  ): Promise<void> {
    const h: HeaderParams = {};
    if (params.preserveGlobalId !== undefined) {
      h[`${X_REGISTRY}Preserve-GlobalId`] = String(params.preserveGlobalId);
    }
    if (params.preserveContentId !== undefined) {
      h[`${X_REGISTRY}Preserve-ContentId`] = String(params.preserveContentId);
    }
    return this.call("POST", `${ADMIN}/import`, o, undefined, undefined, h, body);
  }

  /** `GET /admin/loggers` */
  listLogConfigurations(o?: RequestOptions): Promise<NamedLogConfiguration[]> {
    return this.call("GET", `${ADMIN}/loggers`, o);
  }

  /** `DELETE /admin/loggers/{logger}` */
  removeLogConfiguration(logger: string, o?: RequestOptions): Promise<NamedLogConfiguration> {
    return this.call("DELETE", LOG, o, [logger]);
  }

  /** `GET /admin/loggers/{logger}` */
  getLogConfiguration(logger: string, o?: RequestOptions): Promise<NamedLogConfiguration> {
    return this.call("GET", LOG, o, [logger]);
  }

  /** `PUT /admin/loggers/{logger}` */
  setLogConfiguration(logger: string, body: LogConfiguration, o?: RequestOptions): Promise<NamedLogConfiguration> {
    return this.call("PUT", LOG, o, [logger], undefined, undefined, body);
  }

  /** `GET /admin/roleMappings` */
  listRoleMappings(o?: RequestOptions): Promise<RoleMapping[]> {
    return this.call("GET", `${ADMIN}/roleMappings`, o);
  }

  /** `POST /admin/roleMappings` */
  createRoleMapping(body: RoleMapping, o?: RequestOptions): Promise<void> {
    return this.call("POST", `${ADMIN}/roleMappings`, o, undefined, undefined, undefined, body);
  }

  /** `DELETE /admin/roleMappings/{principalId}` */
  deleteRoleMapping(principalId: string, o?: RequestOptions): Promise<void> {
    return this.call("DELETE", ROLE, o, [principalId]);
  }

  /** `GET /admin/roleMappings/{principalId}` */
  getRoleMapping(principalId: string, o?: RequestOptions): Promise<RoleMapping> {
    return this.call("GET", ROLE, o, [principalId]);
  }

  /** `PUT /admin/roleMappings/{principalId}` */
  updateRoleMapping(principalId: string, body: UpdateRole, o?: RequestOptions): Promise<void> {
    return this.call("PUT", ROLE, o, [principalId], undefined, undefined, body);
  }

  /** `DELETE /admin/rules` */
  deleteAllGlobalRules(o?: RequestOptions): Promise<void> {
    return this.call("DELETE", `${ADMIN}/rules`, o);
  }

  /** `GET /admin/rules` */
  listGlobalRules(o?: RequestOptions): Promise<RuleType[]> {
    return this.call("GET", `${ADMIN}/rules`, o);
  }

  /** `POST /admin/rules` */
  createGlobalRule(body: Rule, o?: RequestOptions): Promise<void> {
    return this.call("POST", `${ADMIN}/rules`, o, undefined, undefined, undefined, body);
  }

  /** `DELETE /admin/rules/{rule}` */
  deleteGlobalRule(rule: RuleType, o?: RequestOptions): Promise<void> {
    return this.call("DELETE", RULE, o, [rule]);
  }

  /** `GET /admin/rules/{rule}` */
  getGlobalRuleConfig(rule: RuleType, o?: RequestOptions): Promise<Rule> {
    return this.call("GET", RULE, o, [rule]);
  }

  /** `PUT /admin/rules/{rule}` */
  updateGlobalRuleConfig(rule: RuleType, body: Rule, o?: RequestOptions): Promise<Rule> {
    return this.call("PUT", RULE, o, [rule], undefined, undefined, body);
  }

  // --------------------------------------------------------------- groups

  /** `GET /groups` */
  listGroups(params: PageParams = {}, o?: RequestOptions): Promise<GroupSearchResults> {
    return this.call("GET", "/groups", o, undefined, params);
  }

  /** `POST /groups` */
  createGroup(body: CreateGroupMetaData, o?: RequestOptions): Promise<GroupMetaData> {
    return this.call("POST", "/groups", o, undefined, undefined, undefined, body);
  }

  /** `DELETE /groups/{groupId}` */
  deleteGroupById(groupId: string, o?: RequestOptions): Promise<void> {
    return this.call("DELETE", GROUP, o, [groupId]);
  }

  /** `GET /groups/{groupId}` */
  getGroupById(groupId: string, o?: RequestOptions): Promise<GroupMetaData> {
    return this.call("GET", GROUP, o, [groupId]);
  }

  /** `DELETE /groups/{groupId}/artifacts` */
  deleteArtifactsInGroup(groupId: string, o?: RequestOptions): Promise<void> {
    return this.call("DELETE", `${GROUP}/artifacts`, o, [groupId]);
  }

  /** `GET /groups/{groupId}/artifacts` */
  listArtifactsInGroup(
    groupId: string,
    params: PageParams = {},
    o?: RequestOptions
  ): Promise<ArtifactSearchResults> {
    return this.call("GET", `${GROUP}/artifacts`, o, [groupId], params);
  }

  /** `POST /groups/{groupId}/artifacts` */
  createArtifact(
    groupId: string,
    body: unknown,
    params: ArtifactHeaders & { ifExists?: IfExists; canonical?: boolean } = {},
    o?: RequestOptions
  ): Promise<ArtifactMetaData> {
    return this.call(
      "POST",
      `${GROUP}/artifacts`,
      o,
      [groupId],
      { ifExists: params.ifExists, canonical: params.canonical },
      toHeaders(params),
      body
    );
  }

  // ------------------------------------------------------ single artifact

  /** `DELETE /groups/{groupId}/artifacts/{artifactId}` */
  deleteArtifact(groupId: string, artifactId: string, o?: RequestOptions): Promise<void> {
    return this.call("DELETE", ART, o, [groupId, artifactId]);
  }

  /** `GET /groups/{groupId}/artifacts/{artifactId}` */
  getLatestArtifact(
    groupId: string,
    artifactId: string,
    params: { dereference?: boolean } = {},
    o?: RequestOptions
  ): Promise<unknown> {
    return this.call("GET", ART, o, [groupId, artifactId], { dereference: params.dereference });
  }

  /** `PUT /groups/{groupId}/artifacts/{artifactId}` */
  updateArtifact(
    groupId: string,
    artifactId: string,
    body: unknown,
    params: ArtifactHeaders = {},
    o?: RequestOptions
  ): Promise<ArtifactMetaData> {
    return this.call("PUT", ART, o, [groupId, artifactId], undefined, toHeaders(params), body);
  }

  /** `GET /groups/{groupId}/artifacts/{artifactId}/meta` */
  getArtifactMetaData(groupId: string, artifactId: string, o?: RequestOptions): Promise<ArtifactMetaData> {
    return this.call("GET", `${ART}/meta`, o, [groupId, artifactId]);
  }

  /** `POST /groups/{groupId}/artifacts/{artifactId}/meta` */
  getArtifactVersionMetaDataByContent(
    groupId: string,
    artifactId: string,
    body: unknown,
    params: { canonical?: boolean } = {},
    o?: RequestOptions
  ): Promise<VersionMetaData> {
    return this.call("POST", `${ART}/meta`, o, [groupId, artifactId], { canonical: params.canonical }, undefined, body);
  }

  /** `PUT /groups/{groupId}/artifacts/{artifactId}/meta` */
  updateArtifactMetaData(
    groupId: string,
    artifactId: string,
    body: EditableMetaData,
    o?: RequestOptions
  ): Promise<void> {
    return this.call("PUT", `${ART}/meta`, o, [groupId, artifactId], undefined, undefined, body);
  }

  /** `GET /groups/{groupId}/artifacts/{artifactId}/owner` */
  getArtifactOwner(groupId: string, artifactId: string, o?: RequestOptions): Promise<ArtifactOwner> {
    return this.call("GET", `${ART}/owner`, o, [groupId, artifactId]);
  }

  /** `PUT /groups/{groupId}/artifacts/{artifactId}/owner` */
  updateArtifactOwner(
    groupId: string,
    artifactId: string,
    body: ArtifactOwner,
    o?: RequestOptions
  ): Promise<void> {
    return this.call("PUT", `${ART}/owner`, o, [groupId, artifactId], undefined, undefined, body);
  }

  /** `DELETE /groups/{groupId}/artifacts/{artifactId}/rules` */
  deleteArtifactRules(groupId: string, artifactId: string, o?: RequestOptions): Promise<void> {
    return this.call("DELETE", RULES, o, [groupId, artifactId]);
  }

  /** `GET /groups/{groupId}/artifacts/{artifactId}/rules` */
  listArtifactRules(groupId: string, artifactId: string, o?: RequestOptions): Promise<RuleType[]> {
    return this.call("GET", RULES, o, [groupId, artifactId]);
  }

  /** `POST /groups/{groupId}/artifacts/{artifactId}/rules` */
  createArtifactRule(groupId: string, artifactId: string, body: Rule, o?: RequestOptions): Promise<void> {
    return this.call("POST", RULES, o, [groupId, artifactId], undefined, undefined, body);
  }

  /** `DELETE /groups/{groupId}/artifacts/{artifactId}/rules/{rule}` */
  deleteArtifactRule(groupId: string, artifactId: string, rule: RuleType, o?: RequestOptions): Promise<void> {
    return this.call("DELETE", ART_RULE, o, [groupId, artifactId, rule]);
  }

  /** `GET /groups/{groupId}/artifacts/{artifactId}/rules/{rule}` */
  getArtifactRuleConfig(
    groupId: string,
    artifactId: string,
    rule: RuleType,
    o?: RequestOptions
  ): Promise<Rule> {
    return this.call("GET", ART_RULE, o, [groupId, artifactId, rule]);
  }

  /** `PUT /groups/{groupId}/artifacts/{artifactId}/rules/{rule}` */
  updateArtifactRuleConfig(
    groupId: string,
    artifactId: string,
    rule: RuleType,
    body: Rule,
    o?: RequestOptions
  ): Promise<Rule> {
    return this.call("PUT", ART_RULE, o, [groupId, artifactId, rule], undefined, undefined, body);
  }

  /** `PUT /groups/{groupId}/artifacts/{artifactId}/state` */
  updateArtifactState(groupId: string, artifactId: string, body: UpdateState, o?: RequestOptions): Promise<void> {
    return this.call("PUT", `${ART}/state`, o, [groupId, artifactId], undefined, undefined, body);
  }

  /** `PUT /groups/{groupId}/artifacts/{artifactId}/test` */
  testUpdateArtifact(groupId: string, artifactId: string, body: unknown, o?: RequestOptions): Promise<void> {
    return this.call("PUT", `${ART}/test`, o, [groupId, artifactId], undefined, undefined, body);
  }

  // ------------------------------------------------------------- versions

  /** `GET /groups/{groupId}/artifacts/{artifactId}/versions` */
  listArtifactVersions(
    groupId: string,
    artifactId: string,
    params: { offset?: number; limit?: number } = {},
    o?: RequestOptions
  ): Promise<VersionSearchResults> {
    return this.call("GET", VERSIONS, o, [groupId, artifactId], params);
  }

  /** `POST /groups/{groupId}/artifacts/{artifactId}/versions` */
  createArtifactVersion(
    groupId: string,
    artifactId: string,
    body: unknown,
    params: ArtifactHeaders = {},
    o?: RequestOptions
  ): Promise<VersionMetaData> {
    return this.call("POST", VERSIONS, o, [groupId, artifactId], undefined, toHeaders(params), body);
  }

  /** `DELETE /groups/{groupId}/artifacts/{artifactId}/versions/{version}` */
  deleteArtifactVersion(
    groupId: string,
    artifactId: string,
    version: string,
    o?: RequestOptions
  ): Promise<void> {
    return this.call("DELETE", VERSION, o, [groupId, artifactId, version]);
  }

  /** `GET /groups/{groupId}/artifacts/{artifactId}/versions/{version}` */
  getArtifactVersion(
    groupId: string,
    artifactId: string,
    version: string,
    params: { dereference?: boolean } = {},
    o?: RequestOptions
  ): Promise<unknown> {
    return this.call("GET", VERSION, o, [groupId, artifactId, version], {
      dereference: params.dereference,
    });
  }

  /** `DELETE /groups/{groupId}/artifacts/{artifactId}/versions/{version}/meta` */
  deleteArtifactVersionMetaData(
    groupId: string,
    artifactId: string,
    version: string,
    o?: RequestOptions
  ): Promise<void> {
    return this.call("DELETE", VERSION_META, o, [groupId, artifactId, version]);
  }

  /** `GET /groups/{groupId}/artifacts/{artifactId}/versions/{version}/meta` */
  getArtifactVersionMetaData(
    groupId: string,
    artifactId: string,
    version: string,
    o?: RequestOptions
  ): Promise<VersionMetaData> {
    return this.call("GET", VERSION_META, o, [groupId, artifactId, version]);
  }

  /** `PUT /groups/{groupId}/artifacts/{artifactId}/versions/{version}/meta` */
  updateArtifactVersionMetaData(
    groupId: string,
    artifactId: string,
    version: string,
    body: EditableMetaData,
    o?: RequestOptions
  ): Promise<void> {
    return this.call("PUT", VERSION_META, o, [groupId, artifactId, version], undefined, undefined, body);
  }

  /** `GET /groups/{groupId}/artifacts/{artifactId}/versions/{version}/references` */
  getArtifactVersionReferences(
    groupId: string,
    artifactId: string,
    version: string,
    o?: RequestOptions
  ): Promise<ArtifactReference[]> {
    return this.call("GET", `${VERSION}/references`, o, [groupId, artifactId, version]);
  }

  /** `PUT /groups/{groupId}/artifacts/{artifactId}/versions/{version}/state` */
  updateArtifactVersionState(
    groupId: string,
    artifactId: string,
    version: string,
    body: UpdateState,
    o?: RequestOptions
  ): Promise<void> {
    return this.call("PUT", `${VERSION}/state`, o, [groupId, artifactId, version], undefined, undefined, body);
  }

  // ------------------------------------------------------- content by id

  /** `GET /ids/contentHashes/{contentHash}/` */
  getContentByHash(contentHash: string, o?: RequestOptions): Promise<unknown> {
    return this.call("GET", `${HASH}/`, o, [contentHash]);
  }

  /** `GET /ids/contentHashes/{contentHash}/references` */
  referencesByContentHash(contentHash: string, o?: RequestOptions): Promise<ArtifactReference[]> {
    return this.call("GET", `${HASH}/references`, o, [contentHash]);
  }

  /** `GET /ids/contentIds/{contentId}/` */
  getContentById(contentId: number, o?: RequestOptions): Promise<unknown> {
    return this.call("GET", `${CID}/`, o, [contentId]);
  }

  /** `GET /ids/contentIds/{contentId}/references` */
  referencesByContentId(contentId: number, o?: RequestOptions): Promise<ArtifactReference[]> {
    return this.call("GET", `${CID}/references`, o, [contentId]);
  }

  /** `GET /ids/globalIds/{globalId}` */
  getContentByGlobalId(
    globalId: number,
    params: { dereference?: boolean } = {},
    o?: RequestOptions
  ): Promise<unknown> {
    return this.call("GET", GID, o, [globalId], { dereference: params.dereference });
  }

  /** `GET /ids/globalIds/{globalId}/references` */
  referencesByGlobalId(globalId: number, o?: RequestOptions): Promise<ArtifactReference[]> {
    return this.call("GET", `${GID}/references`, o, [globalId]);
  }

  // --------------------------------------------------------------- search

  /** `GET /search/artifacts` */
  searchArtifacts(params: SearchArtifactsParams = {}, o?: RequestOptions): Promise<ArtifactSearchResults> {
    return this.call("GET", SEARCH, o, undefined, params);
  }

  /** `POST /search/artifacts` */
  searchArtifactsByContent(
    body: unknown,
    params: SearchArtifactsByContentParams = {},
    o?: RequestOptions
  ): Promise<ArtifactSearchResults> {
    return this.call("POST", SEARCH, o, undefined, params, undefined, body);
  }

  // --------------------------------------------------------------- system

  /** `GET /system/info` */
  getSystemInfo(o?: RequestOptions): Promise<SystemInfo> {
    return this.call("GET", "/system/info", o);
  }

  /** `GET /system/limits` */
  getResourceLimits(o?: RequestOptions): Promise<Limits> {
    return this.call("GET", "/system/limits", o);
  }

  /** `GET /users/me` */
  getCurrentUserInfo(o?: RequestOptions): Promise<UserInfo> {
    return this.call("GET", "/users/me", o);
  }

  /**
   * Execute one request with timeout, abort forwarding and bounded retries.
   *
   * Security violations are never retried and never echoed back with
   * credential material: error messages are redacted before leaving the SDK.
   */
  private async call<T>(
    method: string,
    path: string,
    o?: RequestOptions,
    pp?: PathParams,
    q?: QueryInput,
    h?: HeaderParams,
    b?: unknown
  ): Promise<T> {
    const url = this.buildUrl(path, pp, q);
    const secrets = sensitiveHeaderValues(this.headers);
    const redact = (text: string): string => redactSecrets(text, secrets);
    const label = `${method} ${path}`;
    let attempt = 0;

    for (;;) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      o?.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries({ ...this.headers, ...h })) {
          if (value !== "") {
            headers.set(assertSafeHeaderName(key), assertSafeHeaderValue(value));
          }
        }
        headers.set("Accept", JSON_TYPE);

        let payload: string | undefined;
        if (b !== undefined) {
          payload = serializeBody(b);
          headers.set("Content-Type", JSON_TYPE);
        }

        const res = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await res.text();
        if (text.length > this.maxResponseChars) {
          throw new SecurityError(
            `Response body is ${text.length} characters, exceeds limit of ${this.maxResponseChars}`
          );
        }
        const parsed = parseText(text);

        if (res.ok) {
          return parsed as T;
        }
        const retryable = res.status === 429 || res.status === 502 || res.status === 503 || res.status === 504;
        if (retryable && attempt < this.maxRetries) {
          const after = Number(res.headers.get("Retry-After") ?? "0");
          const delay = after > 0 ? Math.min(after * 1000, MAX_RETRY_AFTER_MS) : this.baseDelayMs * (attempt + 1);
          await sleep(delay);
          attempt += 1;
          continue;
        }
        throw new ApiError(redact(`HTTP ${res.status} for ${label}`), res.status, parsed);
      } catch (error) {
        if (error instanceof ApiError || error instanceof SecurityError) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          attempt += 1;
          continue;
        }
        throw new Error(redact(error instanceof Error ? error.message : `Request failed: ${label}`));
      } finally {
        clearTimeout(timer);
        o?.signal?.removeEventListener("abort", forwardAbort);
      }
    }
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
