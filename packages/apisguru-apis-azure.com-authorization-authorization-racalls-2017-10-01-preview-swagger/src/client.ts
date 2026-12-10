/**
 * Zero-dependency TypeScript SDK for the Azure Authorization Role Assignments
 * API (`apisguru-apis-azure.com-authorization-authorization-racalls-2017-10-01-preview-swagger`).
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
  { method: "DELETE", path: "/{roleAssignmentId}", operationId: "RoleAssignments_DeleteById" },
  { method: "GET", path: "/{roleAssignmentId}", operationId: "RoleAssignments_GetById" },
  { method: "PUT", path: "/{roleAssignmentId}", operationId: "RoleAssignments_CreateById" },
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

/** Role assignment properties with the scope the assignment applies to. */
export interface RoleAssignmentPropertiesWithScope {
  readonly canDelegate?: boolean;
  readonly principalId?: string;
  readonly roleDefinitionId?: string;
  readonly scope?: string;
}

/** Role assignment properties supplied when creating an assignment. */
export interface RoleAssignmentProperties {
  readonly canDelegate?: boolean;
  readonly principalId?: string;
  readonly roleDefinitionId?: string;
}

/** A role assignment resource. */
export interface RoleAssignment {
  readonly id?: string;
  readonly name?: string;
  readonly properties?: RoleAssignmentPropertiesWithScope;
  readonly type?: string;
}

/** Paged role assignment list result. */
export interface RoleAssignmentListResult {
  readonly nextLink?: string;
  readonly value?: readonly RoleAssignment[];
}

/** Filter accepted by the role assignment list operations. */
export interface RoleAssignmentFilter {
  readonly canDelegate?: boolean;
  readonly principalId?: string;
}

