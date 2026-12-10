/**
 * Zero-dependency TypeScript SDK for the Cloud Resource Manager API (v3).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/v3/effectiveTags", operationId: "cloudresourcemanager.effectiveTags.list" },
  { method: "GET", path: "/v3/folders", operationId: "cloudresourcemanager.folders.list" },
  { method: "POST", path: "/v3/folders", operationId: "cloudresourcemanager.folders.create" },
  { method: "GET", path: "/v3/folders:search", operationId: "cloudresourcemanager.folders.search" },
  { method: "GET", path: "/v3/liens", operationId: "cloudresourcemanager.liens.list" },
  { method: "POST", path: "/v3/liens", operationId: "cloudresourcemanager.liens.create" },
  { method: "GET", path: "/v3/organizations:search", operationId: "cloudresourcemanager.organizations.search" },
  { method: "GET", path: "/v3/projects", operationId: "cloudresourcemanager.projects.list" },
  { method: "POST", path: "/v3/projects", operationId: "cloudresourcemanager.projects.create" },
  { method: "GET", path: "/v3/projects:search", operationId: "cloudresourcemanager.projects.search" },
  { method: "GET", path: "/v3/tagBindings", operationId: "cloudresourcemanager.tagBindings.list" },
  { method: "POST", path: "/v3/tagBindings", operationId: "cloudresourcemanager.tagBindings.create" },
  { method: "GET", path: "/v3/tagKeys", operationId: "cloudresourcemanager.tagKeys.list" },
  { method: "POST", path: "/v3/tagKeys", operationId: "cloudresourcemanager.tagKeys.create" },
  { method: "GET", path: "/v3/tagKeys/namespaced", operationId: "cloudresourcemanager.tagKeys.getNamespaced" },
  { method: "GET", path: "/v3/tagValues", operationId: "cloudresourcemanager.tagValues.list" },
  { method: "POST", path: "/v3/tagValues", operationId: "cloudresourcemanager.tagValues.create" },
  { method: "GET", path: "/v3/tagValues/namespaced", operationId: "cloudresourcemanager.tagValues.getNamespaced" },
  { method: "DELETE", path: "/v3/{name}", operationId: "cloudresourcemanager.tagValues.tagHolds.delete" },
  { method: "GET", path: "/v3/{name}", operationId: "cloudresourcemanager.tagValues.get" },
  { method: "PATCH", path: "/v3/{name}", operationId: "cloudresourcemanager.tagValues.patch" },
  { method: "POST", path: "/v3/{name}:move", operationId: "cloudresourcemanager.projects.move" },
  { method: "POST", path: "/v3/{name}:undelete", operationId: "cloudresourcemanager.projects.undelete" },
  { method: "GET", path: "/v3/{parent}/tagHolds", operationId: "cloudresourcemanager.tagValues.tagHolds.list" },
  { method: "POST", path: "/v3/{parent}/tagHolds", operationId: "cloudresourcemanager.tagValues.tagHolds.create" },
  { method: "POST", path: "/v3/{resource}:getIamPolicy", operationId: "cloudresourcemanager.tagValues.getIamPolicy" },
  { method: "POST", path: "/v3/{resource}:setIamPolicy", operationId: "cloudresourcemanager.tagValues.setIamPolicy" },
  { method: "POST", path: "/v3/{resource}:testIamPermissions", operationId: "cloudresourcemanager.tagValues.testIamPermissions" },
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
  /** Returns response with indentations and line breaks. */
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
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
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
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

function encodePathValue(value: string): string {
  return value
    .split("/")
    .map((segment) => {
      if (segment === "." || segment === "..") {
        throw new Error("Invalid path segment");
      }
      return encodeURIComponent(segment);
    })
    .join("/");
}

