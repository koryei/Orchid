/**
 * Zero-dependency TypeScript SDK for the Azure Search Management API
 * (`apisguru-apis-azure.com-search-2015-08-19-swagger`).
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
  { method: "GET", path: "/providers/Microsoft.Search/operations", operationId: "Operations_List" },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Search/checkNameAvailability",
    operationId: "Services_CheckNameAvailability",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Search/searchServices",
    operationId: "Services_ListBySubscription",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Search/searchServices",
    operationId: "Services_ListByResourceGroup",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Search/searchServices/{searchServiceName}",
    operationId: "Services_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Search/searchServices/{searchServiceName}",
    operationId: "Services_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Search/searchServices/{searchServiceName}",
    operationId: "Services_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Search/searchServices/{searchServiceName}",
    operationId: "Services_CreateOrUpdate",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Search/searchServices/{searchServiceName}/createQueryKey/{name}",
    operationId: "QueryKeys_Create",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Search/searchServices/{searchServiceName}/deleteQueryKey/{key}",
    operationId: "QueryKeys_Delete",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Search/searchServices/{searchServiceName}/listAdminKeys",
    operationId: "AdminKeys_Get",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Search/searchServices/{searchServiceName}/listQueryKeys",
    operationId: "QueryKeys_ListBySearchService",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Search/searchServices/{searchServiceName}/regenerateAdminKey/{keyKind}",
    operationId: "AdminKeys_Regenerate",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path parameters shared by every subscription-scoped operation. */
export interface SubscriptionPath {
  subscriptionId: string;
}

/** Path parameters for resource-group scoped operations. */
export interface ResourceGroupPath extends SubscriptionPath {
  resourceGroupName: string;
}

/** Path parameters for operations scoped to one Search service. */
export interface ServicePath extends ResourceGroupPath {
  searchServiceName: string;
}

/** Azure resource identity returned for a Search service. */
export interface Identity {
  readonly principalId?: string;
  readonly tenantId?: string;
  readonly type: "None" | "SystemAssigned";
}

/** Base type for all Azure resources. */
export interface Resource {
  readonly id?: string;
  readonly identity?: Identity;
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** Price tier and capacity limits of a Search service. */
export interface Sku {
  readonly name?:
    | "free"
    | "basic"
    | "standard"
    | "standard2"
    | "standard3"
    | "storage_optimized_l1"
    | "storage_optimized_l2";
}

/** Properties of a Search service. */
export interface SearchServiceProperties {
  readonly hostingMode?: "default" | "highDensity";
  readonly partitionCount?: number;
  readonly provisioningState?: "succeeded" | "provisioning" | "failed";
  readonly replicaCount?: number;
  readonly status?: "running" | "provisioning" | "deleting" | "degraded" | "disabled" | "error";
  readonly statusDetails?: string;
}

/** Describes an Azure Search service and its current state. */
export interface SearchService extends Resource {
  readonly properties?: SearchServiceProperties;
  readonly sku?: Sku;
}

/** Response containing a list of Azure Search services. */
export interface SearchServiceListResult {
  readonly value?: readonly SearchService[];
}

/** Input of the check name availability API. */
export interface CheckNameAvailabilityInput {
  readonly name: string;
  readonly type: "searchServices";
}

/** Output of the check name availability API. */
export interface CheckNameAvailabilityOutput {
  readonly message?: string;
  readonly nameAvailable?: boolean;
  readonly reason?: "Invalid" | "AlreadyExists";
}

/** Describes a particular API error with an error code and a message. */
export interface CloudErrorBody {
  readonly code?: string;
  readonly details?: readonly CloudErrorBody[];
  readonly message?: string;
  readonly target?: string;
}

/** Contains information about an API error. */
export interface CloudError {
  readonly error?: CloudErrorBody;
}

/** Describes an API key with query-only permissions. */
export interface QueryKey {
  readonly key?: string;
  readonly name?: string;
}

/** Response containing the query API keys for a Search service. */
export interface ListQueryKeysResult {
  readonly value?: readonly QueryKey[];
}

/** Response containing the primary and secondary admin API keys. */
export interface AdminKeyResult {
  readonly primaryKey?: string;
  readonly secondaryKey?: string;
}

/** Describes a REST API operation. */
export interface Operation {
  readonly display?: {
    readonly description?: string;
    readonly operation?: string;
    readonly provider?: string;
    readonly resource?: string;
  };
  readonly name?: string;
}

/** The result of the request to list REST API operations. */
export interface OperationListResult {
  readonly nextLink?: string;
  readonly value?: readonly Operation[];
}

/** Which admin key to regenerate. */
export type AdminKeyKind = "primary" | "secondary";

/** Per-request Azure management headers. */
export interface RequestOptions {
  signal?: AbortSignal;
  /** Sent as `x-ms-client-request-id` when provided. */
  clientRequestId?: string;
  /** Overrides the `api-version` query parameter for this call. */
  apiVersion?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** OAuth bearer token (Azure Active Directory `user_impersonation`). */
  accessToken?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** `api-version` query value (default `2015-08-19`). */
  apiVersion?: string;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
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
const DEFAULT_API_VERSION = "2015-08-19";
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

function segment(value: string, label: string): string {
  if (value.length === 0) {
    throw new Error(`Missing required path parameter: ${label}`);
  }
  return encodeURIComponent(value);
}

/**
 * Typed client for the Azure Search Management API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const keys = await client.adminKeysGet({ subscriptionId, resourceGroupName, searchServiceName });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly apiVersion: string;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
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

  /** `GET /providers/Microsoft.Search/operations` — list provider operations. */
  operationsList(options: RequestOptions = {}): Promise<OperationListResult> {
    return this.request<OperationListResult>("GET", "/providers/Microsoft.Search/operations", {}, undefined, options);
  }

