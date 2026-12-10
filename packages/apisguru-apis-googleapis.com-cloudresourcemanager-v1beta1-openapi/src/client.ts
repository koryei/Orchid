/**
 * Zero-dependency TypeScript SDK for the Google Cloud Resource Manager API
 * (`cloudresourcemanager.googleapis.com`, v1beta1).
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
  { method: "GET", path: "/v1beta1/organizations", operationId: "cloudresourcemanager.organizations.list" },
  { method: "GET", path: "/v1beta1/projects", operationId: "cloudresourcemanager.projects.list" },
  { method: "POST", path: "/v1beta1/projects", operationId: "cloudresourcemanager.projects.create" },
  { method: "DELETE", path: "/v1beta1/projects/{projectId}", operationId: "cloudresourcemanager.projects.delete" },
  { method: "GET", path: "/v1beta1/projects/{projectId}", operationId: "cloudresourcemanager.projects.get" },
  { method: "PUT", path: "/v1beta1/projects/{projectId}", operationId: "cloudresourcemanager.projects.update" },
  { method: "POST", path: "/v1beta1/projects/{projectId}:getAncestry", operationId: "cloudresourcemanager.projects.getAncestry" },
  { method: "POST", path: "/v1beta1/projects/{projectId}:undelete", operationId: "cloudresourcemanager.projects.undelete" },
  { method: "POST", path: "/v1beta1/projects/{resource}:getIamPolicy", operationId: "cloudresourcemanager.projects.getIamPolicy" },
  { method: "POST", path: "/v1beta1/projects/{resource}:setIamPolicy", operationId: "cloudresourcemanager.projects.setIamPolicy" },
  { method: "POST", path: "/v1beta1/projects/{resource}:testIamPermissions", operationId: "cloudresourcemanager.projects.testIamPermissions" },
  { method: "GET", path: "/v1beta1/{name}", operationId: "cloudresourcemanager.organizations.get" },
  { method: "PUT", path: "/v1beta1/{name}", operationId: "cloudresourcemanager.organizations.update" },
  { method: "POST", path: "/v1beta1/{resource}:getIamPolicy", operationId: "cloudresourcemanager.organizations.getIamPolicy" },
  { method: "POST", path: "/v1beta1/{resource}:setIamPolicy", operationId: "cloudresourcemanager.organizations.setIamPolicy" },
  { method: "POST", path: "/v1beta1/{resource}:testIamPermissions", operationId: "cloudresourcemanager.organizations.testIamPermissions" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number;

/** Arbitrary JSON payload accepted as a request body. */
export type JsonBody = Record<string, unknown>;

/** A resource identifier (project, folder or organization). */
export interface ResourceId {
  readonly id?: string;
  readonly type?: string;
}

/** An Organization resource. */
export interface Organization {
  readonly creationTime?: string;
  readonly displayName?: string;
  readonly lifecycleState?: string;
  readonly name?: string;
  readonly organizationId?: string;
  readonly owner?: { readonly directoryCustomerId?: string };
}

/** A Project resource. */
export interface Project {
  readonly createTime?: string;
  readonly labels?: Record<string, string>;
  readonly lifecycleState?: string;
  readonly name?: string;
  readonly parent?: ResourceId;
  readonly projectId?: string;
  readonly projectNumber?: string;
}

/** A page of Organizations. */
export interface ListOrganizationsResponse {
  readonly nextPageToken?: string;
  readonly organizations?: readonly Organization[];
}

/** A page of Projects. */
export interface ListProjectsResponse {
  readonly nextPageToken?: string;
  readonly projects?: readonly Project[];
}

/** Ancestor chain of a project. */
export interface GetAncestryResponse {
  readonly ancestor?: readonly { readonly resourceId?: ResourceId }[];
}

/** IAM policy document. */
export interface Policy {
  readonly auditConfigs?: readonly Record<string, unknown>[];
  readonly bindings?: readonly Record<string, unknown>[];
  readonly etag?: string;
  readonly version?: number;
}

/** Result of a permission probe. */
export interface TestIamPermissionsResponse {
  readonly permissions?: readonly string[];
}

/** Generic empty message. */
export interface Empty {}

/** Constructor options for {@link CloudResourceManagerClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Bearer token attached as `Authorization` header. */
  accessToken?: string;
  /** API key attached as the `key` query parameter. */
  apiKey?: string;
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

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Query parameters shared by every operation of the API. */
export interface CommonQuery {
  dollarXgafv?: string;
  alt?: string;
  callback?: string;
  fields?: string;
  prettyPrint?: boolean;
  quotaUser?: string;
  uploadType?: string;
  uploadProtocol?: string;
}

/** Query parameters for the Organization listing. */
export interface ListOrganizationsQuery extends CommonQuery {
  filter?: string;
  pageSize?: number;
  pageToken?: string;
}

/** Query parameters for the Project listing. */
export interface ListProjectsQuery extends CommonQuery {
  filter?: string;
  pageSize?: number;
  pageToken?: string;
}

