/**
 * Zero-dependency TypeScript SDK for the Azure Resource Manager
 * Policy Assignments API (`apisguru-apis-azure.com-resources-policyassignments-2018-03-01-swagger`).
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
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Authorization/policyAssignments",
    operationId: "PolicyAssignments_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Authorization/policyAssignments",
    operationId: "PolicyAssignments_ListForResourceGroup",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}/providers/Microsoft.Authorization/policyAssignments",
    operationId: "PolicyAssignments_ListForResource",
  },
  {
    method: "DELETE",
    path: "/{policyAssignmentId}",
    operationId: "PolicyAssignments_DeleteById",
  },
  {
    method: "GET",
    path: "/{policyAssignmentId}",
    operationId: "PolicyAssignments_GetById",
  },
  {
    method: "PUT",
    path: "/{policyAssignmentId}",
    operationId: "PolicyAssignments_CreateById",
  },
  {
    method: "DELETE",
    path: "/{scope}/providers/Microsoft.Authorization/policyAssignments/{policyAssignmentName}",
    operationId: "PolicyAssignments_Delete",
  },
  {
    method: "GET",
    path: "/{scope}/providers/Microsoft.Authorization/policyAssignments/{policyAssignmentName}",
    operationId: "PolicyAssignments_Get",
  },
  {
    method: "PUT",
    path: "/{scope}/providers/Microsoft.Authorization/policyAssignments/{policyAssignmentName}",
    operationId: "PolicyAssignments_Create",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** The policy assignment properties. */
export interface PolicyAssignmentProperties {
  readonly description?: string;
  readonly displayName?: string;
  readonly metadata?: Record<string, unknown>;
  readonly notScopes?: readonly string[];
  readonly parameters?: Record<string, unknown>;
  readonly policyDefinitionId?: string;
  readonly scope?: string;
}

/** The policy sku. This property is optional, obsolete, and will be ignored. */
export interface PolicySku {
  readonly name: string;
  readonly tier?: string;
}

/** The policy assignment. */
export interface PolicyAssignment {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: PolicyAssignmentProperties;
  readonly sku?: PolicySku;
}

/** List of policy assignments. */
export interface PolicyAssignmentListResult {
  readonly value?: readonly PolicyAssignment[];
  readonly nextLink?: string;
}

/** Error response returned by Azure Resource Manager. */
export interface ErrorResponse {
  readonly errorCode?: string;
  readonly errorMessage?: string;
  readonly httpStatus?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value (default `2018-03-01`). */
  apiVersion?: string;
  /** Bearer token sent as the `Authorization` header. */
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

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Parameters of `PolicyAssignments_List`. */
export interface ListParams {
  subscriptionId: string;
  filter?: string;
}

/** Parameters of `PolicyAssignments_ListForResourceGroup`. */
export interface ListForResourceGroupParams extends ListParams {
  resourceGroupName: string;
}

/** Parameters of `PolicyAssignments_ListForResource`. */
export interface ListForResourceParams extends ListForResourceGroupParams {
  resourceProviderNamespace: string;
  parentResourcePath: string;
  resourceType: string;
  resourceName: string;
}

/** Parameters of the `/{policyAssignmentId}` operations. */
export interface ByIdParams {
  policyAssignmentId: string;
}

/** Parameters of the `/{scope}/.../{policyAssignmentName}` operations. */
export interface ByScopeParams {
  scope: string;
  policyAssignmentName: string;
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
const DEFAULT_API_VERSION = "2018-03-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const ASSIGNMENTS_SEGMENT = "/providers/Microsoft.Authorization/policyAssignments";

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizeSegment(value: string): string {
  if (value.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  if (/[\u0000-\u001f\u007f]/.test(value)) {
    throw new Error("Path parameter contains control characters");
  }
  return value;
}

function sanitizeRawPath(value: string): string {
  const trimmed = value.replace(/^\/+|\/+$/g, "");
  if (trimmed.length === 0) {
    return "";
  }
  if (/[\u0000-\u001f\u007f]/.test(trimmed)) {
    throw new Error("Path parameter contains control characters");
  }
  const segments = trimmed.split("/");
  const safe: string[] = [];
  for (const segment of segments) {
    if (segment === "" || segment === "." || segment === "..") {
      throw new Error(`Unsafe path segment: ${segment}`);
    }
    safe.push(encodeURIComponent(segment));
  }
  return safe.join("/");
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

interface PathValue {
  readonly value: string;
  readonly raw?: boolean;
}

/**
 * Typed client for the Azure Policy Assignments API.
 *
 * @example
 * const client = new OrchidClient({ token: process.env.AZURE_TOKEN });
 * const result = await client.listPolicyAssignments({ subscriptionId: "sub" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.token = options.token;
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

  /** Fill a path template, encoding segments unless the spec marks them raw. */
  fillPath(template: string, params: Record<string, PathValue>): string {
    const filled = template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const entry = params[key];
      if (!entry) {
        throw new Error(`Missing path parameter: ${key}`);
      }
      return entry.raw ? sanitizeRawPath(entry.value) : encodeURIComponent(sanitizeSegment(entry.value));
    });
    return filled.replace(/\/{2,}/g, "/");
  }

