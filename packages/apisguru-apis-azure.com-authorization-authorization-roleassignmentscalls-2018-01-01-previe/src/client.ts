/**
 * Zero-dependency TypeScript SDK for the Azure Authorization role assignments
 * API (`apisguru-apis-azure.com-authorization-authorization-roleassignmentscalls-2018-01-01-previe`).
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
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Authorization/roleAssignments",
    operationId: "RoleAssignments_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Authorization/roleAssignments",
    operationId: "RoleAssignments_ListForResourceGroup",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}/providers/Microsoft.Authorization/roleAssignments",
    operationId: "RoleAssignments_ListForResource",
  },
  { method: "DELETE", path: "/{roleId}", operationId: "RoleAssignments_DeleteById" },
  { method: "GET", path: "/{roleId}", operationId: "RoleAssignments_GetById" },
  { method: "PUT", path: "/{roleId}", operationId: "RoleAssignments_CreateById" },
  {
    method: "GET",
    path: "/{scope}/providers/Microsoft.Authorization/roleAssignments",
    operationId: "RoleAssignments_ListForScope",
  },
  {
    method: "DELETE",
    path: "/{scope}/providers/Microsoft.Authorization/roleAssignments/{roleAssignmentName}",
    operationId: "RoleAssignments_Delete",
  },
  {
    method: "GET",
    path: "/{scope}/providers/Microsoft.Authorization/roleAssignments/{roleAssignmentName}",
    operationId: "RoleAssignments_Get",
  },
  {
    method: "PUT",
    path: "/{scope}/providers/Microsoft.Authorization/roleAssignments/{roleAssignmentName}",
    operationId: "RoleAssignments_Create",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Role assignment properties used when creating an assignment. */
export interface RoleAssignmentProperties {
  readonly canDelegate?: boolean;
  readonly principalId: string;
  readonly roleDefinitionId: string;
}

/** Role assignment properties as returned by the service. */
export interface RoleAssignmentPropertiesWithScope {
  readonly canDelegate?: boolean;
  readonly principalId?: string;
  readonly roleDefinitionId?: string;
  readonly scope?: string;
}

/** Body accepted by the create operations. */
export interface RoleAssignmentCreateParameters {
  readonly properties: RoleAssignmentProperties;
}

/** Role Assignments resource. */
export interface RoleAssignment {
  readonly id?: string;
  readonly name?: string;
  readonly properties?: RoleAssignmentPropertiesWithScope;
  readonly type?: string;
}

/** Role assignment list operation result. */
export interface RoleAssignmentListResult {
  readonly nextLink?: string;
  readonly value?: readonly RoleAssignment[];
}

