/**
 * Zero-dependency TypeScript SDK for the Azure Authorization Deny Assignments
 * API (`apisguru-apis-azure.com-authorization-authorization-denyassignmentgetcalls-2018-07-01-prev`).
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
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Authorization/denyAssignments",
    operationId: "DenyAssignments_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Authorization/denyAssignments",
    operationId: "DenyAssignments_ListForResourceGroup",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}/providers/Microsoft.Authorization/denyAssignments",
    operationId: "DenyAssignments_ListForResource",
  },
  {
    method: "GET",
    path: "/{denyAssignmentId}",
    operationId: "DenyAssignments_GetById",
  },
  {
    method: "GET",
    path: "/{scope}/providers/Microsoft.Authorization/denyAssignments",
    operationId: "DenyAssignments_ListForScope",
  },
  {
    method: "GET",
    path: "/{scope}/providers/Microsoft.Authorization/denyAssignments/{denyAssignmentId}",
    operationId: "DenyAssignments_Get",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** A permission entry denied by a deny assignment. */
export interface DenyAssignmentPermission {
  readonly actions?: readonly string[];
  readonly dataActions?: readonly string[];
  readonly notActions?: readonly string[];
  readonly notDataActions?: readonly string[];
}

/** A principal (user, group or service principal) a deny assignment applies to. */
export interface Principal {
  readonly id?: string;
  readonly type?: string;
}

/** Properties of a deny assignment. */
export interface DenyAssignmentProperties {
  readonly denyAssignmentName?: string;
  readonly description?: string;
  readonly doNotApplyToChildScopes?: boolean;
  readonly excludePrincipals?: readonly Principal[];
  readonly isSystemProtected?: boolean;
  readonly permissions?: readonly DenyAssignmentPermission[];
  readonly principals?: readonly Principal[];
  readonly scope?: string;
}

/** A deny assignment resource. */
export interface DenyAssignment {
  readonly id?: string;
  readonly name?: string;
  readonly properties?: DenyAssignmentProperties;
  readonly type?: string;
}

/** Deny assignment list operation result. */
export interface DenyAssignmentListResult {
  readonly nextLink?: string;
  readonly value?: readonly DenyAssignment[];
}

/** OData filter fields supported by the deny assignment collection. */
export interface DenyAssignmentFilter {
  readonly denyAssignmentName?: string;
  readonly gdprExportPrincipalId?: string;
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

/** Options accepted by `DenyAssignments_List`. */
export interface DenyAssignmentsListParams {
  subscriptionId: string;
  filter?: string;
  apiVersion?: string;
}

/** Options accepted by `DenyAssignments_ListForResourceGroup`. */
export interface DenyAssignmentsListForResourceGroupParams {
  subscriptionId: string;
  resourceGroupName: string;
  filter?: string;
  apiVersion?: string;
}

/** Options accepted by `DenyAssignments_ListForResource`. */
export interface DenyAssignmentsListForResourceParams {
  subscriptionId: string;
  resourceGroupName: string;
  resourceProviderNamespace: string;
  parentResourcePath: string;
  resourceType: string;
  resourceName: string;
  filter?: string;
  apiVersion?: string;
}

/** Options accepted by `DenyAssignments_GetById`. */
export interface DenyAssignmentsGetByIdParams {
  denyAssignmentId: string;
  apiVersion?: string;
}

/** Options accepted by `DenyAssignments_ListForScope`. */
export interface DenyAssignmentsListForScopeParams {
  scope: string;
  filter?: string;
  apiVersion?: string;
}

/** Options accepted by `DenyAssignments_Get`. */
export interface DenyAssignmentsGetParams {
  scope: string;
  denyAssignmentId: string;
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
const DEFAULT_API_VERSION = "2018-07-01-preview";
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

/** Encodes a path parameter marked `x-ms-skip-url-encoding` (slashes preserved). */
function encodeRawPath(value: string, label: string): string {
  if (value.length === 0) {
    throw new Error(`Missing required path parameter: ${label}`);
  }
  const trimmed = value.replace(/^\/+/, "").replace(/\/+$/, "");
  return trimmed
    .split("/")
    .map((segment) => encodeURIComponent(segment))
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
 * Typed client for the Azure Authorization Deny Assignments API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const page = await client.denyAssignmentsList({ subscriptionId: "sub" });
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

  /**
   * `GET /subscriptions/{subscriptionId}/providers/Microsoft.Authorization/denyAssignments`
   * — gets all deny assignments for the subscription.
   */
  async denyAssignmentsList(
    params: DenyAssignmentsListParams,
    options: RequestOptions = {}
  ): Promise<DenyAssignmentListResult> {
    const path = `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}/providers/Microsoft.Authorization/denyAssignments`;
    return this.request<DenyAssignmentListResult>(
      "GET",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion, $filter: params.filter },
      options
    );
  }

