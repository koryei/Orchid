/**
 * Zero-dependency TypeScript SDK for the Google Cloud Resource Manager API v1
 * (`apisguru-apis-googleapis.com-cloudresourcemanager-v1-openapi`).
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
  { method: "GET", path: "/v1/liens", operationId: "cloudresourcemanager.liens.list" },
  { method: "POST", path: "/v1/liens", operationId: "cloudresourcemanager.liens.create" },
  { method: "POST", path: "/v1/organizations:search", operationId: "cloudresourcemanager.organizations.search" },
  { method: "GET", path: "/v1/projects", operationId: "cloudresourcemanager.projects.list" },
  { method: "POST", path: "/v1/projects", operationId: "cloudresourcemanager.projects.create" },
  { method: "DELETE", path: "/v1/projects/{projectId}", operationId: "cloudresourcemanager.projects.delete" },
  { method: "GET", path: "/v1/projects/{projectId}", operationId: "cloudresourcemanager.projects.get" },
  { method: "PUT", path: "/v1/projects/{projectId}", operationId: "cloudresourcemanager.projects.update" },
  {
    method: "POST",
    path: "/v1/projects/{projectId}:getAncestry",
    operationId: "cloudresourcemanager.projects.getAncestry",
  },
  {
    method: "POST",
    path: "/v1/projects/{projectId}:undelete",
    operationId: "cloudresourcemanager.projects.undelete",
  },
  {
    method: "POST",
    path: "/v1/projects/{resource}:getIamPolicy",
    operationId: "cloudresourcemanager.projects.getIamPolicy",
  },
  {
    method: "POST",
    path: "/v1/projects/{resource}:setIamPolicy",
    operationId: "cloudresourcemanager.projects.setIamPolicy",
  },
  {
    method: "POST",
    path: "/v1/projects/{resource}:testIamPermissions",
    operationId: "cloudresourcemanager.projects.testIamPermissions",
  },
  { method: "DELETE", path: "/v1/{name}", operationId: "cloudresourcemanager.liens.delete" },
  { method: "GET", path: "/v1/{name}", operationId: "cloudresourcemanager.organizations.get" },
  {
    method: "POST",
    path: "/v1/{resource}:clearOrgPolicy",
    operationId: "cloudresourcemanager.projects.clearOrgPolicy",
  },
  {
    method: "POST",
    path: "/v1/{resource}:getEffectiveOrgPolicy",
    operationId: "cloudresourcemanager.projects.getEffectiveOrgPolicy",
  },
  {
    method: "POST",
    path: "/v1/{resource}:getIamPolicy",
    operationId: "cloudresourcemanager.organizations.getIamPolicy",
  },
  {
    method: "POST",
    path: "/v1/{resource}:getOrgPolicy",
    operationId: "cloudresourcemanager.projects.getOrgPolicy",
  },
  {
    method: "POST",
    path: "/v1/{resource}:listAvailableOrgPolicyConstraints",
    operationId: "cloudresourcemanager.projects.listAvailableOrgPolicyConstraints",
  },
  {
    method: "POST",
    path: "/v1/{resource}:listOrgPolicies",
    operationId: "cloudresourcemanager.projects.listOrgPolicies",
  },
  {
    method: "POST",
    path: "/v1/{resource}:setIamPolicy",
    operationId: "cloudresourcemanager.organizations.setIamPolicy",
  },
  {
    method: "POST",
    path: "/v1/{resource}:setOrgPolicy",
    operationId: "cloudresourcemanager.projects.setOrgPolicy",
  },
  {
    method: "POST",
    path: "/v1/{resource}:testIamPermissions",
    operationId: "cloudresourcemanager.organizations.testIamPermissions",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number;

/** Standard Google API query parameters shared by every operation. */
export interface GoogleQuery {
  readonly "$.xgafv"?: string;
  readonly access_token?: string;
  readonly alt?: string;
  readonly callback?: string;
  readonly fields?: string;
  readonly key?: string;
  readonly oauth_token?: string;
  readonly prettyPrint?: boolean;
  readonly quotaUser?: string;
  readonly upload_protocol?: string;
  readonly uploadType?: string;
  readonly pageSize?: number;
  readonly pageToken?: string;
  readonly parent?: string;
  readonly filter?: string;
}

