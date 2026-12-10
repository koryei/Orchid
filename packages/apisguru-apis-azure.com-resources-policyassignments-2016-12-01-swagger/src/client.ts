/**
 * Zero-dependency TypeScript SDK for the Azure Policy Assignments API
 * (`apisguru-apis-azure.com-resources-policyassignments-2016-12-01-swagger`).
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

/** Path parameters accepted by {@link PolicyClient.buildUrl}. */
export type PathParams = Record<string, string | number>;

/** Base shape of every Azure Resource Manager resource. */
export interface ArmResource {
  id?: string;
  name?: string;
  type?: string;
}

/** The policy assignment properties. */
export interface PolicyAssignmentProperties {
  /** This message will be part of response in case of policy violation. */
  description?: string;
  /** The display name of the policy assignment. */
  displayName?: string;
  /** Required if a parameter is used in policy rule. */
  parameters?: Record<string, unknown>;
  /** The ID of the policy definition. */
  policyDefinitionId?: string;
  /** The scope for the policy assignment. */
  scope?: string;
}

/** The policy assignment. */
export interface PolicyAssignment extends ArmResource {
  properties?: PolicyAssignmentProperties;
}

/** List of policy assignments. */
export interface PolicyAssignmentListResult {
  /** The URL to use for getting the next set of results. */
  nextLink?: string;
  /** An array of policy assignments. */
  value?: PolicyAssignment[];
}

/** The ARM error body returned for failed requests. */
export interface ArmErrorResponseBody {
  code?: string;
  message?: string;
}

/** The ARM error envelope returned for failed requests. */
export interface ArmErrorResponse {
  error?: ArmErrorResponseBody;
}

/** Constructor options for {@link PolicyClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** ARM API version, defaults to `2016-12-01`. */
  apiVersion?: string;
  /** Default subscription id used by subscription-scoped operations. */
  subscriptionId?: string;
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
export interface ListParams {
  subscriptionId?: string;
  filter?: string;
}

/** Options accepted by the resource-group-scoped list operation. */
export interface ListForResourceGroupParams extends ListParams {
  resourceGroupName: string;
}

