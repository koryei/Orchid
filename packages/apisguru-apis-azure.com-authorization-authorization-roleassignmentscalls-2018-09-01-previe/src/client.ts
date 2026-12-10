/**
 * Zero-dependency TypeScript SDK for the Azure Authorization Role Assignments
 * API (`2018-09-01-preview`).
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

/** Fetch subset the SDK depends on. */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Principal type of an assigned principal. */
export type PrincipalType =
  | "User"
  | "Group"
  | "ServicePrincipal"
  | "Unknown"
  | "DirectoryRoleTemplate"
  | "ForeignGroup"
  | "Application"
  | "MSI"
  | "DirectoryObjectOrGroup"
  | "Everyone";

/** Role assignment filter. */
export interface RoleAssignmentFilter {
  readonly canDelegate?: boolean;
  readonly principalId?: string;
}

/** Role assignment properties with scope. */
export interface RoleAssignmentPropertiesWithScope {
  readonly scope?: string;
  readonly roleDefinitionId?: string;
  readonly principalId?: string;
  readonly principalType?: PrincipalType;
  readonly canDelegate?: boolean;
}

/** A role assignment resource. */
export interface RoleAssignment {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: RoleAssignmentPropertiesWithScope;
}

/** Role assignment properties used when creating. */
export interface RoleAssignmentProperties {
  readonly roleDefinitionId: string;
  readonly principalId: string;
  readonly principalType?: PrincipalType;
  readonly canDelegate?: boolean;
}

/** Role assignment create parameters. */
export interface RoleAssignmentCreateParameters {
  readonly properties: RoleAssignmentProperties;
}

/** Role assignment list operation result. */
export interface RoleAssignmentListResult {
  readonly value?: readonly RoleAssignment[];
  readonly nextLink?: string;
}