/** A reference to a parent resource (organization, folder or project). */
export interface ResourceId {
  readonly id?: string;
  readonly type?: string;
}

/** The Project lifecycle state. */
export type ProjectLifecycleState =
  | "LIFECYCLE_STATE_UNSPECIFIED"
  | "ACTIVE"
  | "DELETE_REQUESTED"
  | "DELETE_IN_PROGRESS";

/** A Project is a high-level Google Cloud Platform entity. */
export interface Project {
  readonly projectNumber?: string;
  readonly projectId?: string;
  readonly name?: string;
  readonly labels?: Record<string, string>;
  readonly lifecycleState?: ProjectLifecycleState;
  readonly createTime?: string;
  readonly parent?: ResourceId;
}

/** An expression in the Common Expression Language. */
export interface Expr {
  readonly expression?: string;
  readonly title?: string;
  readonly description?: string;
  readonly location?: string;
}

/** Associates members with a role. */
export interface Binding {
  readonly role?: string;
  readonly members?: readonly string[];
  readonly condition?: Expr;
}

/** Audit log configuration for one permission type. */
export interface AuditLogConfig {
  readonly logType?: string;
  readonly exemptedMembers?: readonly string[];
}

/** Audit configuration for a service. */
export interface AuditConfig {
  readonly service?: string;
  readonly auditLogConfigs?: readonly AuditLogConfig[];
}

/** An IAM policy. */
export interface Policy {
  readonly version?: number;
  readonly bindings?: readonly Binding[];
  readonly auditConfigs?: readonly AuditConfig[];
  readonly etag?: string;
}

/** Encapsulates settings provided to GetIamPolicy. */
export interface GetPolicyOptions {
  readonly requestedPolicyVersion?: number;
}

/** Request message for `GetIamPolicy`. */
export interface GetIamPolicyRequest {
  readonly options?: GetPolicyOptions;
}

/** Request message for `SetIamPolicy`. */
export interface SetIamPolicyRequest {
  readonly policy?: Policy;
  readonly updateMask?: string;
}

/** Request message for `TestIamPermissions`. */
export interface TestIamPermissionsRequest {
  readonly permissions?: readonly string[];
}

/** Response message for `TestIamPermissions`. */
export interface TestIamPermissionsResponse {
  readonly permissions?: readonly string[];
}

/** Identifying information for a single ancestor of a project. */
export interface Ancestor {
  readonly resourceId?: ResourceId;
}

/** Request sent to the GetAncestry method (empty message). */
export interface GetAncestryRequest {
  readonly fields?: string;
}

/** Response from projects.getAncestry. */
export interface GetAncestryResponse {
  readonly ancestor?: readonly Ancestor[];
}

/** Request sent to the UndeleteProject method (empty message). */
export interface UndeleteProjectRequest {
  readonly fields?: string;
}

/** A Lien represents an encumbrance on the actions of a resource. */
export interface Lien {
  readonly name?: string;
  readonly parent?: string;
  readonly restrictions?: readonly string[];
  readonly origin?: string;
  readonly createTime?: string;
  readonly reason?: string;
}

/** Response message for Liens.ListLiens. */
export interface ListLiensResponse {
  readonly liens?: readonly Lien[];
  readonly nextPageToken?: string;
}

/** A page of the response from ListProjects. */
export interface ListProjectsResponse {
  readonly projects?: readonly Project[];
  readonly nextPageToken?: string;
}

/** Root node of the resource hierarchy for an entity. */
export interface Organization {
  readonly name?: string;
  readonly displayName?: string;
  readonly owner?: OrganizationOwner;
  readonly creationTime?: string;
  readonly lifecycleState?: "LIFECYCLE_STATE_UNSPECIFIED" | "ACTIVE" | "DELETE_REQUESTED";
}

/** The entity that owns an Organization. */
export interface OrganizationOwner {
  readonly directoryCustomerId?: string;
}

/** The request sent to `SearchOrganizations`. */
export interface SearchOrganizationsRequest {
  readonly pageSize?: number;
  readonly pageToken?: string;
  readonly filter?: string;
}

