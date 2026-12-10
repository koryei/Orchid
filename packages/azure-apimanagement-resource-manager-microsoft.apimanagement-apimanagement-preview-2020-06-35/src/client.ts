/**
 * Zero-dependency TypeScript SDK for the Azure API Management resource
 * management API (`2020-06-01-preview`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SERVICE_COLLECTION =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service";
const SERVICE_RESOURCE = `${SERVICE_COLLECTION}/{serviceName}`;
const SUBSCRIPTION_PROVIDER = "/subscriptions/{subscriptionId}/providers/Microsoft.ApiManagement";

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/providers/Microsoft.ApiManagement/operations", operationId: "ApiManagementOperations_List" },
  {
    method: "GET",
    path: `${SERVICE_RESOURCE}/skus`,
    operationId: "ApiManagementServiceSkus_ListAvailableServiceSkus",
  },
  { method: "POST", path: `${SERVICE_RESOURCE}/restore`, operationId: "ApiManagementService_Restore" },
  { method: "POST", path: `${SERVICE_RESOURCE}/backup`, operationId: "ApiManagementService_Backup" },
  { method: "PUT", path: SERVICE_RESOURCE, operationId: "ApiManagementService_CreateOrUpdate" },
  { method: "PATCH", path: SERVICE_RESOURCE, operationId: "ApiManagementService_Update" },
  { method: "GET", path: SERVICE_RESOURCE, operationId: "ApiManagementService_Get" },
  { method: "DELETE", path: SERVICE_RESOURCE, operationId: "ApiManagementService_Delete" },
  { method: "GET", path: SERVICE_COLLECTION, operationId: "ApiManagementService_ListByResourceGroup" },
  { method: "GET", path: SUBSCRIPTION_PROVIDER + "/service", operationId: "ApiManagementService_List" },
  { method: "POST", path: `${SERVICE_RESOURCE}/getssotoken`, operationId: "ApiManagementService_GetSsoToken" },
  {
    method: "POST",
    path: `${SUBSCRIPTION_PROVIDER}/checkNameAvailability`,
    operationId: "ApiManagementService_CheckNameAvailability",
  },
  {
    method: "POST",
    path: `${SUBSCRIPTION_PROVIDER}/getDomainOwnershipIdentifier`,
    operationId: "ApiManagementService_GetDomainOwnershipIdentifier",
  },
  {
    method: "POST",
    path: `${SERVICE_RESOURCE}/applynetworkconfigurationupdates`,
    operationId: "ApiManagementService_ApplyNetworkConfigurationUpdates",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path placeholder values keyed by placeholder name. */
export type PathParams = Readonly<Record<string, string | number>>;

/** Loosely typed JSON document returned by the management API. */
export type JsonObject = Record<string, unknown>;

