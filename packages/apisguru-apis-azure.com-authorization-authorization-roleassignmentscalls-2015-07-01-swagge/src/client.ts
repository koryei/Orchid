/**
 * Zero-dependency TypeScript SDK for the Azure Authorization Management
 * Role Assignments API
 * (`apisguru-apis-azure.com-authorization-authorization-roleassignmentscalls-2015-07-01-swagge`).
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
  {
    method: "DELETE",
    path: "/{roleAssignmentId}",
    operationId: "RoleAssignments_DeleteById",
  },
  {
    method: "GET",
    path: "/{roleAssignmentId}",
    operationId: "RoleAssignments_GetById",
  },
  {
    method: "PUT",
    path: "/{roleAssignmentId}",
    operationId: "RoleAssignments_CreateById",
  },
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

/** Role assignment properties, including the scope the assignment applies to. */
export interface RoleAssignmentPropertiesWithScope {
  /** The scope of the role assignment. */
  readonly scope?: string;
  /** The role definition ID used in the role assignment. */
  readonly roleDefinitionId?: string;
  /** The principal ID of the assignment (user, service principal or security group). */
  readonly principalId?: string;
}

/** A role assignment as returned by the service. */
export interface RoleAssignment {
  /** The role assignment ID. */
  readonly id?: string;
  /** The role assignment name. */
  readonly name?: string;
  /** The role assignment type. */
  readonly type?: string;
  readonly properties?: RoleAssignmentPropertiesWithScope;
}

/** Paged role assignment list result. */
export interface RoleAssignmentListResult {
  /** The URL to use for getting the next set of results. */
  readonly nextLink?: string;
  /** Role assignment list. */
  readonly value?: readonly RoleAssignment[];
}

/** Role assignment properties supplied when creating an assignment. */
export interface RoleAssignmentProperties {
  /** The role definition ID used in the role assignment. */
  readonly roleDefinitionId: string;
  /** The principal ID assigned to the role. */
  readonly principalId: string;
}