/** Constructor options for {@link RoleAssignmentsClient}. */
export interface ClientOptions {
  /** API root, defaults to the OpenAPI server URL. */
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

/** Common query options for the list operations. */
export interface ListOptions {
  filter?: string;
  apiVersion?: string;
}

/** Options for listing role assignments of a subscription. */
export interface SubscriptionListParams extends ListOptions {
  subscriptionId: string;
}

/** Options for listing role assignments of a resource group. */
export interface ResourceGroupListParams extends ListOptions {
  subscriptionId: string;
  resourceGroupName: string;
}

/** Options for listing role assignments of a resource. */
export interface ResourceListParams extends ListOptions {
  subscriptionId: string;
  resourceGroupName: string;
  resourceProviderNamespace: string;
  parentResourcePath: string;
  resourceType: string;
  resourceName: string;
}

/** Options addressing a role assignment by its full resource ID. */
export interface RoleIdParams {
  roleId: string;
  apiVersion?: string;
}

/** Options for listing role assignments of an arbitrary scope. */
export interface ScopeListParams extends ListOptions {
  scope: string;
}

/** Options addressing a role assignment by scope and name. */
export interface RoleAssignmentParams {
  scope: string;
  roleAssignmentName: string;
  apiVersion?: string;
}

/** Options for creating a role assignment by full resource ID. */
export interface CreateByIdParams extends RoleIdParams {
  body: RoleAssignmentCreateParameters;
}

/** Options for creating a role assignment by scope and name. */
export interface CreateParams extends RoleAssignmentParams {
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
const DEFAULT_API_VERSION = "2018-09-01-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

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
 * Encode a path value that the OpenAPI document marks `x-ms-skip-url-encoding`
 * (resource ids and scopes legitimately contain `/`). Each segment is encoded
 * separately and dot segments are rejected to prevent path traversal.
 */
function encodePathValue(value: string, label: string): string {
  if (value.length === 0) {
    throw new Error(`Missing required path parameter: ${label}`);
  }
  const segments = value.split("/");
  for (const segment of segments) {
    if (segment === "." || segment === "..") {
      throw new Error(`Unsafe path parameter: ${label}`);
    }
  }
  return segments.map((segment) => encodeURIComponent(segment)).join("/");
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
 * const client = new RoleAssignmentsClient({ accessToken: token });
 * const page = await client.list({ subscriptionId: "sub" });
 */
export class RoleAssignmentsClient {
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
    const base = this.baseUrl.replace(/\/+$/, "");
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative.replace(/\/{2,}/g, "/")}`);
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

  /** `GET` the role assignments of a subscription. */
  async list(params: SubscriptionListParams, options: RequestOptions = {}): Promise<RoleAssignmentListResult> {
    const path =
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      "/providers/Microsoft.Authorization/roleAssignments";
    return this.request<RoleAssignmentListResult>("GET", path, this.query(params), undefined, options);
  }

  /** `GET` the role assignments of a resource group. */
  async listForResourceGroup(
    params: ResourceGroupListParams,
    options: RequestOptions = {}
  ): Promise<RoleAssignmentListResult> {
    const path =
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      `/resourceGroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}` +
      "/providers/Microsoft.Authorization/roleAssignments";
    return this.request<RoleAssignmentListResult>("GET", path, this.query(params), undefined, options);
  }

  /** `GET` the role assignments of a resource. */
  async listForResource(
    params: ResourceListParams,
    options: RequestOptions = {}
  ): Promise<RoleAssignmentListResult> {
    const path =
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      `/resourcegroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}` +
      `/providers/${encodeSegment(params.resourceProviderNamespace, "resourceProviderNamespace")}` +
      `/${encodePathValue(params.parentResourcePath, "parentResourcePath")}` +
      `/${encodePathValue(params.resourceType, "resourceType")}` +
      `/${encodeSegment(params.resourceName, "resourceName")}` +
      "/providers/Microsoft.Authorization/roleAssignments";
    return this.request<RoleAssignmentListResult>("GET", path, this.query(params), undefined, options);
  }

  /** `DELETE` a role assignment by its full resource ID. */
  async deleteById(params: RoleIdParams, options: RequestOptions = {}): Promise<RoleAssignment | undefined> {
    return this.request<RoleAssignment | undefined>(
      "DELETE",
      `/${encodePathValue(params.roleId, "roleId")}`,
      this.version(params),
      undefined,
      options
    );
  }

  /** `GET` a role assignment by its full resource ID. */
  async getById(params: RoleIdParams, options: RequestOptions = {}): Promise<RoleAssignment> {
    return this.request<RoleAssignment>(
      "GET",
      `/${encodePathValue(params.roleId, "roleId")}`,
      this.version(params),
      undefined,
      options
    );
  }

  /** `PUT` a role assignment by its full resource ID. */
  async createById(params: CreateByIdParams, options: RequestOptions = {}): Promise<RoleAssignment> {
    return this.request<RoleAssignment>(
      "PUT",
      `/${encodePathValue(params.roleId, "roleId")}`,
      this.version(params),
      params.body,
      options
    );
  }

  /** `GET` the role assignments of a scope. */
  async listForScope(params: ScopeListParams, options: RequestOptions = {}): Promise<RoleAssignmentListResult> {
    const path = `/${encodePathValue(params.scope, "scope")}/providers/Microsoft.Authorization/roleAssignments`;
    return this.request<RoleAssignmentListResult>("GET", path, this.query(params), undefined, options);
  }

  /** `DELETE` a role assignment by scope and name. */
  async delete(params: RoleAssignmentParams, options: RequestOptions = {}): Promise<RoleAssignment | undefined> {
    return this.request<RoleAssignment | undefined>(
      "DELETE",
      this.assignmentPath(params),
      this.version(params),
      undefined,
      options
    );
  }

  /** `GET` a role assignment by scope and name. */
  async get(params: RoleAssignmentParams, options: RequestOptions = {}): Promise<RoleAssignment> {
    return this.request<RoleAssignment>("GET", this.assignmentPath(params), this.version(params), undefined, options);
  }

  /** `PUT` a role assignment by scope and name. */
  async create(params: CreateParams, options: RequestOptions = {}): Promise<RoleAssignment> {
    return this.request<RoleAssignment>(
      "PUT",
      this.assignmentPath(params),
      this.version(params),
      params.body,
      options
    );
  }

  private assignmentPath(params: RoleAssignmentParams): string {
    return (
      `/${encodePathValue(params.scope, "scope")}` +
      "/providers/Microsoft.Authorization/roleAssignments" +
      `/${encodeSegment(params.roleAssignmentName, "roleAssignmentName")}`
    );
  }

  private version(params: { apiVersion?: string }): Record<string, QueryValue> {
    return { "api-version": params.apiVersion ?? this.apiVersion };
  }

  private query(params: ListOptions): Record<string, QueryValue> {
    return { "$filter": params.filter, "api-version": params.apiVersion ?? this.apiVersion };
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

/** Convenience factory mirroring `new RoleAssignmentsClient(options)`. */
export function createClient(options: ClientOptions = {}): RoleAssignmentsClient {
  return new RoleAssignmentsClient(options);
}
