/**
 * Zero-dependency TypeScript SDK for the Azure Policy Assignments API
 * (`apisguru-apis-azure.com-resources-policyassignments-2019-01-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Default API root taken from the OpenAPI `servers` entry. */
export const DEFAULT_BASE_URL = "https://management.azure.com";

/** Default Azure Resource Manager API version for this document. */
export const API_VERSION = "2019-01-01";

const PATH_LIST = "/subscriptions/{subscriptionId}/providers/Microsoft.Authorization/policyAssignments";
const PATH_LIST_RESOURCE_GROUP =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Authorization/policyAssignments";
const PATH_LIST_RESOURCE =
  "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}/providers/Microsoft.Authorization/policyAssignments";
const PATH_BY_ID = "/{policyAssignmentId}";
const PATH_BY_SCOPE = "/{scope}/providers/Microsoft.Authorization/policyAssignments/{policyAssignmentName}";

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: PATH_LIST, operationId: "PolicyAssignments_List" },
  { method: "GET", path: PATH_LIST_RESOURCE_GROUP, operationId: "PolicyAssignments_ListForResourceGroup" },
  { method: "GET", path: PATH_LIST_RESOURCE, operationId: "PolicyAssignments_ListForResource" },
  { method: "DELETE", path: PATH_BY_ID, operationId: "PolicyAssignments_DeleteById" },
  { method: "GET", path: PATH_BY_ID, operationId: "PolicyAssignments_GetById" },
  { method: "PUT", path: PATH_BY_ID, operationId: "PolicyAssignments_CreateById" },
  { method: "DELETE", path: PATH_BY_SCOPE, operationId: "PolicyAssignments_Delete" },
  { method: "GET", path: PATH_BY_SCOPE, operationId: "PolicyAssignments_Get" },
  { method: "PUT", path: PATH_BY_SCOPE, operationId: "PolicyAssignments_Create" },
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

/** Identity for the resource. */
export interface Identity {
  readonly principalId?: string;
  readonly tenantId?: string;
  readonly type?: "SystemAssigned" | "None";
}

/** The policy sku. */
export interface PolicySku {
  readonly name: string;
  readonly tier?: string;
}

/** The policy assignment. */
export interface PolicyAssignment {
  readonly id?: string;
  readonly identity?: Identity;
  readonly location?: string;
  readonly name?: string;
  readonly properties?: PolicyAssignmentProperties;
  readonly sku?: PolicySku;
  readonly type?: string;
}

/** List of policy assignments. */
export interface PolicyAssignmentListResult {
  readonly nextLink?: string;
  readonly value?: readonly PolicyAssignment[];
}

/** Error response returned by Azure Resource Manager. */
export interface ErrorResponse {
  readonly errorCode?: string;
  readonly errorMessage?: string;
  readonly httpStatus?: string;
}

/** Parameters shared by subscription-scoped list operations. */
export interface SubscriptionParams {
  readonly subscriptionId: string;
  readonly filter?: string;
}

/** Parameters for `PolicyAssignments_ListForResourceGroup`. */
export interface ResourceGroupParams extends SubscriptionParams {
  readonly resourceGroupName: string;
}

/** Parameters for `PolicyAssignments_ListForResource`. */
export interface ResourceParams extends ResourceGroupParams {
  readonly resourceProviderNamespace: string;
  readonly parentResourcePath: string;
  readonly resourceType: string;
  readonly resourceName: string;
}

/** Parameters addressing an assignment by its full ID. */
export interface ByIdParams {
  readonly policyAssignmentId: string;
}

/** Parameters addressing an assignment by scope and name. */
export interface ScopeParams {
  readonly scope: string;
  readonly policyAssignmentName: string;
}

/** Parameters for `PolicyAssignments_CreateById`. */
export interface CreateByIdParams extends ByIdParams {
  readonly body: PolicyAssignment;
}

/** Parameters for `PolicyAssignments_Create`. */
export interface CreateParams extends ScopeParams {
  readonly body: PolicyAssignment;
}

/** Constructor options for {@link PolicyAssignmentsClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value (default `2019-01-01`). */
  apiVersion?: string;
  /** OAuth2 bearer token sent as `Authorization: Bearer <token>`. */
  bearerToken?: string;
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
  readonly signal?: AbortSignal;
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

const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

/**
 * Path parameters marked `x-ms-skip-url-encoding` in the OpenAPI document.
 * They may contain slashes (resource IDs, scopes, parent paths) and are not
 * percent-encoded.
 */
const RAW_PATH_PARAMS: ReadonlySet<string> = new Set([
  "policyAssignmentId",
  "scope",
  "parentResourcePath",
  "resourceType",
]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function normalizeRawPathValue(name: string, value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error(`Invalid control character in path parameter: ${name}`);
  }
  const trimmed = value.replace(/^\/+/, "");
  if (trimmed.split("/").some((segment) => segment === ".." || segment === ".")) {
    throw new Error(`Path traversal blocked in parameter: ${name}`);
  }
  return trimmed;
}