/** Response returned from `SearchOrganizations`. */
export interface SearchOrganizationsResponse {
  readonly organizations?: readonly Organization[];
  readonly nextPageToken?: string;
}

/** Used in `policy_type` to specify how `boolean_policy` behaves. */
export interface BooleanPolicy {
  readonly enforced?: boolean;
}

/** A `Constraint` that allows or disallows a list of string values. */
export interface ListConstraint {
  readonly suggestedValue?: string;
  readonly supportsUnder?: boolean;
}

/** Ignores policies set above and restores `constraint_default`. */
export interface RestoreDefault {
  readonly restoreDefault?: Record<string, never>;
}

/** Used in `policy_type` to specify how `list_policy` behaves. */
export interface ListPolicy {
  readonly allowedValues?: readonly string[];
  readonly deniedValues?: readonly string[];
  readonly allValues?: "ALL_VALUES_UNSPECIFIED" | "ALLOW" | "DENY";
  readonly inheritFromParent?: boolean;
  readonly suggestedValue?: string;
}

/** Defines a Cloud Organization `Policy`. */
export interface OrgPolicy {
  readonly version?: number;
  readonly updateTime?: string;
  readonly constraint?: string;
  readonly etag?: string;
  readonly listPolicy?: ListPolicy;
  readonly booleanPolicy?: BooleanPolicy;
  readonly restoreDefault?: RestoreDefault;
}

/** A `Constraint` describing how a resource's configuration is restricted. */
export interface Constraint {
  readonly name?: string;
  readonly displayName?: string;
  readonly description?: string;
  readonly constraintDefault?: "CONSTRAINT_DEFAULT_UNSPECIFIED" | "ALLOW" | "DENY";
  readonly listConstraint?: ListConstraint;
  readonly booleanConstraint?: Record<string, never>;
  readonly version?: number;
}

/** The request sent to the ClearOrgPolicy method. */
export interface ClearOrgPolicyRequest {
  readonly constraint?: string;
  readonly etag?: string;
}

/** The request sent to the GetEffectiveOrgPolicy method. */
export interface GetEffectiveOrgPolicyRequest {
  readonly constraint?: string;
}

/** The request sent to the GetOrgPolicy method. */
export interface GetOrgPolicyRequest {
  readonly constraint?: string;
}

/** The request sent to SetOrgPolicyRequest. */
export interface SetOrgPolicyRequest {
  readonly policy?: OrgPolicy;
}

/** The request sent to `ListAvailableOrgPolicyConstraints`. */
export interface ListAvailableOrgPolicyConstraintsRequest {
  readonly pageSize?: number;
  readonly pageToken?: string;
}

/** Response returned from `ListAvailableOrgPolicyConstraints`. */
export interface ListAvailableOrgPolicyConstraintsResponse {
  readonly constraints?: readonly Constraint[];
  readonly nextPageToken?: string;
}

/** The request sent to the ListOrgPolicies method. */
export interface ListOrgPoliciesRequest {
  readonly pageSize?: number;
  readonly pageToken?: string;
}

/** Response returned from the `ListOrgPolicies` method. */
export interface ListOrgPoliciesResponse {
  readonly policies?: readonly OrgPolicy[];
  readonly nextPageToken?: string;
}

/** The `Status` type defines a logical error model. */
export interface Status {
  readonly code?: number;
  readonly message?: string;
  readonly details?: readonly Record<string, unknown>[];
}

/** A long-running operation resulting from a network API call. */
export interface Operation {
  readonly name?: string;
  readonly metadata?: Record<string, unknown>;
  readonly done?: boolean;
  readonly error?: Status;
  readonly response?: Record<string, unknown>;
}

/** A generic empty message. */
export type Empty = Record<string, never>;

/** Constructor options for {@link CloudResourceManagerClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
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
  /** Bearer token sent as `Authorization: Bearer <token>`. */
  accessToken?: string;
  /** Called with the rejected token when the API answers 401 (single-flight). */
  refreshToken?: (rejected: string) => Promise<string>;
}

/** Per-call options. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
  readonly query?: GoogleQuery;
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

const DEFAULT_BASE_URL = "https://cloudresourcemanager.googleapis.com/";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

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

/**
 * Typed client for the Google Cloud Resource Manager API v1.
 *
 * @example
 * const client = new CloudResourceManagerClient({ accessToken });
 * const projects = await client.projectsList();
 */