/** Query parameters for project creation. */
export interface CreateProjectQuery extends CommonQuery {
  useLegacyStack?: boolean;
}

/** Query parameters for the Organization lookup. */
export interface GetOrganizationQuery extends CommonQuery {
  organizationId?: string;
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
const COMMON_PARAM_KEYS: Readonly<Record<keyof CommonQuery, string>> = {
  dollarXgafv: "$.xgafv",
  alt: "alt",
  callback: "callback",
  fields: "fields",
  prettyPrint: "prettyPrint",
  quotaUser: "quotaUser",
  uploadType: "uploadType",
  uploadProtocol: "upload_protocol",
};

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(value: PathValue): string {
  const raw = String(value).trim();
  if (raw.length === 0) {
    throw new Error("Empty path parameter");
  }
  if (/[\r\n\u0000]/.test(raw) || raw.includes("\\") || raw.split("/").includes("..")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

function toQueryPairs(query: Record<string, QueryValue>): [string, string][] {
  const pairs: [string, string][] = [];
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null || value === "") continue;
    pairs.push([key, String(value)]);
  }
  return pairs;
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

/** Convert a typed common-query object into raw query parameters. */
export function toCommonQuery(query: CommonQuery): Record<string, QueryValue> {
  const out: Record<string, QueryValue> = {};
  for (const [key, raw] of Object.entries(query)) {
    const mapped = COMMON_PARAM_KEYS[key as keyof CommonQuery];
    out[mapped ?? key] = raw as QueryValue;
  }
  return out;
}

/**
 * Typed client for the Google Cloud Resource Manager v1beta1 API.
 *
 * @example
 * const client = new CloudResourceManagerClient({ accessToken: "ya29..." });
 * const projects = await client.listProjects();
 */
export class CloudResourceManagerClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly apiKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
    this.apiKey = options.apiKey;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(
    path: string,
    pathParams: Record<string, PathValue> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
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
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of toQueryPairs(query)) {
      url.searchParams.set(key, value);
    }
    if (this.apiKey !== undefined) {
      url.searchParams.set("key", this.apiKey);
    }
    return url;
  }

