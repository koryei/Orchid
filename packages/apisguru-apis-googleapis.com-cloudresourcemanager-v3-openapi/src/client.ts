/**
 * Zero-dependency TypeScript SDK for the Cloud Resource Manager API (v3).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

import { CALL_FIELDS } from "./_fields";
import {
  assertSafeBaseUrl,
  assertSafeHeaderName,
  assertSafeHeaderValue,
  assertSafePathValue,
  isDangerousKey,
  parseUntrustedJson,
  redactSecret,
} from "./security";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const OPERATION_PREFIX = "cloudresourcemanager.";

const EFFECTIVE_TAGS = "/v3/effectiveTags";
const FOLDERS = "/v3/folders";
const FOLDERS_SEARCH = "/v3/folders:search";
const LIENS = "/v3/liens";
const ORGANIZATIONS_SEARCH = "/v3/organizations:search";
const PROJECTS = "/v3/projects";
const PROJECTS_SEARCH = "/v3/projects:search";
const TAG_BINDINGS = "/v3/tagBindings";
const TAG_KEYS = "/v3/tagKeys";
const TAG_KEYS_NAMESPACED = "/v3/tagKeys/namespaced";
const TAG_VALUES = "/v3/tagValues";
const TAG_VALUES_NAMESPACED = "/v3/tagValues/namespaced";
const NAME = "/v3/{name}";
const NAME_MOVE = "/v3/{name}:move";
const NAME_UNDELETE = "/v3/{name}:undelete";
const TAG_HOLDS = "/v3/{parent}/tagHolds";
const GET_IAM_POLICY = "/v3/{resource}:getIamPolicy";
const SET_IAM_POLICY = "/v3/{resource}:setIamPolicy";
const TEST_IAM_PERMISSIONS = "/v3/{resource}:testIamPermissions";

function endpoint(method: string, path: string, operationId: string): EndpointSpec {
  return { method, path, operationId: OPERATION_PREFIX + operationId };
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  endpoint("GET", EFFECTIVE_TAGS, "effectiveTags.list"),
  endpoint("GET", FOLDERS, "folders.list"),
  endpoint("POST", FOLDERS, "folders.create"),
  endpoint("GET", FOLDERS_SEARCH, "folders.search"),
  endpoint("GET", LIENS, "liens.list"),
  endpoint("POST", LIENS, "liens.create"),
  endpoint("GET", ORGANIZATIONS_SEARCH, "organizations.search"),
  endpoint("GET", PROJECTS, "projects.list"),
  endpoint("POST", PROJECTS, "projects.create"),
  endpoint("GET", PROJECTS_SEARCH, "projects.search"),
  endpoint("GET", TAG_BINDINGS, "tagBindings.list"),
  endpoint("POST", TAG_BINDINGS, "tagBindings.create"),
  endpoint("GET", TAG_KEYS, "tagKeys.list"),
  endpoint("POST", TAG_KEYS, "tagKeys.create"),
  endpoint("GET", TAG_KEYS_NAMESPACED, "tagKeys.getNamespaced"),
  endpoint("GET", TAG_VALUES, "tagValues.list"),
  endpoint("POST", TAG_VALUES, "tagValues.create"),
  endpoint("GET", TAG_VALUES_NAMESPACED, "tagValues.getNamespaced"),
  endpoint("DELETE", NAME, "tagValues.tagHolds.delete"),
  endpoint("GET", NAME, "tagValues.get"),
  endpoint("PATCH", NAME, "tagValues.patch"),
  endpoint("POST", NAME_MOVE, "projects.move"),
  endpoint("POST", NAME_UNDELETE, "projects.undelete"),
  endpoint("GET", TAG_HOLDS, "tagValues.tagHolds.list"),
  endpoint("POST", TAG_HOLDS, "tagValues.tagHolds.create"),
  endpoint("POST", GET_IAM_POLICY, "tagValues.getIamPolicy"),
  endpoint("POST", SET_IAM_POLICY, "tagValues.setIamPolicy"),
  endpoint("POST", TEST_IAM_PERMISSIONS, "tagValues.testIamPermissions"),
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Any JSON document returned by the API. */
export type Json = string | number | boolean | null | Json[] | { [key: string]: Json };