export class CloudResourceManagerClient {
  readonly baseUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;
  private accessToken: string | undefined;
  private readonly tokens: TokenRefresher | undefined;

  constructor(options: ClientOptions = {}) {
    const base = new URL(options.baseUrl ?? DEFAULT_BASE_URL);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new SecurityError(`Unsupported protocol: ${base.protocol}`);
    }
    if (base.username !== "" || base.password !== "") {
      throw new SecurityError("Credentials in the base URL are not allowed");
    }
    this.baseUrl = base.toString();
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.accessToken = options.accessToken;
    this.tokens =
      options.refreshToken === undefined ? undefined : new TokenRefresher(() => {
        const rejected = this.accessToken ?? "";
        return options.refreshToken === undefined
          ? Promise.resolve(rejected)
          : options.refreshToken(rejected);
      });
  }

  private secrets(): readonly string[] {
    return this.accessToken === undefined ? [] : [this.accessToken];
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, pathParams: Record<string, PathValue> = {}, query?: GoogleQuery): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new SecurityError(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = path.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return sanitizePathParam(value);
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin || url.host !== base.host) {
      throw new SecurityError("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        sanitizeQueryKey(key);
        url.searchParams.set(key, sanitizeQueryValue(key, String(value)));
      }
    }
    return url;
  }

  /** `GET /v1/liens` — list all Liens applied to the `parent` resource. */
  async liensList(query: GoogleQuery = {}, options: RequestOptions = {}): Promise<ListLiensResponse> {
    return this.request<ListLiensResponse>(
      "GET",
      "/v1/liens",
      {},
      { ...query, ...options.query },
      undefined,
      options
    );
  }

  /** `POST /v1/liens` — create a Lien which applies to the `parent` resource. */
  async liensCreate(body: Lien, options: RequestOptions = {}): Promise<Lien> {
    return this.request<Lien>("POST", "/v1/liens", {}, options.query, body, options);
  }

  /** `POST /v1/organizations:search` — search Organization resources. */
  async organizationsSearch(
    body: SearchOrganizationsRequest,
    options: RequestOptions = {}
  ): Promise<SearchOrganizationsResponse> {
    return this.request<SearchOrganizationsResponse>(
      "POST",
      "/v1/organizations:search",
      {},
      options.query,
      body,
      options
    );
  }

  /** `GET /v1/projects` — list Projects visible to the caller. */
  async projectsList(query: GoogleQuery = {}, options: RequestOptions = {}): Promise<ListProjectsResponse> {
    return this.request<ListProjectsResponse>(
      "GET",
      "/v1/projects",
      {},
      { ...query, ...options.query },
      undefined,
      options
    );
  }

  /** `POST /v1/projects` — request that a new Project be created. */
  async projectsCreate(body: Project, options: RequestOptions = {}): Promise<Operation> {
    return this.request<Operation>("POST", "/v1/projects", {}, options.query, body, options);
  }

  /** `DELETE /v1/projects/{projectId}` — mark a Project for deletion. */
  async projectsDelete(projectId: string, options: RequestOptions = {}): Promise<Empty> {
    return this.request<Empty>(
      "DELETE",
      "/v1/projects/{projectId}",
      { projectId },
      options.query,
      undefined,
      options
    );
  }

  /** `GET /v1/projects/{projectId}` — retrieve a Project. */
  async projectsGet(projectId: string, options: RequestOptions = {}): Promise<Project> {
    return this.request<Project>(
      "GET",
      "/v1/projects/{projectId}",
      { projectId },
      options.query,
      undefined,
      options
    );
  }

  /** `PUT /v1/projects/{projectId}` — update the attributes of a Project. */
  async projectsUpdate(projectId: string, body: Project, options: RequestOptions = {}): Promise<Project> {
    return this.request<Project>(
      "PUT",
      "/v1/projects/{projectId}",
      { projectId },
      options.query,
      body,
      options
    );
  }

  /** `POST /v1/projects/{projectId}:getAncestry` — ancestors of a Project. */
  async projectsGetAncestry(
    projectId: string,
    body: GetAncestryRequest = {},
    options: RequestOptions = {}
  ): Promise<GetAncestryResponse> {
    return this.request<GetAncestryResponse>(
      "POST",
      "/v1/projects/{projectId}:getAncestry",
      { projectId },
      options.query,
      body,
      options
    );
  }

  /** `POST /v1/projects/{projectId}:undelete` — restore a DELETE_REQUESTED Project. */
  async projectsUndelete(
    projectId: string,
    body: UndeleteProjectRequest = {},
    options: RequestOptions = {}
  ): Promise<Empty> {
    return this.request<Empty>(
      "POST",
      "/v1/projects/{projectId}:undelete",
      { projectId },
      options.query,
      body,
      options
    );
  }

  /** `POST /v1/projects/{resource}:getIamPolicy` — IAM policy for a Project. */
  async projectsGetIamPolicy(
    resource: string,
    body: GetIamPolicyRequest = {},
    options: RequestOptions = {}
  ): Promise<Policy> {
    return this.request<Policy>(
      "POST",
      "/v1/projects/{resource}:getIamPolicy",
      { resource },
      options.query,
      body,
      options
    );
  }

  /** `POST /v1/projects/{resource}:setIamPolicy` — set the IAM policy of a Project. */
  async projectsSetIamPolicy(
    resource: string,
    body: SetIamPolicyRequest,
    options: RequestOptions = {}
  ): Promise<Policy> {
    return this.request<Policy>(
      "POST",
      "/v1/projects/{resource}:setIamPolicy",
      { resource },
      options.query,
      body,
      options
    );
  }

  /** `POST /v1/projects/{resource}:testIamPermissions` — test caller permissions. */
  async projectsTestIamPermissions(
    resource: string,
    body: TestIamPermissionsRequest,
    options: RequestOptions = {}
  ): Promise<TestIamPermissionsResponse> {
    return this.request<TestIamPermissionsResponse>(
      "POST",
      "/v1/projects/{resource}:testIamPermissions",
      { resource },
      options.query,
      body,
      options
    );
  }

  /** `DELETE /v1/{name}` — delete a Lien by `name`. */
  async liensDelete(name: string, options: RequestOptions = {}): Promise<Empty> {
    return this.request<Empty>("DELETE", "/v1/{name}", { name }, options.query, undefined, options);
  }

  /** `GET /v1/{name}` — fetch an Organization resource. */
  async organizationsGet(name: string, options: RequestOptions = {}): Promise<Organization> {
    return this.request<Organization>("GET", "/v1/{name}", { name }, options.query, undefined, options);
  }

  /** `POST /v1/{resource}:clearOrgPolicy` — clear a `Policy` from a resource. */
  async projectsClearOrgPolicy(
    resource: string,
    body: ClearOrgPolicyRequest,
    options: RequestOptions = {}
  ): Promise<Empty> {
    return this.request<Empty>(
      "POST",
      "/v1/{resource}:clearOrgPolicy",
      { resource },
      options.query,
      body,
      options
    );
  }

  /** `POST /v1/{resource}:getEffectiveOrgPolicy` — effective merged `Policy`. */
  async projectsGetEffectiveOrgPolicy(
    resource: string,
    body: GetEffectiveOrgPolicyRequest = {},
    options: RequestOptions = {}
  ): Promise<OrgPolicy> {
    return this.request<OrgPolicy>(
      "POST",
      "/v1/{resource}:getEffectiveOrgPolicy",
      { resource },
      options.query,
      body,
      options
    );
  }

  /** `POST /v1/{resource}:getIamPolicy` — access control policy for an Organization. */
  async organizationsGetIamPolicy(
    resource: string,
    body: GetIamPolicyRequest = {},
    options: RequestOptions = {}
  ): Promise<Policy> {
    return this.request<Policy>(
      "POST",
      "/v1/{resource}:getIamPolicy",
      { resource },
      options.query,
      body,
      options
    );
  }

  /** `POST /v1/{resource}:getOrgPolicy` — get a `Policy` on a resource. */
  async projectsGetOrgPolicy(
    resource: string,
    body: GetOrgPolicyRequest,
    options: RequestOptions = {}
  ): Promise<OrgPolicy> {
    return this.request<OrgPolicy>(
      "POST",
      "/v1/{resource}:getOrgPolicy",
      { resource },
      options.query,
      body,
      options
    );
  }

  /** `POST /v1/{resource}:listAvailableOrgPolicyConstraints` — settable `Constraints`. */
  async projectsListAvailableOrgPolicyConstraints(
    resource: string,
    body: ListAvailableOrgPolicyConstraintsRequest = {},
    options: RequestOptions = {}
  ): Promise<ListAvailableOrgPolicyConstraintsResponse> {
    return this.request<ListAvailableOrgPolicyConstraintsResponse>(
      "POST",
      "/v1/{resource}:listAvailableOrgPolicyConstraints",
      { resource },
      options.query,
      body,
      options
    );
  }

  /** `POST /v1/{resource}:listOrgPolicies` — all `Policies` set for a resource. */
  async projectsListOrgPolicies(
    resource: string,
    body: ListOrgPoliciesRequest = {},
    options: RequestOptions = {}
  ): Promise<ListOrgPoliciesResponse> {
    return this.request<ListOrgPoliciesResponse>(
      "POST",
      "/v1/{resource}:listOrgPolicies",
      { resource },
      options.query,
      body,
      options
    );
  }

  /** `POST /v1/{resource}:setIamPolicy` — set the policy of an Organization. */
  async organizationsSetIamPolicy(
    resource: string,
    body: SetIamPolicyRequest,
    options: RequestOptions = {}
  ): Promise<Policy> {
    return this.request<Policy>(
      "POST",
      "/v1/{resource}:setIamPolicy",
      { resource },
      options.query,
      body,
      options
    );
  }

  /** `POST /v1/{resource}:setOrgPolicy` — update the `Policy` on a resource. */
  async projectsSetOrgPolicy(
    resource: string,
    body: SetOrgPolicyRequest,
    options: RequestOptions = {}
  ): Promise<OrgPolicy> {
    return this.request<OrgPolicy>(
      "POST",
      "/v1/{resource}:setOrgPolicy",
      { resource },
      options.query,
      body,
      options
    );
  }

  /** `POST /v1/{resource}:testIamPermissions` — permissions on an Organization. */
  async organizationsTestIamPermissions(
    resource: string,
    body: TestIamPermissionsRequest,
    options: RequestOptions = {}
  ): Promise<TestIamPermissionsResponse> {
    return this.request<TestIamPermissionsResponse>(
      "POST",
      "/v1/{resource}:testIamPermissions",
      { resource },
      options.query,
      body,
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    pathParams: Record<string, PathValue>,
    query: GoogleQuery | undefined,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, pathParams, query);
    let payload: string | undefined;
    if (body !== undefined) {
      assertSafeJson(body);
      payload = JSON.stringify(body);
    }
    let lastError: unknown = null;
    const started = this.accessToken;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(sanitizeHeaderName(key), sanitizeHeaderValue(value));
        }
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        headers.set("Accept", "application/json");
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = payload;
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();

        if (response.status === 401 && this.tokens !== undefined && this.accessToken === started) {
          this.accessToken = await this.tokens.get(true);
          lastError = new ApiError(`HTTP 401 for ${method} ${path}`, 401, undefined);
          continue;
        }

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
        throw redactError(error, this.secrets());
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

/** Convenience factory mirroring `new CloudResourceManagerClient(options)`. */
export function createClient(options: ClientOptions = {}): CloudResourceManagerClient {
  return new CloudResourceManagerClient(options);
}

export { SecurityError, TokenRefresher, redactSecrets } from "./security";
export {
  assertSafeJson,
  isForbiddenKey,
  redactError,
  redactValue,
  sanitizeHeaderName,
  sanitizeHeaderValue,
  sanitizePathParam,
  sanitizeQueryKey,
  sanitizeQueryValue,
} from "./security";
import {
  SecurityError,
  TokenRefresher,
  assertSafeJson,
  redactError,
  sanitizeHeaderName,
  sanitizeHeaderValue,
  sanitizePathParam,
  sanitizeQueryKey,
  sanitizeQueryValue,
} from "./security";