/** Constructor options for {@link ApiManagementClient}. */
export interface ClientOptions {
  /** API root, defaults to `https://management.azure.com`. */
  baseUrl?: string;
  /** Subscription id used by operations that address a subscription. */
  subscriptionId?: string;
  /** OAuth2 bearer token forwarded as `Authorization: Bearer <token>`. */
  accessToken?: string;
  /** API version query value (default `2020-06-01-preview`). */
  apiVersion?: string;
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

/** Per-call options shared by every typed method. */
export interface RequestOptions {
  signal?: AbortSignal;
  /** Overrides the client-wide API version for this call. */
  apiVersion?: string;
}

/** Extra knobs for the low-level {@link ApiManagementClient.request}. */
export interface CallOptions extends RequestOptions {
  pathParams?: PathParams;
  query?: Record<string, QueryValue>;
  body?: unknown;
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

/** Path parameters identifying an API Management service resource. */
export interface ServiceParams {
  subscriptionId?: string;
  resourceGroupName: string;
  serviceName: string;
}

/** Path parameters identifying a resource group scoped collection. */
export interface ResourceGroupParams {
  subscriptionId?: string;
  resourceGroupName: string;
}

/** Parameters accepted by {@link ApiManagementClient.checkNameAvailability}. */
export interface NameAvailabilityParams {
  subscriptionId?: string;
  name: string;
}

/** SKU properties of an API Management service. */
export interface ServiceSkuProperties {
  name: "Developer" | "Standard" | "Premium" | "Basic" | "Consumption" | "Isolated";
  capacity: number;
}

/** Describes an available API Management SKU. */
export interface ResourceSkuResult {
  resourceType?: string;
  sku?: { name?: string };
  capacity?: { minimum?: number; maximum?: number; default?: number; scaleType?: string };
}

/** Response of the SKU listing operation. */
export interface ResourceSkuResults {
  value: ResourceSkuResult[];
  nextLink?: string;
}

/** REST API operation descriptor. */
export interface Operation {
  name?: string;
  display?: { provider?: string; operation?: string; resource?: string; description?: string };
  origin?: string;
  properties?: JsonObject;
}

/** Response of the operations listing operation. */
export interface OperationListResult {
  value?: Operation[];
  nextLink?: string;
}

/** A single API Management service resource. */
export interface ApiManagementServiceResource {
  id?: string;
  name?: string;
  type?: string;
  tags?: Record<string, string>;
  location: string;
  etag?: string;
  sku: ServiceSkuProperties;
  properties: JsonObject;
  identity?: JsonObject;
  zones?: string[];
}

/** Paged list of API Management services. */
export interface ApiManagementServiceListResult {
  value: ApiManagementServiceResource[];
  nextLink?: string;
}

/** Response of the SSO token operation. */
export interface ApiManagementServiceGetSsoTokenResult {
  redirectUri?: string;
}

/** Response of the name availability operation. */
export interface ApiManagementServiceNameAvailabilityResult {
  nameAvailable?: boolean;
  message?: string;
  reason?: "Valid" | "Invalid" | "AlreadyExists";
}

/** Response of the domain ownership identifier operation. */
export interface ApiManagementServiceGetDomainOwnershipIdentifierResult {
  domainOwnershipIdentifier?: string;
}

/** Result of a long-running operation that may answer `202` with no body. */
export type OperationResult<T> = T | undefined;

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2020-06-01-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const PLACEHOLDER = /\{([A-Za-z0-9_]+)\}/g;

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

/**
 * Typed client for the Azure API Management resource management API.
 *
 * @example
 * const client = new ApiManagementClient({ accessToken, subscriptionId });
 * const services = await client.listServices();
 */
export class ApiManagementClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  readonly subscriptionId: string | undefined;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.subscriptionId = options.subscriptionId;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Expand `{placeholder}` segments of an OpenAPI path template. */
  expandPath(template: string, params: PathParams = {}): string {
    return template.replace(PLACEHOLDER, (_match: string, name: string): string => {
      const value = params[name];
      if (value === undefined || value === null || String(value).length === 0) {
        throw new Error(`Missing path parameter: ${name}`);
      }
      return encodeURIComponent(String(value));
    });
  }

  /** Build a same-origin URL for an endpoint path. */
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