/** Per-call options. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** OAuth 2.0 bearer token sent in the `Authorization` header. */
  token?: string;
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
}

/** Query parameters shared by every Cloud Resource Manager operation. */
export interface GoogleCommonParams {
  /** V1 error format (`1` or `2`). */
  xgafv?: "1" | "2";
  /** OAuth access token query parameter. */
  accessToken?: string;
  /** Data format for the response. */
  alt?: "json" | "media" | "proto";
  /** JSONP callback. */
  callback?: string;
  /** Selector specifying which fields to include in a partial response. */
  fields?: string;
  /** API key. */
  key?: string;
  /** OAuth 2.0 token for the current user. */
  oauthToken?: string;
  /** Returns response with indentation and line breaks. */
  prettyPrint?: boolean;
  /** Quota quotaUser. */
  quotaUser?: string;
  /** Legacy upload protocol for media. */
  uploadType?: string;
  /** Upload protocol for media. */
  uploadProtocol?: string;
}

/** A tag that applies to a resource during policy evaluation. */
export interface EffectiveTag {
  readonly inherited?: boolean;
  readonly namespacedTagKey?: string;
  readonly namespacedTagValue?: string;
  readonly tagKey?: string;
  readonly tagKeyParentName?: string;
  readonly tagValue?: string;
}

/** A folder in an organization's resource hierarchy. */
export interface Folder {
  readonly createTime?: string;
  readonly deleteTime?: string;
  readonly displayName?: string;
  readonly etag?: string;
  readonly name?: string;
  readonly parent?: string;
  readonly state?: string;
  readonly updateTime?: string;
}

/** A Lien: an encumbrance on the actions that can be performed on a resource. */
export interface Lien {
  readonly createTime?: string;
  readonly name?: string;
  readonly origin?: string;
  readonly parent?: string;
  readonly reason?: string;
  readonly restrictions?: readonly string[];
}

/** The root node of the resource hierarchy. */
export interface Organization {
  readonly createTime?: string;
  readonly deleteTime?: string;
  readonly directoryCustomerId?: string;
  readonly displayName?: string;
  readonly etag?: string;
  readonly name?: string;
  readonly state?: string;
  readonly updateTime?: string;
}

/** A high-level Google Cloud entity. */
export interface Project {
  readonly createTime?: string;
  readonly deleteTime?: string;
  readonly displayName?: string;
  readonly etag?: string;
  readonly labels?: Record<string, string>;
  readonly name?: string;
  readonly parent?: string;
  readonly projectId?: string;
  readonly state?: string;
  readonly updateTime?: string;
}

/** A binding between a TagValue and a cloud resource. */
export interface TagBinding {
  readonly name?: string;
  readonly parent?: string;
  readonly tagValue?: string;
  readonly tagValueNamespacedName?: string;
}

/** A TagHold: use of a TagValue not captured by TagBindings. */
export interface TagHold {
  readonly createTime?: string;
  readonly helpLink?: string;
  readonly holder?: string;
  readonly name?: string;
  readonly origin?: string;
}

/** A TagKey, used to group a set of TagValues. */
export interface TagKey {
  readonly createTime?: string;
  readonly description?: string;
  readonly etag?: string;
  readonly name?: string;
  readonly namespacedName?: string;
  readonly parent?: string;
  readonly purpose?: string;
  readonly purposeData?: Record<string, string>;
  readonly shortName?: string;
  readonly updateTime?: string;
}

/** A TagValue: a child of a particular TagKey. */
export interface TagValue {
  readonly createTime?: string;
  readonly description?: string;
  readonly etag?: string;
  readonly name?: string;
  readonly namespacedName?: string;
  readonly parent?: string;
  readonly shortName?: string;
  readonly updateTime?: string;
}