function commonQuery(params: GoogleCommonParams): Record<string, QueryValue> {
  return {
    "$.xgafv": params.xgafv,
    access_token: params.accessToken,
    alt: params.alt,
    callback: params.callback,
    fields: params.fields,
    key: params.key,
    oauth_token: params.oauthToken,
    prettyPrint: params.prettyPrint,
    quotaUser: params.quotaUser,
    uploadType: params.uploadType,
    upload_protocol: params.uploadProtocol,
  };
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
    const expanded = path.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams[key];
      if (value === undefined) {
        throw new Error(`Missing path parameter: ${key}`);
      }
      return encodePathValue(value);
    });
    const relative = expanded.startsWith("/") ? expanded : `/${expanded}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    const origin = new URL(base).origin;
    if (url.origin !== origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /v3/effectiveTags` - List effective tags for a resource. */
  async effectiveTagsList(
    params: EffectiveTagsListParams = {},
    options: RequestOptions = {}
  ): Promise<ListEffectiveTagsResponse> {
    return this.send<ListEffectiveTagsResponse>("GET", "/v3/effectiveTags", commonQuery(params), {
      query: { pageSize: params.pageSize, pageToken: params.pageToken, parent: params.parent },
      options,
    });
  }

  /** `GET /v3/folders` - List the folders under a parent resource. */
  async foldersList(
    params: FoldersListParams = {},
    options: RequestOptions = {}
  ): Promise<ListFoldersResponse> {
    return this.send<ListFoldersResponse>("GET", "/v3/folders", commonQuery(params), {
      query: {
        pageSize: params.pageSize,
        pageToken: params.pageToken,
        parent: params.parent,
        showDeleted: params.showDeleted,
      },
      options,
    });
  }

  /** `POST /v3/folders` - Create a folder in the resource hierarchy. */
  async foldersCreate(
    body: Folder,
    params: GoogleCommonParams = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.send<Operation>("POST", "/v3/folders", commonQuery(params), {
      body,
      options,
    });
  }

  /** `GET /v3/folders:search` - Search folders matching a query. */
  async foldersSearch(
    params: FoldersSearchParams = {},
    options: RequestOptions = {}
  ): Promise<SearchFoldersResponse> {
    return this.send<SearchFoldersResponse>("GET", "/v3/folders:search", commonQuery(params), {
      query: { pageSize: params.pageSize, pageToken: params.pageToken, query: params.query },
      options,
    });
  }

  /** `GET /v3/liens` - List the Liens applied to a parent resource. */
  async liensList(
    params: LiensListParams = {},
    options: RequestOptions = {}
  ): Promise<ListLiensResponse> {
    return this.send<ListLiensResponse>("GET", "/v3/liens", commonQuery(params), {
      query: { pageSize: params.pageSize, pageToken: params.pageToken, parent: params.parent },
      options,
    });
  }

  /** `POST /v3/liens` - Create a Lien on a resource. */
  async liensCreate(
    body: Lien,
    params: GoogleCommonParams = {},
    options: RequestOptions = {}
  ): Promise<Lien> {
    return this.send<Lien>("POST", "/v3/liens", commonQuery(params), { body, options });
  }

  /** `GET /v3/organizations:search` - Search visible organizations. */
  async organizationsSearch(
    params: OrganizationsSearchParams = {},
    options: RequestOptions = {}
  ): Promise<SearchOrganizationsResponse> {
    return this.send<SearchOrganizationsResponse>(
      "GET",
      "/v3/organizations:search",
      commonQuery(params),
      {
        query: { pageSize: params.pageSize, pageToken: params.pageToken, query: params.query },
        options,
      }
    );
  }

  /** `GET /v3/projects` - List the projects under a parent resource. */
  async projectsList(
    params: ProjectsListParams = {},
    options: RequestOptions = {}
  ): Promise<ListProjectsResponse> {
    return this.send<ListProjectsResponse>("GET", "/v3/projects", commonQuery(params), {
      query: {
        pageSize: params.pageSize,
        pageToken: params.pageToken,
        parent: params.parent,
        showDeleted: params.showDeleted,
      },
      options,
    });
  }

  /** `POST /v3/projects` - Request that a new project be created. */
  async projectsCreate(
    body: Project,
    params: GoogleCommonParams = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.send<Operation>("POST", "/v3/projects", commonQuery(params), { body, options });
  }

  /** `GET /v3/projects:search` - Search projects by query. */
  async projectsSearch(
    params: ProjectsSearchParams = {},
    options: RequestOptions = {}
  ): Promise<SearchProjectsResponse> {
    return this.send<SearchProjectsResponse>("GET", "/v3/projects:search", commonQuery(params), {
      query: { pageSize: params.pageSize, pageToken: params.pageToken, query: params.query },
      options,
    });
  }

  /** `GET /v3/tagBindings` - List the TagBindings of a resource. */
  async tagBindingsList(
    params: TagBindingsListParams = {},
    options: RequestOptions = {}
  ): Promise<ListTagBindingsResponse> {
    return this.send<ListTagBindingsResponse>("GET", "/v3/tagBindings", commonQuery(params), {
      query: { pageSize: params.pageSize, pageToken: params.pageToken, parent: params.parent },
      options,
    });
  }

  /** `POST /v3/tagBindings` - Create a TagBinding. */
  async tagBindingsCreate(
    body: TagBinding,
    params: TagBindingsCreateParams = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.send<Operation>("POST", "/v3/tagBindings", commonQuery(params), {
      query: { validateOnly: params.validateOnly },
      body,
      options,
    });
  }

  /** `GET /v3/tagKeys` - List the TagKeys for a parent resource. */
  async tagKeysList(
    params: TagKeysListParams = {},
    options: RequestOptions = {}
  ): Promise<ListTagKeysResponse> {
    return this.send<ListTagKeysResponse>("GET", "/v3/tagKeys", commonQuery(params), {
      query: { pageSize: params.pageSize, pageToken: params.pageToken, parent: params.parent },
      options,
    });
  }

  /** `POST /v3/tagKeys` - Create a new TagKey. */
  async tagKeysCreate(
    body: TagKey,
    params: TagKeysCreateParams = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.send<Operation>("POST", "/v3/tagKeys", commonQuery(params), {
      query: { validateOnly: params.validateOnly },
      body,
      options,
    });
  }

  /** `GET /v3/tagKeys/namespaced` - Retrieve a TagKey by its namespaced name. */
  async tagKeysGetNamespaced(
    params: TagKeysGetNamespacedParams = {},
    options: RequestOptions = {}
  ): Promise<TagKey> {
    return this.send<TagKey>("GET", "/v3/tagKeys/namespaced", commonQuery(params), {
      query: { name: params.name },
      options,
    });
  }

  /** `GET /v3/tagValues` - List the TagValues of a TagKey. */
  async tagValuesList(
    params: TagValuesListParams = {},
    options: RequestOptions = {}
  ): Promise<ListTagValuesResponse> {
    return this.send<ListTagValuesResponse>("GET", "/v3/tagValues", commonQuery(params), {
      query: { pageSize: params.pageSize, pageToken: params.pageToken, parent: params.parent },
      options,
    });
  }

  /** `POST /v3/tagValues` - Create a TagValue under a TagKey. */
  async tagValuesCreate(
    body: TagValue,
    params: TagValuesCreateParams = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.send<Operation>("POST", "/v3/tagValues", commonQuery(params), {
      query: { validateOnly: params.validateOnly },
      body,
      options,
    });
  }

  /** `GET /v3/tagValues/namespaced` - Retrieve a TagValue by its namespaced name. */
  async tagValuesGetNamespaced(
    params: TagValuesGetNamespacedParams = {},
    options: RequestOptions = {}
  ): Promise<TagValue> {
    return this.send<TagValue>("GET", "/v3/tagValues/namespaced", commonQuery(params), {
      query: { name: params.name },
      options,
    });
  }

  /** `DELETE /v3/{name}` - Delete a TagHold. */
  async tagHoldsDelete(
    params: TagHoldsDeleteParams,
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.send<Operation>("DELETE", "/v3/{name}", commonQuery(params), {
      pathParams: { name: params.name },
      query: { validateOnly: params.validateOnly },
      options,
    });
  }

  /** `GET /v3/{name}` - Retrieve a TagValue. */
  async tagValuesGet(
    params: TagValuesGetParams,
    options: RequestOptions = {}
  ): Promise<TagValue> {
    return this.send<TagValue>("GET", "/v3/{name}", commonQuery(params), {
      pathParams: { name: params.name },
      options,
    });
  }

  /** `PATCH /v3/{name}` - Update the attributes of a TagValue. */
  async tagValuesPatch(
    params: TagValuesPatchParams,
    body: TagValue,
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.send<Operation>("PATCH", "/v3/{name}", commonQuery(params), {
      pathParams: { name: params.name },
      query: { updateMask: params.updateMask, validateOnly: params.validateOnly },
      body,
      options,
    });
  }

  /** `POST /v3/{name}:move` - Move a project to another parent. */
  async projectsMove(
    params: ProjectsMoveParams,
    body: MoveProjectRequest,
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.send<Operation>("POST", "/v3/{name}:move", commonQuery(params), {
      pathParams: { name: params.name },
      body,
      options,
    });
  }

  /** `POST /v3/{name}:undelete` - Restore a project marked for deletion. */
  async projectsUndelete(
    params: ProjectsUndeleteParams,
    body: UndeleteProjectRequest = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.send<Operation>("POST", "/v3/{name}:undelete", commonQuery(params), {
      pathParams: { name: params.name },
      body,
      options,
    });
  }

  /** `GET /v3/{parent}/tagHolds` - List the TagHolds under a TagValue. */
  async tagHoldsList(
    params: TagHoldsListParams,
    options: RequestOptions = {}
  ): Promise<ListTagHoldsResponse> {
    return this.send<ListTagHoldsResponse>("GET", "/v3/{parent}/tagHolds", commonQuery(params), {
      pathParams: { parent: params.parent },
      query: {
        filter: params.filter,
        pageSize: params.pageSize,
        pageToken: params.pageToken,
      },
      options,
    });
  }

  /** `POST /v3/{parent}/tagHolds` - Create a TagHold. */
  async tagHoldsCreate(
    params: TagHoldsCreateParams,
    body: TagHold,
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.send<Operation>("POST", "/v3/{parent}/tagHolds", commonQuery(params), {
      pathParams: { parent: params.parent },
      query: { validateOnly: params.validateOnly },
      body,
      options,
    });
  }

  /** `POST /v3/{resource}:getIamPolicy` - Get the IAM policy of a TagValue. */
  async tagValuesGetIamPolicy(
    params: TagValuesGetIamPolicyParams,
    body: GetIamPolicyRequest = {},
    options: RequestOptions = {}
  ): Promise<Policy> {
    return this.send<Policy>("POST", "/v3/{resource}:getIamPolicy", commonQuery(params), {
      pathParams: { resource: params.resource },
      body,
      options,
    });
  }

  /** `POST /v3/{resource}:setIamPolicy` - Set the IAM policy of a TagValue. */
  async tagValuesSetIamPolicy(
    params: TagValuesSetIamPolicyParams,
    body: SetIamPolicyRequest,
    options: RequestOptions = {}
  ): Promise<Policy> {
    return this.send<Policy>("POST", "/v3/{resource}:setIamPolicy", commonQuery(params), {
      pathParams: { resource: params.resource },
      body,
      options,
    });
  }

  /** `POST /v3/{resource}:testIamPermissions` - Test IAM permissions on a TagValue. */
  async tagValuesTestIamPermissions(
    params: TagValuesTestIamPermissionsParams,
    body: TestIamPermissionsRequest,
    options: RequestOptions = {}
  ): Promise<TestIamPermissionsResponse> {
    return this.send<TestIamPermissionsResponse>(
      "POST",
      "/v3/{resource}:testIamPermissions",
      commonQuery(params),
      { pathParams: { resource: params.resource }, body, options }
    );
  }

  private async send<T>(
    method: string,
    path: string,
    common: Record<string, QueryValue>,
    call: {
      pathParams?: Record<string, string>;
      query?: Record<string, QueryValue>;
      body?: unknown;
      options: RequestOptions;
    }
  ): Promise<T> {
    const url = this.buildUrl(path, call.pathParams, { ...common, ...call.query });
    const { options } = call;
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (call.body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(call.body);
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = error;
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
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