  /** Send a request to an arbitrary endpoint of the API. */
  async request<T>(
    method: string,
    path: string,
    pathParams: Record<string, PathValue> = {},
    query: Record<string, QueryValue> = {},
    body?: unknown,
    options: RequestOptions = {}
  ): Promise<T> {
    const url = this.buildUrl(path, pathParams, query);
    const upperMethod = method.toUpperCase();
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
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        let payload: string | undefined;
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, {
          method: upperMethod,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${upperMethod} ${path}`, response.status, parsed);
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
    throw new Error(`Request failed: ${upperMethod} ${path}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }

  /** `GET /v1beta1/organizations` — list visible Organizations. */
  async listOrganizations(
    query: ListOrganizationsQuery = {},
    options: RequestOptions = {}
  ): Promise<ListOrganizationsResponse> {
    return this.request<ListOrganizationsResponse>(
      "GET",
      "/v1beta1/organizations",
      {},
      toCommonQuery(query),
      undefined,
      options
    );
  }

  /** `GET /v1beta1/projects` — list Projects visible to the caller. */
  async listProjects(
    query: ListProjectsQuery = {},
    options: RequestOptions = {}
  ): Promise<ListProjectsResponse> {
    return this.request<ListProjectsResponse>(
      "GET",
      "/v1beta1/projects",
      {},
      toCommonQuery(query),
      undefined,
      options
    );
  }

  /** `POST /v1beta1/projects` — create a Project. */
  async createProject(
    body: Project,
    query: CreateProjectQuery = {},
    options: RequestOptions = {}
  ): Promise<Project> {
    return this.request<Project>("POST", "/v1beta1/projects", {}, toCommonQuery(query), body, options);
  }

  /** `DELETE /v1beta1/projects/{projectId}` — mark a Project for deletion. */
  async deleteProject(
    projectId: string,
    query: CommonQuery = {},
    options: RequestOptions = {}
  ): Promise<Empty> {
    return this.request<Empty>(
      "DELETE",
      "/v1beta1/projects/{projectId}",
      { projectId },
      toCommonQuery(query),
      undefined,
      options
    );
  }

  /** `GET /v1beta1/projects/{projectId}` — fetch a Project. */
  async getProject(
    projectId: string,
    query: CommonQuery = {},
    options: RequestOptions = {}
  ): Promise<Project> {
    return this.request<Project>(
      "GET",
      "/v1beta1/projects/{projectId}",
      { projectId },
      toCommonQuery(query),
      undefined,
      options
    );
  }

  /** `PUT /v1beta1/projects/{projectId}` — update a Project. */
  async updateProject(
    projectId: string,
    body: Project,
    query: CommonQuery = {},
    options: RequestOptions = {}
  ): Promise<Project> {
    return this.request<Project>(
      "PUT",
      "/v1beta1/projects/{projectId}",
      { projectId },
      toCommonQuery(query),
      body,
      options
    );
  }

  /** `POST /v1beta1/projects/{projectId}:getAncestry` — ancestor chain of a Project. */
  async getProjectAncestry(
    projectId: string,
    body: JsonBody = {},
    query: CommonQuery = {},
    options: RequestOptions = {}
  ): Promise<GetAncestryResponse> {
    return this.request<GetAncestryResponse>(
      "POST",
      "/v1beta1/projects/{projectId}:getAncestry",
      { projectId },
      toCommonQuery(query),
      body,
      options
    );
  }

  /** `POST /v1beta1/projects/{projectId}:undelete` — restore a Project. */
  async undeleteProject(
    projectId: string,
    body: JsonBody = {},
    query: CommonQuery = {},
    options: RequestOptions = {}
  ): Promise<Empty> {
    return this.request<Empty>(
      "POST",
      "/v1beta1/projects/{projectId}:undelete",
      { projectId },
      toCommonQuery(query),
      body,
      options
    );
  }

  /** `POST /v1beta1/projects/{resource}:getIamPolicy` — read a Project IAM policy. */
  async getProjectIamPolicy(
    resource: string,
    body: JsonBody = {},
    query: CommonQuery = {},
    options: RequestOptions = {}
  ): Promise<Policy> {
    return this.request<Policy>(
      "POST",
      "/v1beta1/projects/{resource}:getIamPolicy",
      { resource },
      toCommonQuery(query),
      body,
      options
    );
  }

  /** `POST /v1beta1/projects/{resource}:setIamPolicy` — replace a Project IAM policy. */
  async setProjectIamPolicy(
    resource: string,
    body: JsonBody,
    query: CommonQuery = {},
    options: RequestOptions = {}
  ): Promise<Policy> {
    return this.request<Policy>(
      "POST",
      "/v1beta1/projects/{resource}:setIamPolicy",
      { resource },
      toCommonQuery(query),
      body,
      options
    );
  }

  /** `POST /v1beta1/projects/{resource}:testIamPermissions` — probe Project permissions. */
  async testProjectIamPermissions(
    resource: string,
    body: JsonBody,
    query: CommonQuery = {},
    options: RequestOptions = {}
  ): Promise<TestIamPermissionsResponse> {
    return this.request<TestIamPermissionsResponse>(
      "POST",
      "/v1beta1/projects/{resource}:testIamPermissions",
      { resource },
      toCommonQuery(query),
      body,
      options
    );
  }

  /** `GET /v1beta1/{name}` — fetch an Organization by resource name. */
  async getOrganization(
    name: string,
    query: GetOrganizationQuery = {},
    options: RequestOptions = {}
  ): Promise<Organization> {
    return this.request<Organization>(
      "GET",
      "/v1beta1/{name}",
      { name },
      toCommonQuery(query),
      undefined,
      options
    );
  }

  /** `PUT /v1beta1/{name}` — update an Organization. */
  async updateOrganization(
    name: string,
    body: Organization,
    query: CommonQuery = {},
    options: RequestOptions = {}
  ): Promise<Organization> {
    return this.request<Organization>(
      "PUT",
      "/v1beta1/{name}",
      { name },
      toCommonQuery(query),
      body,
      options
    );
  }

  /** `POST /v1beta1/{resource}:getIamPolicy` — read an Organization IAM policy. */
  async getOrganizationIamPolicy(
    resource: string,
    body: JsonBody = {},
    query: CommonQuery = {},
    options: RequestOptions = {}
  ): Promise<Policy> {
    return this.request<Policy>(
      "POST",
      "/v1beta1/{resource}:getIamPolicy",
      { resource },
      toCommonQuery(query),
      body,
      options
    );
  }

  /** `POST /v1beta1/{resource}:setIamPolicy` — replace an Organization IAM policy. */
  async setOrganizationIamPolicy(
    resource: string,
    body: JsonBody,
    query: CommonQuery = {},
    options: RequestOptions = {}
  ): Promise<Policy> {
    return this.request<Policy>(
      "POST",
      "/v1beta1/{resource}:setIamPolicy",
      { resource },
      toCommonQuery(query),
      body,
      options
    );
  }

  /** `POST /v1beta1/{resource}:testIamPermissions` — probe Organization permissions. */
  async testOrganizationIamPermissions(
    resource: string,
    body: JsonBody,
    query: CommonQuery = {},
    options: RequestOptions = {}
  ): Promise<TestIamPermissionsResponse> {
    return this.request<TestIamPermissionsResponse>(
      "POST",
      "/v1beta1/{resource}:testIamPermissions",
      { resource },
      toCommonQuery(query),
      body,
      options
    );
  }
}

/** Convenience factory mirroring `new CloudResourceManagerClient(options)`. */
export function createClient(options: ClientOptions = {}): CloudResourceManagerClient {
  return new CloudResourceManagerClient(options);
}