/** A long-running operation. */
export interface Operation {
  readonly done?: boolean;
  readonly error?: Json;
  readonly metadata?: Json;
  readonly name?: string;
  readonly response?: Json;
}

/** An IAM policy. */
export interface Policy {
  readonly auditConfigs?: readonly Json[];
  readonly bindings?: readonly Json[];
  readonly etag?: string;
  readonly version?: number;
}

/** Response of `GET /v3/effectiveTags`. */
export interface ListEffectiveTagsResponse {
  readonly effectiveTags?: readonly EffectiveTag[];
  readonly nextPageToken?: string;
}

/** Response of `GET /v3/folders`. */
export interface ListFoldersResponse {
  readonly folders?: readonly Folder[];
  readonly nextPageToken?: string;
}

/** Response of `GET /v3/folders:search`. */
export interface SearchFoldersResponse {
  readonly folders?: readonly Folder[];
  readonly nextPageToken?: string;
}

/** Response of `GET /v3/liens`. */
export interface ListLiensResponse {
  readonly liens?: readonly Lien[];
  readonly nextPageToken?: string;
}

/** Response of `GET /v3/organizations:search`. */
export interface SearchOrganizationsResponse {
  readonly nextPageToken?: string;
  readonly organizations?: readonly Organization[];
}

/** Response of `GET /v3/projects`. */
export interface ListProjectsResponse {
  readonly nextPageToken?: string;
  readonly projects?: readonly Project[];
}

/** Response of `GET /v3/projects:search`. */
export interface SearchProjectsResponse {
  readonly nextPageToken?: string;
  readonly projects?: readonly Project[];
}

/** Response of `GET /v3/tagBindings`. */
export interface ListTagBindingsResponse {
  readonly nextPageToken?: string;
  readonly tagBindings?: readonly TagBinding[];
}

/** Response of `GET /v3/tagKeys`. */
export interface ListTagKeysResponse {
  readonly nextPageToken?: string;
  readonly tagKeys?: readonly TagKey[];
}

/** Response of `GET /v3/tagValues`. */
export interface ListTagValuesResponse {
  readonly nextPageToken?: string;
  readonly tagValues?: readonly TagValue[];
}

/** Response of `GET /v3/{parent}/tagHolds`. */
export interface ListTagHoldsResponse {
  readonly nextPageToken?: string;
  readonly tagHolds?: readonly TagHold[];
}

/** Response of `POST /v3/{resource}:testIamPermissions`. */
export interface TestIamPermissionsResponse {
  readonly permissions?: readonly string[];
}

/** Request body of `POST /v3/{name}:move`. */
export interface MoveProjectRequest {
  readonly destinationParent?: string;
}

/** Request body of `POST /v3/{name}:undelete`. */
export interface UndeleteProjectRequest {
  readonly name?: string;
}

/** Request body of `POST /v3/{resource}:getIamPolicy`. */
export interface GetIamPolicyRequest {
  readonly options?: { readonly requestedPolicyVersion?: number };
}

/** Request body of `POST /v3/{resource}:setIamPolicy`. */
export interface SetIamPolicyRequest {
  readonly policy?: Policy;
  readonly updateMask?: string;
}

/** Request body of `POST /v3/{resource}:testIamPermissions`. */
export interface TestIamPermissionsRequest {
  readonly permissions?: readonly string[];
}

/** Error thrown for non-2xx responses or malformed payloads. */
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

const DEFAULT_BASE_URL = "https://cloudresourcemanager.googleapis.com";

/** Query parameter names that differ from their SDK field names. */
const QUERY_ALIASES: Readonly<Record<string, string>> = {
  xgafv: "$.xgafv",
  accessToken: "access_token",
  oauthToken: "oauth_token",
  uploadProtocol: "upload_protocol",
};