  /**
   * `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Authorization/denyAssignments`
   * — gets deny assignments for a resource group.
   */
  async denyAssignmentsListForResourceGroup(
    params: DenyAssignmentsListForResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<DenyAssignmentListResult> {
    const path =
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      `/resourceGroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}` +
      "/providers/Microsoft.Authorization/denyAssignments";
    return this.request<DenyAssignmentListResult>(
      "GET",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion, $filter: params.filter },
      options
    );
  }

  /**
   * `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}/providers/Microsoft.Authorization/denyAssignments`
   * — gets deny assignments for a resource.
   */
  async denyAssignmentsListForResource(
    params: DenyAssignmentsListForResourceParams,
    options: RequestOptions = {}
  ): Promise<DenyAssignmentListResult> {
    const path =
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      `/resourcegroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}` +
      `/providers/${encodeSegment(params.resourceProviderNamespace, "resourceProviderNamespace")}` +
      `/${encodeRawPath(params.parentResourcePath, "parentResourcePath")}` +
      `/${encodeRawPath(params.resourceType, "resourceType")}` +
      `/${encodeSegment(params.resourceName, "resourceName")}` +
      "/providers/Microsoft.Authorization/denyAssignments";
    return this.request<DenyAssignmentListResult>(
      "GET",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion, $filter: params.filter },
      options
    );
  }

  /**
   * `GET /{denyAssignmentId}` — gets a deny assignment by its fully qualified ID.
   */
  async denyAssignmentsGetById(
    params: DenyAssignmentsGetByIdParams,
    options: RequestOptions = {}
  ): Promise<DenyAssignment> {
    const path = `/${encodeRawPath(params.denyAssignmentId, "denyAssignmentId")}`;
    return this.request<DenyAssignment>(
      "GET",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      options
    );
  }

  /**
   * `GET /{scope}/providers/Microsoft.Authorization/denyAssignments`
   * — gets deny assignments for a scope.
   */
  async denyAssignmentsListForScope(
    params: DenyAssignmentsListForScopeParams,
    options: RequestOptions = {}
  ): Promise<DenyAssignmentListResult> {
    const path = `/${encodeRawPath(params.scope, "scope")}/providers/Microsoft.Authorization/denyAssignments`;
    return this.request<DenyAssignmentListResult>(
      "GET",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion, $filter: params.filter },
      options
    );
  }

  /**
   * `GET /{scope}/providers/Microsoft.Authorization/denyAssignments/{denyAssignmentId}`
   * — gets the specified deny assignment.
   */
  async denyAssignmentsGet(
    params: DenyAssignmentsGetParams,
    options: RequestOptions = {}
  ): Promise<DenyAssignment> {
    const path =
      `/${encodeRawPath(params.scope, "scope")}` +
      `/providers/Microsoft.Authorization/denyAssignments/${encodeSegment(params.denyAssignmentId, "denyAssignmentId")}`;
    return this.request<DenyAssignment>(
      "GET",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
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

        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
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