/** Role Assignments filter. */
export interface RoleAssignmentFilter {
  readonly canDelegate?: boolean;
  readonly principalId?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter (defaults to the spec version). */
  apiVersion?: string;
  /** Bearer token sent as an `Authorization` header. */
  accessToken?: string;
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

/** Options accepted by the subscription-scoped list operation. */
export interface ListRoleAssignmentsParams {
  subscriptionId: string;
  filter?: string;
  apiVersion?: string;
}

/** Options accepted by the resource-group-scoped list operation. */
export interface ListRoleAssignmentsForResourceGroupParams {
  subscriptionId: string;
  resourceGroupName: string;
  filter?: string;
  apiVersion?: string;
}

/** Options accepted by the resource-scoped list operation. */
export interface ListRoleAssignmentsForResourceParams {
  subscriptionId: string;
  resourceGroupName: string;
  resourceProviderNamespace: string;
  parentResourcePath: string;
  resourceType: string;
  resourceName: string;
  filter?: string;
  apiVersion?: string;
}

/** Options accepted by the scope-scoped list operation. */
export interface ListRoleAssignmentsForScopeParams {
  scope: string;
  filter?: string;
  apiVersion?: string;
}

/** Options accepted by the operations keyed by a full role assignment ID. */
export interface RoleAssignmentIdParams {
  roleId: string;
  apiVersion?: string;
}

/** Options accepted by the operations keyed by scope and assignment name. */
export interface RoleAssignmentParams {
  scope: string;
  roleAssignmentName: string;
  apiVersion?: string;
}

/** Options accepted by the create operations. */
export interface CreateRoleAssignmentByIdParams extends RoleAssignmentIdParams {
  body: RoleAssignmentCreateParameters;
}

/** Options accepted by the scope-scoped create operation. */
export interface CreateRoleAssignmentParams extends RoleAssignmentParams {
  body: RoleAssignmentCreateParameters;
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

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2018-01-01-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

const SUBSCRIPTION_ROLE_ASSIGNMENTS = "/subscriptions/{subscriptionId}/providers/Microsoft.Authorization/roleAssignments";
const RESOURCE_GROUP_ROLE_ASSIGNMENTS =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Authorization/roleAssignments";
const RESOURCE_ROLE_ASSIGNMENTS =
  "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}" +
  "/{parentResourcePath}/{resourceType}/{resourceName}/providers/Microsoft.Authorization/roleAssignments";
const ROLE_ID_PATH = "/{roleId}";
const SCOPE_ROLE_ASSIGNMENTS = "/{scope}/providers/Microsoft.Authorization/roleAssignments";
const SCOPE_ROLE_ASSIGNMENT = "/{scope}/providers/Microsoft.Authorization/roleAssignments/{roleAssignmentName}";

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeSegment(value: string, label: string): string {
  if (value.length === 0) {
    throw new Error(`Missing required path parameter: ${label}`);
  }
  return encodeURIComponent(value);
}

/**
 * Validate a path value the OpenAPI document marks as `x-ms-skip-url-encoding`
 * (the value is an ARM resource path and must keep its slashes).
 */
function rawSegment(value: string, label: string): string {
  if (value.length === 0) {
    throw new Error(`Missing required path parameter: ${label}`);
  }
  if (/[\u0000-\u001f\u007f]/.test(value)) {
    throw new Error(`Invalid control character in path parameter: ${label}`);
  }
  if (value.includes("?") || value.includes("#")) {
    throw new Error(`Invalid character in path parameter: ${label}`);
  }
  const segments = value.split(/[/\\]/);
  if (segments.some((segment) => segment === ".." || segment === ".")) {
    throw new Error(`Path traversal rejected in path parameter: ${label}`);
  }
  return segments.filter((segment) => segment.length > 0).join("/");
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

/**
 * Typed client for the Azure Authorization role assignments API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const page = await client.listRoleAssignments({ subscriptionId: "sub" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Authorization/roleAssignments`. */
  async listRoleAssignments(
    params: ListRoleAssignmentsParams,
    options: RequestOptions = {}
  ): Promise<RoleAssignmentListResult> {
    const path = `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}/providers/Microsoft.Authorization/roleAssignments`;
    return this.request<RoleAssignmentListResult>("GET", path, this.query(params), undefined, options);
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Authorization/roleAssignments`. */
  async listRoleAssignmentsForResourceGroup(
    params: ListRoleAssignmentsForResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<RoleAssignmentListResult> {
    const path =
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      `/resourceGroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}` +
      "/providers/Microsoft.Authorization/roleAssignments";
    return this.request<RoleAssignmentListResult>("GET", path, this.query(params), undefined, options);
  }

  /** `GET /subscriptions/{subscriptionId}/resourcegroups/.../providers/Microsoft.Authorization/roleAssignments`. */
  async listRoleAssignmentsForResource(
    params: ListRoleAssignmentsForResourceParams,
    options: RequestOptions = {}
  ): Promise<RoleAssignmentListResult> {
    const path =
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      `/resourcegroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}` +
      `/providers/${encodeSegment(params.resourceProviderNamespace, "resourceProviderNamespace")}` +
      `/${rawSegment(params.parentResourcePath, "parentResourcePath")}` +
      `/${rawSegment(params.resourceType, "resourceType")}` +
      `/${encodeSegment(params.resourceName, "resourceName")}` +
      "/providers/Microsoft.Authorization/roleAssignments";
    return this.request<RoleAssignmentListResult>("GET", path, this.query(params), undefined, options);
  }

  /** `GET /{scope}/providers/Microsoft.Authorization/roleAssignments`. */
  async listRoleAssignmentsForScope(
    params: ListRoleAssignmentsForScopeParams,
    options: RequestOptions = {}
  ): Promise<RoleAssignmentListResult> {
    const path = `/${rawSegment(params.scope, "scope")}/providers/Microsoft.Authorization/roleAssignments`;
    return this.request<RoleAssignmentListResult>("GET", path, this.query(params), undefined, options);
  }

  /** `DELETE /{roleId}`. */
  async deleteRoleAssignmentById(
    params: RoleAssignmentIdParams,
    options: RequestOptions = {}
  ): Promise<RoleAssignment | undefined> {
    return this.request<RoleAssignment | undefined>(
      "DELETE",
      this.roleIdPath(params.roleId),
      this.query(params),
      undefined,
      options
    );
  }

  /** `GET /{roleId}`. */
  async getRoleAssignmentById(
    params: RoleAssignmentIdParams,
    options: RequestOptions = {}
  ): Promise<RoleAssignment> {
    return this.request<RoleAssignment>("GET", this.roleIdPath(params.roleId), this.query(params), undefined, options);
  }

  /** `PUT /{roleId}`. */
  async createRoleAssignmentById(
    params: CreateRoleAssignmentByIdParams,
    options: RequestOptions = {}
  ): Promise<RoleAssignment> {
    return this.request<RoleAssignment>(
      "PUT",
      this.roleIdPath(params.roleId),
      this.query(params),
      params.body,
      options
    );
  }

  /** `DELETE /{scope}/providers/Microsoft.Authorization/roleAssignments/{roleAssignmentName}`. */
  async deleteRoleAssignment(
    params: RoleAssignmentParams,
    options: RequestOptions = {}
  ): Promise<RoleAssignment | undefined> {
    return this.request<RoleAssignment | undefined>(
      "DELETE",
      this.assignmentPath(params),
      this.query(params),
      undefined,
      options
    );
  }

  /** `GET /{scope}/providers/Microsoft.Authorization/roleAssignments/{roleAssignmentName}`. */
  async getRoleAssignment(
    params: RoleAssignmentParams,
    options: RequestOptions = {}
  ): Promise<RoleAssignment> {
    return this.request<RoleAssignment>("GET", this.assignmentPath(params), this.query(params), undefined, options);
  }

  /** `PUT /{scope}/providers/Microsoft.Authorization/roleAssignments/{roleAssignmentName}`. */
  async createRoleAssignment(
    params: CreateRoleAssignmentParams,
    options: RequestOptions = {}
  ): Promise<RoleAssignment> {
    return this.request<RoleAssignment>(
      "PUT",
      this.assignmentPath(params),
      this.query(params),
      params.body,
      options
    );
  }

  private query(params: { filter?: string; apiVersion?: string }): Record<string, QueryValue> {
    return { "$filter": params.filter, "api-version": params.apiVersion ?? this.apiVersion };
  }

  private roleIdPath(roleId: string): string {
    return `/${rawSegment(roleId, "roleId")}`;
  }

  private assignmentPath(params: RoleAssignmentParams): string {
    return (
      `/${rawSegment(params.scope, "scope")}/providers/Microsoft.Authorization/roleAssignments` +
      `/${encodeSegment(params.roleAssignmentName, "roleAssignmentName")}`
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);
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

/** Path templates of every operation, for tooling that needs the raw OpenAPI paths. */
export const ENDPOINT_PATHS = {
  subscriptionRoleAssignments: SUBSCRIPTION_ROLE_ASSIGNMENTS,
  resourceGroupRoleAssignments: RESOURCE_GROUP_ROLE_ASSIGNMENTS,
  resourceRoleAssignments: RESOURCE_ROLE_ASSIGNMENTS,
  roleId: ROLE_ID_PATH,
  scopeRoleAssignments: SCOPE_ROLE_ASSIGNMENTS,
  scopeRoleAssignment: SCOPE_ROLE_ASSIGNMENT,
} as const;