/** Options accepted by the resource-scoped list operation. */
export interface ListForResourceParams extends ListForResourceGroupParams {
  resourceProviderNamespace: string;
  parentResourcePath: string;
  resourceType: string;
  resourceName: string;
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
const DEFAULT_API_VERSION = "2016-12-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const RAW_PATH_PARAMS = new Set<string>(["policyAssignmentId", "scope", "parentResourcePath", "resourceType"]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodePathValue(key: string, value: string | number): string {
  const raw = String(value);
  if (/[\r\n]/.test(raw)) {
    throw new Error(`Invalid CRLF sequence in path parameter: ${key}`);
  }
  if (!RAW_PATH_PARAMS.has(key)) {
    if (raw.length === 0) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    if (raw.includes("/") || raw.includes("\\") || raw.includes("..")) {
      throw new Error(`Unsafe path parameter: ${key}`);
    }
    return encodeURIComponent(raw);
  }
  return raw
    .split("/")
    .filter((segment) => segment.length > 0)
    .map((segment) => {
      if (segment === "." || segment === "..") {
        throw new Error(`Unsafe path parameter: ${key}`);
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

/**
 * Typed client for the Azure Policy Assignments API.
 *
 * @example
 * const client = new PolicyClient({ subscriptionId: process.env.AZURE_SUBSCRIPTION_ID });
 * const assignments = await client.list();
 */
export class PolicyClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  readonly subscriptionId: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.subscriptionId = options.subscriptionId;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Expand a path template into a same-origin URL. */
  buildUrl(
    pathTemplate: string,
    pathParams: PathParams = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const base = this.baseUrl.replace(/\/+$/, "");
    const expanded = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return encodePathValue(key, value);
    });
    const url = new URL(`${base}${expanded.startsWith("/") ? expanded : `/${expanded}`}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  private subscriptionOf(subscriptionId: string | undefined): string {
    const resolved = subscriptionId ?? this.subscriptionId;
    if (!resolved) {
      throw new Error("Missing required path parameter: subscriptionId");
    }
    return resolved;
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Authorization/policyAssignments`. */
  async list(params: ListParams = {}, options: RequestOptions = {}): Promise<PolicyAssignmentListResult> {
    const subscriptionId = this.subscriptionOf(params.subscriptionId);
    return this.request<PolicyAssignmentListResult>(
      "GET",
      "/subscriptions/{subscriptionId}/providers/Microsoft.Authorization/policyAssignments",
      { subscriptionId },
      { $filter: params.filter },
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Authorization/policyAssignments`. */
  async listForResourceGroup(
    params: ListForResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<PolicyAssignmentListResult> {
    const subscriptionId = this.subscriptionOf(params.subscriptionId);
    return this.request<PolicyAssignmentListResult>(
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Authorization/policyAssignments",
      { subscriptionId, resourceGroupName: params.resourceGroupName },
      { $filter: params.filter },
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}/providers/Microsoft.Authorization/policyAssignments`. */
  async listForResource(
    params: ListForResourceParams,
    options: RequestOptions = {}
  ): Promise<PolicyAssignmentListResult> {
    const subscriptionId = this.subscriptionOf(params.subscriptionId);
    return this.request<PolicyAssignmentListResult>(
      "GET",
      "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}/providers/Microsoft.Authorization/policyAssignments",
      {
        subscriptionId,
        resourceGroupName: params.resourceGroupName,
        resourceProviderNamespace: params.resourceProviderNamespace,
        parentResourcePath: params.parentResourcePath,
        resourceType: params.resourceType,
        resourceName: params.resourceName,
      },
      { $filter: params.filter },
      undefined,
      options
    );
  }

  /** `DELETE /{policyAssignmentId}` — deletes a policy assignment by ID. */
  async deleteById(policyAssignmentId: string, options: RequestOptions = {}): Promise<PolicyAssignment> {
    return this.request<PolicyAssignment>(
      "DELETE",
      "/{policyAssignmentId}",
      { policyAssignmentId },
      {},
      undefined,
      options
    );
  }

  /** `GET /{policyAssignmentId}` — gets a policy assignment by ID. */
  async getById(policyAssignmentId: string, options: RequestOptions = {}): Promise<PolicyAssignment> {
    return this.request<PolicyAssignment>(
      "GET",
      "/{policyAssignmentId}",
      { policyAssignmentId },
      {},
      undefined,
      options
    );
  }

  /** `PUT /{policyAssignmentId}` — creates a policy assignment by ID. */
  async createById(
    policyAssignmentId: string,
    body: PolicyAssignment,
    options: RequestOptions = {}
  ): Promise<PolicyAssignment> {
    return this.request<PolicyAssignment>(
      "PUT",
      "/{policyAssignmentId}",
      { policyAssignmentId },
      {},
      body,
      options
    );
  }

  /** `DELETE /{scope}/providers/Microsoft.Authorization/policyAssignments/{policyAssignmentName}`. */
  async delete(
    scope: string,
    policyAssignmentName: string,
    options: RequestOptions = {}
  ): Promise<PolicyAssignment | undefined> {
    return this.request<PolicyAssignment | undefined>(
      "DELETE",
      "/{scope}/providers/Microsoft.Authorization/policyAssignments/{policyAssignmentName}",
      { scope, policyAssignmentName },
      {},
      undefined,
      options
    );
  }

  /** `GET /{scope}/providers/Microsoft.Authorization/policyAssignments/{policyAssignmentName}`. */
  async get(scope: string, policyAssignmentName: string, options: RequestOptions = {}): Promise<PolicyAssignment> {
    return this.request<PolicyAssignment>(
      "GET",
      "/{scope}/providers/Microsoft.Authorization/policyAssignments/{policyAssignmentName}",
      { scope, policyAssignmentName },
      {},
      undefined,
      options
    );
  }

  /** `PUT /{scope}/providers/Microsoft.Authorization/policyAssignments/{policyAssignmentName}`. */
  async create(
    scope: string,
    policyAssignmentName: string,
    body: PolicyAssignment,
    options: RequestOptions = {}
  ): Promise<PolicyAssignment> {
    return this.request<PolicyAssignment>(
      "PUT",
      "/{scope}/providers/Microsoft.Authorization/policyAssignments/{policyAssignmentName}",
      { scope, policyAssignmentName },
      {},
      body,
      options
    );
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    pathParams: PathParams,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(pathTemplate, pathParams, { ...query, "api-version": this.apiVersion });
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
        let payload: string | undefined;
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        let parsed: unknown;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text);
          } catch {
            if (response.ok) {
              throw new ApiError("Malformed JSON response", response.status, text);
            }
            parsed = text;
          }
        }

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${pathTemplate}`, response.status, parsed);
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
    throw new Error(`Request failed: ${method} ${pathTemplate}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new PolicyClient(options)`. */
export function createClient(options: ClientOptions = {}): PolicyClient {
  return new PolicyClient(options);
}