  /** `POST /subscriptions/{subscriptionId}/providers/Microsoft.Search/checkNameAvailability`. */
  servicesCheckNameAvailability(
    params: SubscriptionPath,
    body: CheckNameAvailabilityInput,
    options: RequestOptions = {}
  ): Promise<CheckNameAvailabilityOutput> {
    return this.request<CheckNameAvailabilityOutput>(
      "POST",
      `/subscriptions/${segment(params.subscriptionId, "subscriptionId")}/providers/Microsoft.Search/checkNameAvailability`,
      {},
      body,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Search/searchServices`. */
  servicesListBySubscription(params: SubscriptionPath, options: RequestOptions = {}): Promise<SearchServiceListResult> {
    return this.request<SearchServiceListResult>(
      "GET",
      `/subscriptions/${segment(params.subscriptionId, "subscriptionId")}/providers/Microsoft.Search/searchServices`,
      {},
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Search/searchServices`. */
  servicesListByResourceGroup(
    params: ResourceGroupPath,
    options: RequestOptions = {}
  ): Promise<SearchServiceListResult> {
    return this.request<SearchServiceListResult>(
      "GET",
      `${this.groupPath(params)}/searchServices`,
      {},
      undefined,
      options
    );
  }

  /** `DELETE .../searchServices/{searchServiceName}`. */
  servicesDelete(params: ServicePath, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", `${this.servicePath(params)}`, {}, undefined, options);
  }

  /** `GET .../searchServices/{searchServiceName}`. */
  servicesGet(params: ServicePath, options: RequestOptions = {}): Promise<SearchService> {
    return this.request<SearchService>("GET", `${this.servicePath(params)}`, {}, undefined, options);
  }

  /** `PATCH .../searchServices/{searchServiceName}`. */
  servicesUpdate(params: ServicePath, body: SearchService, options: RequestOptions = {}): Promise<SearchService> {
    return this.request<SearchService>("PATCH", `${this.servicePath(params)}`, {}, body, options);
  }

  /** `PUT .../searchServices/{searchServiceName}`. */
  servicesCreateOrUpdate(
    params: ServicePath,
    body: SearchService,
    options: RequestOptions = {}
  ): Promise<SearchService> {
    return this.request<SearchService>("PUT", `${this.servicePath(params)}`, {}, body, options);
  }

  /** `POST .../searchServices/{searchServiceName}/createQueryKey/{name}`. */
  queryKeysCreate(
    params: ServicePath & { name: string },
    options: RequestOptions = {}
  ): Promise<QueryKey> {
    return this.request<QueryKey>(
      "POST",
      `${this.servicePath(params)}/createQueryKey/${segment(params.name, "name")}`,
      {},
      undefined,
      options
    );
  }

  /** `DELETE .../searchServices/{searchServiceName}/deleteQueryKey/{key}`. */
  queryKeysDelete(params: ServicePath & { key: string }, options: RequestOptions = {}): Promise<void> {
    return this.request<void>(
      "DELETE",
      `${this.servicePath(params)}/deleteQueryKey/${segment(params.key, "key")}`,
      {},
      undefined,
      options
    );
  }

  /** `POST .../searchServices/{searchServiceName}/listAdminKeys`. */
  adminKeysGet(params: ServicePath, options: RequestOptions = {}): Promise<AdminKeyResult> {
    return this.request<AdminKeyResult>("POST", `${this.servicePath(params)}/listAdminKeys`, {}, undefined, options);
  }

  /** `GET .../searchServices/{searchServiceName}/listQueryKeys`. */
  queryKeysListBySearchService(params: ServicePath, options: RequestOptions = {}): Promise<ListQueryKeysResult> {
    return this.request<ListQueryKeysResult>(
      "GET",
      `${this.servicePath(params)}/listQueryKeys`,
      {},
      undefined,
      options
    );
  }

  /** `POST .../searchServices/{searchServiceName}/regenerateAdminKey/{keyKind}`. */
  adminKeysRegenerate(
    params: ServicePath & { keyKind: AdminKeyKind },
    options: RequestOptions = {}
  ): Promise<AdminKeyResult> {
    return this.request<AdminKeyResult>(
      "POST",
      `${this.servicePath(params)}/regenerateAdminKey/${segment(params.keyKind, "keyKind")}`,
      {},
      undefined,
      options
    );
  }

  private groupPath(params: ResourceGroupPath): string {
    return `/subscriptions/${segment(params.subscriptionId, "subscriptionId")}/resourceGroups/${segment(
      params.resourceGroupName,
      "resourceGroupName"
    )}/providers/Microsoft.Search`;
  }

  private servicePath(params: ServicePath): string {
    return `${this.groupPath(params)}/searchServices/${segment(params.searchServiceName, "searchServiceName")}`;
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, { ...query, "api-version": options.apiVersion ?? this.apiVersion });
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
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        if (options.clientRequestId !== undefined) {
          headers.set("x-ms-client-request-id", sanitizeHeaderValue(options.clientRequestId));
        }

        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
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
