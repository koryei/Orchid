/**
 * Zero-dependency TypeScript SDK for the Azure Policy Assignments API
 * (`apisguru-apis-azure.com-resources-policyassignments-2019-06-01-swagger`).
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
  { method: "DELETE", path: "/{policyAssignmentId}", operationId: "PolicyAssignments_DeleteById" },
  { method: "GET", path: "/{policyAssignmentId}", operationId: "PolicyAssignments_GetById" },
  { method: "PUT", path: "/{policyAssignmentId}", operationId: "PolicyAssignments_CreateById" },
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

/** Identity for a policy assignment resource. */
export interface Identity {
  readonly principalId?: string;
  readonly tenantId?: string;
  readonly type?: "SystemAssigned" | "None";
}

/** The (optional, obsolete) policy assignment SKU. */
export interface PolicySku {
  readonly name: string;
  readonly tier?: string;
}

/** Properties of a policy assignment. */
export interface PolicyAssignmentProperties {
  readonly description?: string;
  readonly displayName?: string;
  readonly enforcementMode?: "Default" | "DoNotEnforce";
  readonly metadata?: Record<string, unknown>;
  readonly notScopes?: readonly string[];
  readonly parameters?: Record<string, unknown>;
  readonly policyDefinitionId?: string;
  readonly scope?: string;
}

/** The policy assignment resource. */
export interface PolicyAssignment {
  readonly id?: string;
  readonly identity?: Identity;
  readonly location?: string;
  readonly name?: string;
  readonly properties?: PolicyAssignmentProperties;
  readonly sku?: PolicySku;
  readonly type?: string;
}

/** A page of policy assignments. */
export interface PolicyAssignmentListResult {
  readonly nextLink?: string;
  readonly value?: readonly PolicyAssignment[];
}