  /** `PolicyAssignments_List` — policy assignments that apply to a subscription. */
  async listPolicyAssignments(
    params: ListParams,
    options: RequestOptions = {}
  ): Promise<PolicyAssignmentListResult> {
    const path = this.fillPath(
      "/subscriptions/{subscriptionId}/providers/Microsoft.Authorization/policyAssignments",
      { subscriptionId: { value: params.subscriptionId } }
    );
    return this.request<PolicyAssignmentListResult>("GET", path, { "$filter": params.filter }, undefined, options);
  }

  /** `PolicyAssignments_ListForResourceGroup` — policy assignments that apply to a resource group. */
  async listPolicyAssignmentsForResourceGroup(
    params: ListForResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<PolicyAssignmentListResult> {
    const path = this.fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Authorization/policyAssignments",
      {
        subscriptionId: { value: params.subscriptionId },
        resourceGroupName: { value: params.resourceGroupName },
      }
    );
    return this.request<PolicyAssignmentListResult>("GET", path, { "$filter": params.filter }, undefined, options);
  }

  /** `PolicyAssignments_ListForResource` — policy assignments that apply to a resource. */
  async listPolicyAssignmentsForResource(
    params: ListForResourceParams,
    options: RequestOptions = {}
  ): Promise<PolicyAssignmentListResult> {
    const path = this.fillPath(
      "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}/providers/Microsoft.Authorization/policyAssignments",
      {
        subscriptionId: { value: params.subscriptionId },
        resourceGroupName: { value: params.resourceGroupName },
        resourceProviderNamespace: { value: params.resourceProviderNamespace },
        parentResourcePath: { value: params.parentResourcePath, raw: true },
        resourceType: { value: params.resourceType, raw: true },
        resourceName: { value: params.resourceName },
      }
    );
    return this.request<PolicyAssignmentListResult>("GET", path, { "$filter": params.filter }, undefined, options);
  }

  /** `PolicyAssignments_DeleteById` — deletes a policy assignment by full ID. */
  async deletePolicyAssignmentById(
    params: ByIdParams,
    options: RequestOptions = {}
  ): Promise<PolicyAssignment | undefined> {
    const path = this.fillPath("/{policyAssignmentId}", {
      policyAssignmentId: { value: params.policyAssignmentId, raw: true },
    });
    return this.request<PolicyAssignment | undefined>("DELETE", path, {}, undefined, options);
  }

  /** `PolicyAssignments_GetById` — retrieves a policy assignment by full ID. */
  async getPolicyAssignmentById(
    params: ByIdParams,
    options: RequestOptions = {}
  ): Promise<PolicyAssignment> {
    const path = this.fillPath("/{policyAssignmentId}", {
      policyAssignmentId: { value: params.policyAssignmentId, raw: true },
    });
    return this.request<PolicyAssignment>("GET", path, {}, undefined, options);
  }

  /** `PolicyAssignments_CreateById` — creates or updates a policy assignment by full ID. */
  async createPolicyAssignmentById(
    params: ByIdParams & { body: PolicyAssignment },
    options: RequestOptions = {}
  ): Promise<PolicyAssignment> {
    const path = this.fillPath("/{policyAssignmentId}", {
      policyAssignmentId: { value: params.policyAssignmentId, raw: true },
    });
    return this.request<PolicyAssignment>("PUT", path, {}, params.body, options);
  }

  /** `PolicyAssignments_Delete` — deletes a policy assignment by scope and name. */
  async deletePolicyAssignment(
    params: ByScopeParams,
    options: RequestOptions = {}
  ): Promise<PolicyAssignment | undefined> {
    const path = this.fillPath(`/{scope}${ASSIGNMENTS_SEGMENT}/{policyAssignmentName}`, {
      scope: { value: params.scope, raw: true },
      policyAssignmentName: { value: params.policyAssignmentName },
    });
    return this.request<PolicyAssignment | undefined>("DELETE", path, {}, undefined, options);
  }

  /** `PolicyAssignments_Get` — retrieves a policy assignment by scope and name. */
  async getPolicyAssignment(
    params: ByScopeParams,
    options: RequestOptions = {}
  ): Promise<PolicyAssignment> {
    const path = this.fillPath(`/{scope}${ASSIGNMENTS_SEGMENT}/{policyAssignmentName}`, {
      scope: { value: params.scope, raw: true },
      policyAssignmentName: { value: params.policyAssignmentName },
    });
    return this.request<PolicyAssignment>("GET", path, {}, undefined, options);
  }

  /** `PolicyAssignments_Create` — creates or updates a policy assignment by scope and name. */
  async createPolicyAssignment(
    params: ByScopeParams & { body: PolicyAssignment },
    options: RequestOptions = {}
  ): Promise<PolicyAssignment> {
    const path = this.fillPath(`/{scope}${ASSIGNMENTS_SEGMENT}/{policyAssignmentName}`, {
      scope: { value: params.scope, raw: true },
      policyAssignmentName: { value: params.policyAssignmentName },
    });
    return this.request<PolicyAssignment>("PUT", path, {}, params.body, options);
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, { ...query, "api-version": this.apiVersion });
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
        if (this.token) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
        }
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: body === undefined ? undefined : JSON.stringify(body),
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