function isRetryable(status: number): boolean {
  return status === 429 || status === 502 || status === 503 || status === 504;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return parseUntrustedJson(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

function encodePathValue(value: string, label: string): string {
  assertSafePathValue(value, label);
  return value
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");
}

function safeQueryValue(value: QueryValue): string {
  const text = String(value);
  if (/[\r\n\0]/.test(text)) {
    throw new Error("Invalid control character in query parameter");
  }
  return text;
}

/** Parameters of `GET /v3/effectiveTags`. */
export interface EffectiveTagsListParams extends GoogleCommonParams {
  pageSize?: number;
  pageToken?: string;
  parent?: string;
}

/** Parameters of `GET /v3/folders`. */
export interface FoldersListParams extends GoogleCommonParams {
  pageSize?: number;
  pageToken?: string;
  parent?: string;
  showDeleted?: boolean;
}

/** Parameters of `GET /v3/folders:search`. */
export interface FoldersSearchParams extends GoogleCommonParams {
  pageSize?: number;
  pageToken?: string;
  query?: string;
}

/** Parameters of `GET /v3/liens`. */
export interface LiensListParams extends GoogleCommonParams {
  pageSize?: number;
  pageToken?: string;
  parent?: string;
}

/** Parameters of `GET /v3/organizations:search`. */
export interface OrganizationsSearchParams extends GoogleCommonParams {
  pageSize?: number;
  pageToken?: string;
  query?: string;
}

/** Parameters of `GET /v3/projects`. */
export interface ProjectsListParams extends GoogleCommonParams {
  pageSize?: number;
  pageToken?: string;
  parent?: string;
  showDeleted?: boolean;
}

/** Parameters of `GET /v3/projects:search`. */
export interface ProjectsSearchParams extends GoogleCommonParams {
  pageSize?: number;
  pageToken?: string;
  query?: string;
}

/** Parameters of `GET /v3/tagBindings`. */
export interface TagBindingsListParams extends GoogleCommonParams {
  pageSize?: number;
  pageToken?: string;
  parent?: string;
}

/** Parameters of `POST /v3/tagBindings`. */
export interface TagBindingsCreateParams extends GoogleCommonParams {
  validateOnly?: boolean;
}

/** Parameters of `GET /v3/tagKeys`. */
export interface TagKeysListParams extends GoogleCommonParams {
  pageSize?: number;
  pageToken?: string;
  parent?: string;
}

/** Parameters of `POST /v3/tagKeys`. */
export interface TagKeysCreateParams extends GoogleCommonParams {
  validateOnly?: boolean;
}

/** Parameters of `GET /v3/tagKeys/namespaced`. */
export interface TagKeysGetNamespacedParams extends GoogleCommonParams {
  name?: string;
}

/** Parameters of `GET /v3/tagValues`. */
export interface TagValuesListParams extends GoogleCommonParams {
  pageSize?: number;
  pageToken?: string;
  parent?: string;
}

/** Parameters of `POST /v3/tagValues`. */
export interface TagValuesCreateParams extends GoogleCommonParams {
  validateOnly?: boolean;
}

/** Parameters of `GET /v3/tagValues/namespaced`. */
export interface TagValuesGetNamespacedParams extends GoogleCommonParams {
  name?: string;
}

/** Parameters of `DELETE /v3/{name}`. */
export interface TagHoldsDeleteParams extends GoogleCommonParams {
  name: string;
  validateOnly?: boolean;
}

/** Parameters of `GET /v3/{name}`. */
export interface TagValuesGetParams extends GoogleCommonParams {
  name: string;
}

/** Parameters of `PATCH /v3/{name}`. */
export interface TagValuesPatchParams extends GoogleCommonParams {
  name: string;
  updateMask?: string;
  validateOnly?: boolean;
}

/** Parameters of `POST /v3/{name}:move`. */
export interface ProjectsMoveParams extends GoogleCommonParams {
  name: string;
}

/** Parameters of `POST /v3/{name}:undelete`. */
export interface ProjectsUndeleteParams extends GoogleCommonParams {
  name: string;
}

/** Parameters of `GET /v3/{parent}/tagHolds`. */
export interface TagHoldsListParams extends GoogleCommonParams {
  parent: string;
  filter?: string;
  pageSize?: number;
  pageToken?: string;
}

/** Parameters of `POST /v3/{parent}/tagHolds`. */
export interface TagHoldsCreateParams extends GoogleCommonParams {
  parent: string;
  validateOnly?: boolean;
}

/** Parameters of `POST /v3/{resource}:getIamPolicy`. */
export interface TagValuesGetIamPolicyParams extends GoogleCommonParams {
  resource: string;
}

/** Parameters of `POST /v3/{resource}:setIamPolicy`. */
export interface TagValuesSetIamPolicyParams extends GoogleCommonParams {
  resource: string;
}

/** Parameters of `POST /v3/{resource}:testIamPermissions`. */
export interface TagValuesTestIamPermissionsParams extends GoogleCommonParams {
  resource: string;
}

const hasOwn = (target: object, key: string): boolean =>
  Object.prototype.hasOwnProperty.call(target, key);

/**
 * Typed client for the Cloud Resource Manager API (v3).
 *
 * @example
 * const client = new OrchidClient({ token: process.env.GOOGLE_TOKEN });
 * const folders = await client.foldersList({ parent: "organizations/123" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.token = options.token;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for an endpoint path, expanding `{placeholders}`. */
  buildUrl(
    path: string,
    pathParams: Record<string, string> = {},
    query?: Record<string, QueryValue>
  ): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const baseOrigin = assertSafeBaseUrl(base);
    const expanded = path.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      if (isDangerousKey(key) || !hasOwn(pathParams, key)) {
        throw new Error(`Missing path parameter: ${key}`);
      }
      const value = pathParams[key];
      if (value === undefined) {
        throw new Error(`Missing path parameter: ${key}`);
      }
      return encodePathValue(value, key);
    });
    const relative = expanded.startsWith("/") ? expanded : `/${expanded}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== baseOrigin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (isDangerousKey(key)) {
        throw new Error(`Forbidden query parameter: ${key}`);
      }
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, safeQueryValue(value));
      }
    }
    return url;
  }

  /** `GET /v3/effectiveTags` - List effective tags for a resource. */
  effectiveTagsList(
    params: EffectiveTagsListParams = {},
    options: RequestOptions = {}
  ): Promise<ListEffectiveTagsResponse> {
    return this.send("GET", EFFECTIVE_TAGS, params, undefined, options);
  }

  /** `GET /v3/folders` - List the folders under a parent resource. */
  foldersList(
    params: FoldersListParams = {},
    options: RequestOptions = {}
  ): Promise<ListFoldersResponse> {
    return this.send("GET", FOLDERS, params, undefined, options);
  }

  /** `POST /v3/folders` - Create a folder in the resource hierarchy. */
  foldersCreate(
    body: Folder,
    params: GoogleCommonParams = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.send("POST", FOLDERS, params, body, options);
  }

  /** `GET /v3/folders:search` - Search folders matching a query. */
  foldersSearch(
    params: FoldersSearchParams = {},
    options: RequestOptions = {}
  ): Promise<SearchFoldersResponse> {
    return this.send("GET", FOLDERS_SEARCH, params, undefined, options);
  }

  /** `GET /v3/liens` - List the Liens applied to a parent resource. */
  liensList(
    params: LiensListParams = {},
    options: RequestOptions = {}
  ): Promise<ListLiensResponse> {
    return this.send("GET", LIENS, params, undefined, options);
  }

  /** `POST /v3/liens` - Create a Lien on a resource. */
  liensCreate(
    body: Lien,
    params: GoogleCommonParams = {},
    options: RequestOptions = {}
  ): Promise<Lien> {
    return this.send("POST", LIENS, params, body, options);
  }

  /** `GET /v3/organizations:search` - Search visible organizations. */
  organizationsSearch(
    params: OrganizationsSearchParams = {},
    options: RequestOptions = {}
  ): Promise<SearchOrganizationsResponse> {
    return this.send("GET", ORGANIZATIONS_SEARCH, params, undefined, options);
  }

  /** `GET /v3/projects` - List the projects under a parent resource. */
  projectsList(
    params: ProjectsListParams = {},
    options: RequestOptions = {}
  ): Promise<ListProjectsResponse> {
    return this.send("GET", PROJECTS, params, undefined, options);
  }

  /** `POST /v3/projects` - Request that a new project be created. */
  projectsCreate(
    body: Project,
    params: GoogleCommonParams = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.send("POST", PROJECTS, params, body, options);
  }

  /** `GET /v3/projects:search` - Search projects by query. */
  projectsSearch(
    params: ProjectsSearchParams = {},
    options: RequestOptions = {}
  ): Promise<SearchProjectsResponse> {
    return this.send("GET", PROJECTS_SEARCH, params, undefined, options);
  }

  /** `GET /v3/tagBindings` - List the TagBindings of a resource. */
  tagBindingsList(
    params: TagBindingsListParams = {},
    options: RequestOptions = {}
  ): Promise<ListTagBindingsResponse> {
    return this.send("GET", TAG_BINDINGS, params, undefined, options);
  }

  /** `POST /v3/tagBindings` - Create a TagBinding. */
  tagBindingsCreate(
    body: TagBinding,
    params: TagBindingsCreateParams = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.send("POST", TAG_BINDINGS, params, body, options);
  }

  /** `GET /v3/tagKeys` - List the TagKeys for a parent resource. */
  tagKeysList(
    params: TagKeysListParams = {},
    options: RequestOptions = {}
  ): Promise<ListTagKeysResponse> {
    return this.send("GET", TAG_KEYS, params, undefined, options);
  }

  /** `POST /v3/tagKeys` - Create a new TagKey. */
  tagKeysCreate(
    body: TagKey,
    params: TagKeysCreateParams = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.send("POST", TAG_KEYS, params, body, options);
  }

  /** `GET /v3/tagKeys/namespaced` - Retrieve a TagKey by its namespaced name. */
  tagKeysGetNamespaced(
    params: TagKeysGetNamespacedParams = {},
    options: RequestOptions = {}
  ): Promise<TagKey> {
    return this.send("GET", TAG_KEYS_NAMESPACED, params, undefined, options);
  }

  /** `GET /v3/tagValues` - List the TagValues of a TagKey. */
  tagValuesList(
    params: TagValuesListParams = {},
    options: RequestOptions = {}
  ): Promise<ListTagValuesResponse> {
    return this.send("GET", TAG_VALUES, params, undefined, options);
  }

  /** `POST /v3/tagValues` - Create a TagValue under a TagKey. */
  tagValuesCreate(
    body: TagValue,
    params: TagValuesCreateParams = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.send("POST", TAG_VALUES, params, body, options);
  }

  /** `GET /v3/tagValues/namespaced` - Retrieve a TagValue by its namespaced name. */
  tagValuesGetNamespaced(
    params: TagValuesGetNamespacedParams = {},
    options: RequestOptions = {}
  ): Promise<TagValue> {
    return this.send("GET", TAG_VALUES_NAMESPACED, params, undefined, options);
  }

  /** `DELETE /v3/{name}` - Delete a TagHold. */
  tagHoldsDelete(
    params: TagHoldsDeleteParams,
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.send("DELETE", NAME, params, undefined, options);
  }

  /** `GET /v3/{name}` - Retrieve a TagValue. */
  tagValuesGet(
    params: TagValuesGetParams,
    options: RequestOptions = {}
  ): Promise<TagValue> {
    return this.send("GET", NAME, params, undefined, options);
  }

  /** `PATCH /v3/{name}` - Update the attributes of a TagValue. */
  tagValuesPatch(
    params: TagValuesPatchParams,
    body: TagValue,
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.send("PATCH", NAME, params, body, options);
  }

  /** `POST /v3/{name}:move` - Move a project to another parent. */
  projectsMove(
    params: ProjectsMoveParams,
    body: MoveProjectRequest,
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.send("POST", NAME_MOVE, params, body, options);
  }

  /** `POST /v3/{name}:undelete` - Restore a project marked for deletion. */
  projectsUndelete(
    params: ProjectsUndeleteParams,
    body: UndeleteProjectRequest = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.send("POST", NAME_UNDELETE, params, body, options);
  }

  /** `GET /v3/{parent}/tagHolds` - List the TagHolds under a TagValue. */
  tagHoldsList(
    params: TagHoldsListParams,
    options: RequestOptions = {}
  ): Promise<ListTagHoldsResponse> {
    return this.send("GET", TAG_HOLDS, params, undefined, options);
  }

  /** `POST /v3/{parent}/tagHolds` - Create a TagHold. */
  tagHoldsCreate(
    params: TagHoldsCreateParams,
    body: TagHold,
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.send("POST", TAG_HOLDS, params, body, options);
  }

  /** `POST /v3/{resource}:getIamPolicy` - Get the IAM policy of a TagValue. */
  tagValuesGetIamPolicy(
    params: TagValuesGetIamPolicyParams,
    body: GetIamPolicyRequest = {},
    options: RequestOptions = {}
  ): Promise<Policy> {
    return this.send("POST", GET_IAM_POLICY, params, body, options);
  }

  /** `POST /v3/{resource}:setIamPolicy` - Set the IAM policy of a TagValue. */
  tagValuesSetIamPolicy(
    params: TagValuesSetIamPolicyParams,
    body: SetIamPolicyRequest,
    options: RequestOptions = {}
  ): Promise<Policy> {
    return this.send("POST", SET_IAM_POLICY, params, body, options);
  }

  /** `POST /v3/{resource}:testIamPermissions` - Test IAM permissions on a TagValue. */
  tagValuesTestIamPermissions(
    params: TagValuesTestIamPermissionsParams,
    body: TestIamPermissionsRequest,
    options: RequestOptions = {}
  ): Promise<TestIamPermissionsResponse> {
    return this.send("POST", TEST_IAM_PERMISSIONS, params, body, options);
  }

  /** Redact the bearer token from any message before it leaves the SDK. */
  private redact(message: string): string {
    return redactSecret(message, this.token);
  }

  /**
   * Execute one operation.
   *
   * Fields named by a `{placeholder}` in `path` become path parameters, every
   * other field becomes a query parameter (aliased per {@link QUERY_ALIASES})
   * and `body` is sent as JSON.
   */
  private async send<T>(
    method: string,
    path: string,
    params: object,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const pathParams: Record<string, string> = {};
    const query: Record<string, QueryValue> = {};

    for (const [key, value] of Object.entries(params as Record<string, QueryValue>)) {
      if (isDangerousKey(key)) {
        throw new Error(`Forbidden parameter name: ${key}`);
      }
      if (path.includes(`{${key}}`)) {
        if (value !== undefined) {
          pathParams[key] = String(value);
        }
      } else if (!CALL_FIELDS.has(key)) {
        query[QUERY_ALIASES[key] ?? key] = value;
      }
    }

    const url = this.buildUrl(path, pathParams, query);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          assertSafeHeaderName(key);
          headers.set(key, assertSafeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${assertSafeHeaderValue(this.token)}`);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (isRetryable(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(
          this.redact(`HTTP ${response.status} for ${method} ${path}`),
          response.status,
          parsed
        );
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = error;
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        if (error instanceof Error) {
          throw new Error(this.redact(error.message));
        }
        throw error;
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw new Error(this.redact(lastError.message));
    }
    throw new Error(`Request failed: ${method} ${path}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