/** Body accepted when creating a role assignment. */
export interface RoleAssignmentCreateParameters {
  readonly properties?: RoleAssignmentProperties;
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

/** Query parameters shared by the role assignment list operations. */
export interface ListParams {
  filter?: string;
  apiVersion?: string;
}

/** Options accepted by `RoleAssignments_List`. */
export interface ListForSubscriptionParams extends ListParams {
  subscriptionId: string;
}

/** Options accepted by `RoleAssignments_ListForResourceGroup`. */
export interface ListForResourceGroupParams extends ListParams {
  subscriptionId: string;
  resourceGroupName: string;
}

/** Options accepted by `RoleAssignments_ListForResource`. */
export interface ListForResourceParams extends ListParams {
  subscriptionId: string;
  resourceGroupName: string;
  resourceProviderNamespace: string;
  parentResourcePath: string;
  resourceType: string;
  resourceName: string;
}

/** Options accepted by the `/{roleAssignmentId}` operations. */
export interface ByIdParams {
  roleAssignmentId: string;
  apiVersion?: string;
}

/** Options accepted by `RoleAssignments_CreateById`. */
export interface CreateByIdParams extends ByIdParams {
  body: RoleAssignmentCreateParameters;
}

/** Options accepted by `RoleAssignments_ListForScope`. */
export interface ListForScopeParams extends ListParams {
  scope: string;
}

/** Options accepted by the scoped `{roleAssignmentName}` read/delete operations. */
export interface ScopedParams {
  scope: string;
  roleAssignmentName: string;
  apiVersion?: string;
}

/** Options accepted by `RoleAssignments_Create`. */
export interface CreateParams extends ScopedParams {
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
const DEFAULT_API_VERSION = "2017-10-01-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const ROLE_ASSIGNMENTS = "/providers/Microsoft.Authorization/roleAssignments";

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
 * Encode a path parameter the OpenAPI document marks `x-ms-skip-url-encoding`:
 * slashes are preserved as path separators while every segment is still
 * validated against traversal, scheme injection and CRLF injection.
 */
function rawSegment(value: string, label: string): string {
  if (value.length === 0) {
    throw new Error(`Missing required path parameter: ${label}`);
  }
  if (/[\r\n]/.test(value)) {
    throw new Error(`Invalid CRLF sequence in path parameter: ${label}`);
  }
  const trimmed = value.replace(/^\/+/, "").replace(/\/+$/, "");
  if (trimmed.length === 0) {
    throw new Error(`Missing required path parameter: ${label}`);
  }
  const segments = trimmed.split("/");
  return segments
    .map((segment) => {
      if (segment === "." || segment === "..") {
        throw new Error(`Unsafe path parameter: ${label}`);
      }
      if (/^[A-Za-z][A-Za-z0-9+.-]*:/.test(segment)) {
        throw new Error(`Unsafe path parameter: ${label}`);
      }
      return encodeURIComponent(segment);
    })
    .join("/");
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
 * const assignments = await client.roleAssignmentsList({ subscriptionId: "sub" });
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

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Authorization/roleAssignments` — all role assignments of a subscription. */
  async roleAssignmentsList(
    params: ListForSubscriptionParams,
    options: RequestOptions = {}
  ): Promise<RoleAssignmentListResult> {
    return this.request<RoleAssignmentListResult>(
      "GET",
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}${ROLE_ASSIGNMENTS}`,
      this.listQuery(params),
      undefined,
      options
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.Authorization/roleAssignments` — role assignments of a resource group. */
  async roleAssignmentsListForResourceGroup(
    params: ListForResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<RoleAssignmentListResult> {
    const path =
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      `/resourceGroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}` +
      ROLE_ASSIGNMENTS;
    return this.request<RoleAssignmentListResult>(
      "GET",
      path,
      this.listQuery(params),
      undefined,
      options
    );
  }

  /** `GET .../resourcegroups/.../providers/{namespace}/{parent}/{type}/{name}/providers/Microsoft.Authorization/roleAssignments` — role assignments of a resource. */
  async roleAssignmentsListForResource(
    params: ListForResourceParams,
    options: RequestOptions = {}
  ): Promise<RoleAssignmentListResult> {
    const path =
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      `/resourcegroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}` +
      `/providers/${encodeSegment(params.resourceProviderNamespace, "resourceProviderNamespace")}` +
      `/${rawSegment(params.parentResourcePath, "parentResourcePath")}` +
      `/${rawSegment(params.resourceType, "resourceType")}` +
      `/${encodeSegment(params.resourceName, "resourceName")}` +
      ROLE_ASSIGNMENTS;
    return this.request<RoleAssignmentListResult>(
      "GET",
      path,
      this.listQuery(params),
      undefined,
      options
    );
  }

  /** `DELETE /{roleAssignmentId}` — delete a role assignment by its full resource id. */
  async roleAssignmentsDeleteById(
    params: ByIdParams,
    options: RequestOptions = {}
  ): Promise<RoleAssignment | undefined> {
    return this.request<RoleAssignment | undefined>(
      "DELETE",
      `/${rawSegment(params.roleAssignmentId, "roleAssignmentId")}`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET /{roleAssignmentId}` — get a role assignment by its full resource id. */
  async roleAssignmentsGetById(
    params: ByIdParams,
    options: RequestOptions = {}
  ): Promise<RoleAssignment> {
    return this.request<RoleAssignment>(
      "GET",
      `/${rawSegment(params.roleAssignmentId, "roleAssignmentId")}`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PUT /{roleAssignmentId}` — create a role assignment by its full resource id. */
  async roleAssignmentsCreateById(
    params: CreateByIdParams,
    options: RequestOptions = {}
  ): Promise<RoleAssignment> {
    return this.request<RoleAssignment>(
      "PUT",
      `/${rawSegment(params.roleAssignmentId, "roleAssignmentId")}`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `GET /{scope}/providers/Microsoft.Authorization/roleAssignments` — role assignments of a scope. */
  async roleAssignmentsListForScope(
    params: ListForScopeParams,
    options: RequestOptions = {}
  ): Promise<RoleAssignmentListResult> {
    const path = `/${rawSegment(params.scope, "scope")}${ROLE_ASSIGNMENTS}`;
    return this.request<RoleAssignmentListResult>(
      "GET",
      path,
      this.listQuery(params),
      undefined,
      options
    );
  }

  /** `DELETE /{scope}/providers/Microsoft.Authorization/roleAssignments/{roleAssignmentName}` — delete a scoped role assignment. */
  async roleAssignmentsDelete(
    params: ScopedParams,
    options: RequestOptions = {}
  ): Promise<RoleAssignment | undefined> {
    return this.request<RoleAssignment | undefined>(
      "DELETE",
      this.scopedPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET /{scope}/providers/Microsoft.Authorization/roleAssignments/{roleAssignmentName}` — get a scoped role assignment. */
  async roleAssignmentsGet(
    params: ScopedParams,
    options: RequestOptions = {}
  ): Promise<RoleAssignment> {
    return this.request<RoleAssignment>(
      "GET",
      this.scopedPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PUT /{scope}/providers/Microsoft.Authorization/roleAssignments/{roleAssignmentName}` — create a scoped role assignment. */
  async roleAssignmentsCreate(
    params: CreateParams,
    options: RequestOptions = {}
  ): Promise<RoleAssignment> {
    return this.request<RoleAssignment>(
      "PUT",
      this.scopedPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  private listQuery(params: ListParams): Record<string, QueryValue> {
    return { $filter: params.filter, "api-version": params.apiVersion ?? this.apiVersion };
  }

  private scopedPath(params: ScopedParams): string {
    return (
      `/${rawSegment(params.scope, "scope")}${ROLE_ASSIGNMENTS}` +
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