function fillPath(template: string, params: Record<string, string | undefined>): string {
  return template.replace(/\{([^}]+)\}/g, (_match: string, name: string) => {
    const value = params[name];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${name}`);
    }
    if (RAW_PATH_PARAMS.has(name)) {
      return normalizeRawPathValue(name, value);
    }
    if (value === "") {
      throw new Error(`Empty path parameter: ${name}`);
    }
    return encodeURIComponent(value);
  });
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
 * Typed client for the Azure Policy Assignments API.
 *
 * @example
 * const client = new PolicyAssignmentsClient({ bearerToken: token });
 * const assignments = await client.listPolicyAssignments({ subscriptionId });
 */
export class PolicyAssignmentsClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly bearerToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? API_VERSION;
    this.bearerToken = options.bearerToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a concrete API path. */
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

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Authorization/policyAssignments` */
  async listPolicyAssignments(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<PolicyAssignmentListResult> {
    return this.request<PolicyAssignmentListResult>(
      "GET",
      PATH_LIST,
      { subscriptionId: params.subscriptionId },
      { $filter: params.filter },
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Authorization/policyAssignments` */
  async listPolicyAssignmentsForResourceGroup(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<PolicyAssignmentListResult> {
    return this.request<PolicyAssignmentListResult>(
      "GET",
      PATH_LIST_RESOURCE_GROUP,
      { subscriptionId: params.subscriptionId, resourceGroupName: params.resourceGroupName },
      { $filter: params.filter },
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourcegroups/.../policyAssignments` */
  async listPolicyAssignmentsForResource(
    params: ResourceParams,
    options: RequestOptions = {}
  ): Promise<PolicyAssignmentListResult> {
    return this.request<PolicyAssignmentListResult>(
      "GET",
      PATH_LIST_RESOURCE,
      {
        subscriptionId: params.subscriptionId,
        resourceGroupName: params.resourceGroupName,
        resourceProviderNamespace: params.resourceProviderNamespace,
        parentResourcePath: params.parentResourcePath,
        resourceType: params.resourceType,
        resourceName: params.resourceName,
      },
      { $filter: params.filter },
      options
    );
  }

  /** `DELETE /{policyAssignmentId}` */
  async deletePolicyAssignmentById(
    params: ByIdParams,
    options: RequestOptions = {}
  ): Promise<PolicyAssignment | undefined> {
    return this.request<PolicyAssignment | undefined>(
      "DELETE",
      PATH_BY_ID,
      { policyAssignmentId: params.policyAssignmentId },
      {},
      options
    );
  }

  /** `GET /{policyAssignmentId}` */
  async getPolicyAssignmentById(params: ByIdParams, options: RequestOptions = {}): Promise<PolicyAssignment> {
    return this.request<PolicyAssignment>(
      "GET",
      PATH_BY_ID,
      { policyAssignmentId: params.policyAssignmentId },
      {},
      options
    );
  }

  /** `PUT /{policyAssignmentId}` */
  async createPolicyAssignmentById(
    params: CreateByIdParams,
    options: RequestOptions = {}
  ): Promise<PolicyAssignment> {
    return this.request<PolicyAssignment>(
      "PUT",
      PATH_BY_ID,
      { policyAssignmentId: params.policyAssignmentId },
      {},
      { ...options, body: params.body }
    );
  }

  /** `DELETE /{scope}/providers/Microsoft.Authorization/policyAssignments/{policyAssignmentName}` */
  async deletePolicyAssignment(
    params: ScopeParams,
    options: RequestOptions = {}
  ): Promise<PolicyAssignment | undefined> {
    return this.request<PolicyAssignment | undefined>(
      "DELETE",
      PATH_BY_SCOPE,
      { scope: params.scope, policyAssignmentName: params.policyAssignmentName },
      {},
      options
    );
  }

  /** `GET /{scope}/providers/Microsoft.Authorization/policyAssignments/{policyAssignmentName}` */
  async getPolicyAssignment(params: ScopeParams, options: RequestOptions = {}): Promise<PolicyAssignment> {
    return this.request<PolicyAssignment>(
      "GET",
      PATH_BY_SCOPE,
      { scope: params.scope, policyAssignmentName: params.policyAssignmentName },
      {},
      options
    );
  }

  /** `PUT /{scope}/providers/Microsoft.Authorization/policyAssignments/{policyAssignmentName}` */
  async createPolicyAssignment(params: CreateParams, options: RequestOptions = {}): Promise<PolicyAssignment> {
    return this.request<PolicyAssignment>(
      "PUT",
      PATH_BY_SCOPE,
      { scope: params.scope, policyAssignmentName: params.policyAssignmentName },
      {},
      { ...options, body: params.body }
    );
  }

  private async request<T>(
    method: string,
    template: string,
    pathParams: Record<string, string | undefined>,
    query: Record<string, QueryValue>,
    options: RequestOptions & { readonly body?: unknown } = {}
  ): Promise<T> {
    const path = fillPath(template, pathParams);
    const url = this.buildUrl(path, { "api-version": this.apiVersion, ...query });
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
        if (this.bearerToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.bearerToken)}`);
        }
        let payload: string | undefined;
        if (options.body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(options.body);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          signal: controller.signal,
          body: payload,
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

/** Convenience factory mirroring `new PolicyAssignmentsClient(options)`. */
export function createClient(options: ClientOptions = {}): PolicyAssignmentsClient {
  return new PolicyAssignmentsClient(options);
}