/** Request body for role assignment creation. */
export interface RoleAssignmentCreateParameters {
  readonly properties: RoleAssignmentProperties;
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

/** Options accepted by `RoleAssignments_List` and `RoleAssignments_ListForResourceGroup`. */
export interface ListParams {
  subscriptionId: string;
  /** OData filter, e.g. `atScope()` or `principalId eq {id}`. */
  filter?: string;
  apiVersion?: string;
}

/** Options accepted by `RoleAssignments_ListForResource`. */
export interface ListForResourceParams {
  subscriptionId: string;
  resourceGroupName: string;
  resourceProviderNamespace: string;
  parentResourcePath: string;
  resourceType: string;
  resourceName: string;
  filter?: string;
  apiVersion?: string;
}

/** Options accepted by the operations keyed on a fully qualified assignment ID. */
export interface RoleAssignmentIdParams {
  roleAssignmentId: string;
  apiVersion?: string;
}

/** Options accepted by `RoleAssignments_ListForScope`. */
export interface ListForScopeParams {
  scope: string;
  filter?: string;
  apiVersion?: string;
}

/** Options accepted by the operations keyed on a scope and assignment name. */
export interface RoleAssignmentNameParams {
  scope: string;
  roleAssignmentName: string;
  apiVersion?: string;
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
const DEFAULT_API_VERSION = "2015-07-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/**
 * Encode a path parameter.
 *
 * `raw` segments (OpenAPI `x-ms-skip-url-encoding`) keep their `/` separators
 * because the service expects a full resource path there, but `.` and `..`
 * segments are rejected to block path traversal.
 */
function encodeSegment(value: string, label: string, raw = false): string {
  if (value.length === 0) {
    throw new Error(`Missing required path parameter: ${label}`);
  }
  if (!raw) {
    return encodeURIComponent(value);
  }
  if (value.split("/").some((segment) => segment === "." || segment === "..")) {
    throw new Error(`Path traversal rejected in ${label}`);
  }
  return value
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");
}

/** Encode a raw ARM scope, normalising the leading slash. */
function encodeScope(scope: string): string {
  const encoded = encodeSegment(scope, "scope", true);
  return encoded.startsWith("/") ? encoded : `/${encoded}`;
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
 * Typed client for the Azure Authorization Role Assignments API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const page = await client.list({ subscriptionId: "0000" });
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
  async list(params: ListParams, options: RequestOptions = {}): Promise<RoleAssignmentListResult> {
    const path =
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      "/providers/Microsoft.Authorization/roleAssignments";
    return this.request<RoleAssignmentListResult>(
      "GET",
      path,
      { $filter: params.filter, "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /**
   * `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Authorization/roleAssignments`.
   */
  async listForResourceGroup(
    params: ListParams & { resourceGroupName: string },
    options: RequestOptions = {}
  ): Promise<RoleAssignmentListResult> {
    const path =
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      `/resourceGroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}` +
      "/providers/Microsoft.Authorization/roleAssignments";
    return this.request<RoleAssignmentListResult>(
      "GET",
      path,
      { $filter: params.filter, "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /**
   * `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}/providers/Microsoft.Authorization/roleAssignments`.
   */
  async listForResource(
    params: ListForResourceParams,
    options: RequestOptions = {}
  ): Promise<RoleAssignmentListResult> {
    const path =
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      `/resourcegroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}` +
      `/providers/${encodeSegment(params.resourceProviderNamespace, "resourceProviderNamespace")}` +
      `/${encodeSegment(params.parentResourcePath, "parentResourcePath", true)}` +
      `/${encodeSegment(params.resourceType, "resourceType", true)}` +
      `/${encodeSegment(params.resourceName, "resourceName")}` +
      "/providers/Microsoft.Authorization/roleAssignments";
    return this.request<RoleAssignmentListResult>(
      "GET",
      path,
      { $filter: params.filter, "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET /{roleAssignmentId}` — get a role assignment by its fully qualified ID. */
  async getById(params: RoleAssignmentIdParams, options: RequestOptions = {}): Promise<RoleAssignment> {
    return this.request<RoleAssignment>(
      "GET",
      this.assignmentIdPath(params.roleAssignmentId),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PUT /{roleAssignmentId}` — create a role assignment by its fully qualified ID. */
  async createById(
    params: RoleAssignmentIdParams & { body: RoleAssignmentCreateParameters },
    options: RequestOptions = {}
  ): Promise<RoleAssignment> {
    return this.request<RoleAssignment>(
      "PUT",
      this.assignmentIdPath(params.roleAssignmentId),
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `DELETE /{roleAssignmentId}` — delete a role assignment by its fully qualified ID. */
  async deleteById(
    params: RoleAssignmentIdParams,
    options: RequestOptions = {}
  ): Promise<RoleAssignment | undefined> {
    return this.request<RoleAssignment | undefined>(
      "DELETE",
      this.assignmentIdPath(params.roleAssignmentId),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET /{scope}/providers/Microsoft.Authorization/roleAssignments` — list for a scope. */
  async listForScope(
    params: ListForScopeParams,
    options: RequestOptions = {}
  ): Promise<RoleAssignmentListResult> {
    const path = `${encodeScope(params.scope)}/providers/Microsoft.Authorization/roleAssignments`;
    return this.request<RoleAssignmentListResult>(
      "GET",
      path,
      { $filter: params.filter, "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET /{scope}/providers/Microsoft.Authorization/roleAssignments/{roleAssignmentName}`. */
  async get(params: RoleAssignmentNameParams, options: RequestOptions = {}): Promise<RoleAssignment> {
    return this.request<RoleAssignment>(
      "GET",
      this.assignmentNamePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PUT /{scope}/providers/Microsoft.Authorization/roleAssignments/{roleAssignmentName}`. */
  async create(
    params: RoleAssignmentNameParams & { body: RoleAssignmentCreateParameters },
    options: RequestOptions = {}
  ): Promise<RoleAssignment> {
    return this.request<RoleAssignment>(
      "PUT",
      this.assignmentNamePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `DELETE /{scope}/providers/Microsoft.Authorization/roleAssignments/{roleAssignmentName}`. */
  async remove(
    params: RoleAssignmentNameParams,
    options: RequestOptions = {}
  ): Promise<RoleAssignment | undefined> {
    return this.request<RoleAssignment | undefined>(
      "DELETE",
      this.assignmentNamePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  private assignmentIdPath(roleAssignmentId: string): string {
    const encoded = encodeSegment(roleAssignmentId, "roleAssignmentId", true);
    return encoded.startsWith("/") ? encoded : `/${encoded}`;
  }

  private assignmentNamePath(params: RoleAssignmentNameParams): string {
    return (
      `${encodeScope(params.scope)}/providers/Microsoft.Authorization/roleAssignments` +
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
    let lastError: unknown = undefined;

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