/** ARM error payload. */
export interface ErrorResponse {
  readonly errorCode?: string;
  readonly errorMessage?: string;
  readonly httpStatus?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the OpenAPI server `https://management.azure.com`. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2019-06-01`. */
  apiVersion?: string;
  /** Bearer token sent as the `Authorization` header. */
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

/** Parameters of `PolicyAssignments_List`. */
export interface ListPolicyAssignmentsParams {
  subscriptionId: string;
  filter?: string;
}

/** Parameters of `PolicyAssignments_ListForResourceGroup`. */
export interface ListForResourceGroupParams {
  subscriptionId: string;
  resourceGroupName: string;
  filter?: string;
}

/** Parameters of `PolicyAssignments_ListForResource`. */
export interface ListForResourceParams {
  subscriptionId: string;
  resourceGroupName: string;
  resourceProviderNamespace: string;
  parentResourcePath: string;
  resourceType: string;
  resourceName: string;
  filter?: string;
}

/** Parameters addressing an assignment by its full ID. */
export interface PolicyAssignmentIdParams {
  policyAssignmentId: string;
}

/** Parameters addressing an assignment by scope and name. */
export interface ScopedPolicyAssignmentParams {
  scope: string;
  policyAssignmentName: string;
}

/** Parameters of `PolicyAssignments_CreateById`. */
export interface CreateByIdParams extends PolicyAssignmentIdParams {
  body: PolicyAssignment;
}

/** Parameters of `PolicyAssignments_Create`. */
export interface CreateScopedParams extends ScopedPolicyAssignmentParams {
  body: PolicyAssignment;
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
const DEFAULT_API_VERSION = "2019-06-01";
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

function fillPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, key: string): string => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return value
      .split("/")
      .map((segment) => encodeURIComponent(segment))
      .join("/");
  });
}

interface RequestSpec {
  readonly method: string;
  readonly path: string;
  readonly query?: Record<string, QueryValue>;
  readonly body?: unknown;
}

/**
 * Typed client for the Azure Policy Assignments API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const page = await client.listPolicyAssignments({ subscriptionId: "sub" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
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

  /** `PolicyAssignments_List` — assignments that apply to a subscription. */
  async listPolicyAssignments(
    params: ListPolicyAssignmentsParams,
    options: RequestOptions = {}
  ): Promise<PolicyAssignmentListResult> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/providers/Microsoft.Authorization/policyAssignments",
      { subscriptionId: params.subscriptionId }
    );
    return this.request<PolicyAssignmentListResult>(
      { method: "GET", path, query: this.query(params.filter) },
      options
    );
  }

  /** `PolicyAssignments_ListForResourceGroup` — assignments in a resource group. */
  async listPolicyAssignmentsForResourceGroup(
    params: ListForResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<PolicyAssignmentListResult> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Authorization/policyAssignments",
      { subscriptionId: params.subscriptionId, resourceGroupName: params.resourceGroupName }
    );
    return this.request<PolicyAssignmentListResult>(
      { method: "GET", path, query: this.query(params.filter) },
      options
    );
  }

  /** `PolicyAssignments_ListForResource` — assignments that apply to a resource. */
  async listPolicyAssignmentsForResource(
    params: ListForResourceParams,
    options: RequestOptions = {}
  ): Promise<PolicyAssignmentListResult> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}/providers/Microsoft.Authorization/policyAssignments",
      {
        subscriptionId: params.subscriptionId,
        resourceGroupName: params.resourceGroupName,
        resourceProviderNamespace: params.resourceProviderNamespace,
        parentResourcePath: params.parentResourcePath,
        resourceType: params.resourceType,
        resourceName: params.resourceName,
      }
    );
    return this.request<PolicyAssignmentListResult>(
      { method: "GET", path, query: this.query(params.filter) },
      options
    );
  }

  /** `PolicyAssignments_DeleteById` — deletes an assignment by its full ID. */
  async deletePolicyAssignmentById(
    params: PolicyAssignmentIdParams,
    options: RequestOptions = {}
  ): Promise<PolicyAssignment | undefined> {
    const path = fillPath("/{policyAssignmentId}", { policyAssignmentId: params.policyAssignmentId });
    return this.request<PolicyAssignment | undefined>({ method: "DELETE", path }, options);
  }

  /** `PolicyAssignments_GetById` — retrieves an assignment by its full ID. */
  async getPolicyAssignmentById(
    params: PolicyAssignmentIdParams,
    options: RequestOptions = {}
  ): Promise<PolicyAssignment> {
    const path = fillPath("/{policyAssignmentId}", { policyAssignmentId: params.policyAssignmentId });
    return this.request<PolicyAssignment>({ method: "GET", path }, options);
  }

  /** `PolicyAssignments_CreateById` — creates or updates an assignment by ID. */
  async createPolicyAssignmentById(
    params: CreateByIdParams,
    options: RequestOptions = {}
  ): Promise<PolicyAssignment> {
    const path = fillPath("/{policyAssignmentId}", { policyAssignmentId: params.policyAssignmentId });
    return this.request<PolicyAssignment>({ method: "PUT", path, body: params.body }, options);
  }

  /** `PolicyAssignments_Delete` — deletes an assignment by scope and name. */
  async deletePolicyAssignment(
    params: ScopedPolicyAssignmentParams,
    options: RequestOptions = {}
  ): Promise<PolicyAssignment | undefined> {
    const path = fillPath(
      "/{scope}/providers/Microsoft.Authorization/policyAssignments/{policyAssignmentName}",
      { scope: params.scope, policyAssignmentName: params.policyAssignmentName }
    );
    return this.request<PolicyAssignment | undefined>({ method: "DELETE", path }, options);
  }

  /** `PolicyAssignments_Get` — retrieves an assignment by scope and name. */
  async getPolicyAssignment(
    params: ScopedPolicyAssignmentParams,
    options: RequestOptions = {}
  ): Promise<PolicyAssignment> {
    const path = fillPath(
      "/{scope}/providers/Microsoft.Authorization/policyAssignments/{policyAssignmentName}",
      { scope: params.scope, policyAssignmentName: params.policyAssignmentName }
    );
    return this.request<PolicyAssignment>({ method: "GET", path }, options);
  }

  /** `PolicyAssignments_Create` — creates or updates an assignment by scope and name. */
  async createPolicyAssignment(
    params: CreateScopedParams,
    options: RequestOptions = {}
  ): Promise<PolicyAssignment> {
    const path = fillPath(
      "/{scope}/providers/Microsoft.Authorization/policyAssignments/{policyAssignmentName}",
      { scope: params.scope, policyAssignmentName: params.policyAssignmentName }
    );
    return this.request<PolicyAssignment>({ method: "PUT", path, body: params.body }, options);
  }

  private query(filter: string | undefined): Record<string, QueryValue> {
    return { "api-version": this.apiVersion, $filter: filter };
  }

  private async request<T>(spec: RequestSpec, options: RequestOptions): Promise<T> {
    const url = this.buildUrl(spec.path, spec.query);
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
        if (this.accessToken) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        let payload: string | undefined;
        if (spec.body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(spec.body);
        }

        const response = await this.fetchFn(url, {
          method: spec.method,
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
        throw new ApiError(`HTTP ${response.status} for ${spec.method} ${spec.path}`, response.status, parsed);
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
    throw new Error(`Request failed: ${spec.method} ${spec.path}`);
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