  /** Low-level typed request used by every generated operation method. */
  async request<T>(method: string, pathTemplate: string, options: CallOptions = {}): Promise<T> {
    const path = this.expandPath(pathTemplate, options.pathParams);
    const url = this.buildUrl(path, {
      "api-version": options.apiVersion ?? this.apiVersion,
      ...(options.query ?? {}),
    });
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
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (options.body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(options.body);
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

  private subscription(subscriptionId?: string): string {
    const value = subscriptionId ?? this.subscriptionId;
    if (!value) {
      throw new Error("Missing subscriptionId");
    }
    return value;
  }

  private servicePath(params: ServiceParams): PathParams {
    return {
      subscriptionId: this.subscription(params.subscriptionId),
      resourceGroupName: params.resourceGroupName,
      serviceName: params.serviceName,
    };
  }

  /** `GET /providers/Microsoft.ApiManagement/operations` */
  listOperations(options: RequestOptions = {}): Promise<OperationListResult> {
    return this.request<OperationListResult>("GET", "/providers/Microsoft.ApiManagement/operations", options);
  }

  /** `GET .../service/{serviceName}/skus` */
  listAvailableServiceSkus(params: ServiceParams, options: RequestOptions = {}): Promise<ResourceSkuResults> {
    return this.request<ResourceSkuResults>("GET", `${SERVICE_RESOURCE}/skus`, {
      ...options,
      pathParams: this.servicePath(params),
    });
  }

  /** `POST .../service/{serviceName}/restore` */
  restore(
    params: ServiceParams,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<OperationResult<ApiManagementServiceResource>> {
    return this.request<OperationResult<ApiManagementServiceResource>>("POST", `${SERVICE_RESOURCE}/restore`, {
      ...options,
      pathParams: this.servicePath(params),
      body,
    });
  }

  /** `POST .../service/{serviceName}/backup` */
  backup(
    params: ServiceParams,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<OperationResult<ApiManagementServiceResource>> {
    return this.request<OperationResult<ApiManagementServiceResource>>("POST", `${SERVICE_RESOURCE}/backup`, {
      ...options,
      pathParams: this.servicePath(params),
      body,
    });
  }

  /** `PUT .../service/{serviceName}` */
  createOrUpdate(
    params: ServiceParams,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<OperationResult<ApiManagementServiceResource>> {
    return this.request<OperationResult<ApiManagementServiceResource>>("PUT", SERVICE_RESOURCE, {
      ...options,
      pathParams: this.servicePath(params),
      body,
    });
  }

  /** `PATCH .../service/{serviceName}` */
  update(
    params: ServiceParams,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<OperationResult<ApiManagementServiceResource>> {
    return this.request<OperationResult<ApiManagementServiceResource>>("PATCH", SERVICE_RESOURCE, {
      ...options,
      pathParams: this.servicePath(params),
      body,
    });
  }

  /** `GET .../service/{serviceName}` */
  getService(params: ServiceParams, options: RequestOptions = {}): Promise<ApiManagementServiceResource> {
    return this.request<ApiManagementServiceResource>("GET", SERVICE_RESOURCE, {
      ...options,
      pathParams: this.servicePath(params),
    });
  }

  /** `DELETE .../service/{serviceName}` */
  deleteService(params: ServiceParams, options: RequestOptions = {}): Promise<OperationResult<ApiManagementServiceResource>> {
    return this.request<OperationResult<ApiManagementServiceResource>>("DELETE", SERVICE_RESOURCE, {
      ...options,
      pathParams: this.servicePath(params),
    });
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service` */
  listByResourceGroup(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<ApiManagementServiceListResult> {
    return this.request<ApiManagementServiceListResult>("GET", SERVICE_COLLECTION, {
      ...options,
      pathParams: {
        subscriptionId: this.subscription(params.subscriptionId),
        resourceGroupName: params.resourceGroupName,
      },
    });
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.ApiManagement/service` */
  listServices(
    params: { subscriptionId?: string } = {},
    options: RequestOptions = {}
  ): Promise<ApiManagementServiceListResult> {
    return this.request<ApiManagementServiceListResult>("GET", `${SUBSCRIPTION_PROVIDER}/service`, {
      ...options,
      pathParams: { subscriptionId: this.subscription(params.subscriptionId) },
    });
  }

  /** `POST .../service/{serviceName}/getssotoken` */
  getSsoToken(params: ServiceParams, options: RequestOptions = {}): Promise<ApiManagementServiceGetSsoTokenResult> {
    return this.request<ApiManagementServiceGetSsoTokenResult>("POST", `${SERVICE_RESOURCE}/getssotoken`, {
      ...options,
      pathParams: this.servicePath(params),
    });
  }

  /** `POST /subscriptions/{subscriptionId}/providers/Microsoft.ApiManagement/checkNameAvailability` */
  checkNameAvailability(
    params: NameAvailabilityParams,
    options: RequestOptions = {}
  ): Promise<ApiManagementServiceNameAvailabilityResult> {
    return this.request<ApiManagementServiceNameAvailabilityResult>(
      "POST",
      `${SUBSCRIPTION_PROVIDER}/checkNameAvailability`,
      {
        ...options,
        pathParams: { subscriptionId: this.subscription(params.subscriptionId) },
        body: { name: params.name },
      }
    );
  }

  /** `POST /subscriptions/{subscriptionId}/providers/Microsoft.ApiManagement/getDomainOwnershipIdentifier` */
  getDomainOwnershipIdentifier(
    params: { subscriptionId?: string } = {},
    options: RequestOptions = {}
  ): Promise<ApiManagementServiceGetDomainOwnershipIdentifierResult> {
    return this.request<ApiManagementServiceGetDomainOwnershipIdentifierResult>(
      "POST",
      `${SUBSCRIPTION_PROVIDER}/getDomainOwnershipIdentifier`,
      { ...options, pathParams: { subscriptionId: this.subscription(params.subscriptionId) } }
    );
  }

  /** `POST .../service/{serviceName}/applynetworkconfigurationupdates` */
  applyNetworkConfigurationUpdates(
    params: ServiceParams,
    body: JsonObject = {},
    options: RequestOptions = {}
  ): Promise<OperationResult<ApiManagementServiceResource>> {
    return this.request<OperationResult<ApiManagementServiceResource>>(
      "POST",
      `${SERVICE_RESOURCE}/applynetworkconfigurationupdates`,
      { ...options, pathParams: this.servicePath(params), body }
    );
  }
}

/** Convenience factory mirroring `new ApiManagementClient(options)`. */
export function createClient(options: ClientOptions = {}): ApiManagementClient {
  return new ApiManagementClient(options);
}
