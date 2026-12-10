/**
 * Zero-dependency TypeScript SDK for the Azure API Management resource
 * manager REST API (`2021-04-01-preview`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SERVICE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const SERVICE_COLLECTION_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service";
const SUBSCRIPTION_SERVICE_COLLECTION_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.ApiManagement/service";

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "GET",
    path: "/providers/Microsoft.ApiManagement/operations",
    operationId: "ApiManagementOperations_List",
  },
  {
    method: "GET",
    path: `${SERVICE_PATH}/skus`,
    operationId: "ApiManagementServiceSkus_ListAvailableServiceSkus",
  },
  { method: "POST", path: `${SERVICE_PATH}/restore`, operationId: "ApiManagementService_Restore" },
  { method: "POST", path: `${SERVICE_PATH}/backup`, operationId: "ApiManagementService_Backup" },
  { method: "PUT", path: SERVICE_PATH, operationId: "ApiManagementService_CreateOrUpdate" },
  { method: "PATCH", path: SERVICE_PATH, operationId: "ApiManagementService_Update" },
  { method: "GET", path: SERVICE_PATH, operationId: "ApiManagementService_Get" },
  { method: "DELETE", path: SERVICE_PATH, operationId: "ApiManagementService_Delete" },
  {
    method: "GET",
    path: SERVICE_COLLECTION_PATH,
    operationId: "ApiManagementService_ListByResourceGroup",
  },
  { method: "GET", path: SUBSCRIPTION_SERVICE_COLLECTION_PATH, operationId: "ApiManagementService_List" },
  { method: "POST", path: `${SERVICE_PATH}/getssotoken`, operationId: "ApiManagementService_GetSsoToken" },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.ApiManagement/checkNameAvailability",
    operationId: "ApiManagementService_CheckNameAvailability",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.ApiManagement/getDomainOwnershipIdentifier",
    operationId: "ApiManagementService_GetDomainOwnershipIdentifier",
  },
  {
    method: "POST",
    path: `${SERVICE_PATH}/applynetworkconfigurationupdates`,
    operationId: "ApiManagementService_ApplyNetworkConfigurationUpdates",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to `https://management.azure.com`. */
  baseUrl?: string;
  /** Default Azure subscription id used to fill `{subscriptionId}`. */
  subscriptionId?: string;
  /** Control-plane API version, defaults to `2021-04-01-preview`. */
  apiVersion?: string;
  /** Extra headers merged into every request (for example a bearer token). */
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
  /** Subscription id overriding the client default. */
  subscriptionId?: string;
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

/** Identity attached to an API Management service. */
export interface ApiManagementServiceIdentity {
  type: "SystemAssigned" | "UserAssigned" | "SystemAssigned, UserAssigned" | "None";
  principalId?: string;
  tenantId?: string;
  userAssignedIdentities?: Record<string, UserIdentityProperties>;
}

/** A user assigned identity reference. */
export interface UserIdentityProperties {
  principalId?: string;
  clientId?: string;
}

/** SKU of an API Management service. */
export interface ApiManagementServiceSkuProperties {
  name: "Developer" | "Standard" | "Premium" | "Basic" | "Consumption" | "Isolated";
  capacity: number;
}

/** Mutable properties of an API Management service. */
export interface ApiManagementServiceProperties {
  publisherEmail: string;
  publisherName: string;
  notificationSenderEmail?: string;
  virtualNetworkType?: "None" | "External" | "Internal";
  publicNetworkAccess?: "Enabled" | "Disabled";
  enableClientCertificate?: boolean;
  disableGateway?: boolean;
  restore?: boolean;
  [key: string]: unknown;
}

/** A single API Management service resource. */
export interface ApiManagementServiceResource {
  location: string;
  sku: ApiManagementServiceSkuProperties;
  properties: ApiManagementServiceProperties;
  identity?: ApiManagementServiceIdentity;
  zones?: string[];
  etag?: string;
  id?: string;
  name?: string;
  type?: string;
  tags?: Record<string, string>;
}

/** Parameters accepted by the update (PATCH) operation. */
export interface ApiManagementServiceUpdateParameters {
  properties?: Partial<ApiManagementServiceProperties>;
  sku?: ApiManagementServiceSkuProperties;
  identity?: ApiManagementServiceIdentity;
  zones?: string[];
  tags?: Record<string, string>;
}

/** Parameters for backup/restore operations. */
export interface ApiManagementServiceBackupRestoreParameters {
  storageAccount: string;
  containerName: string;
  backupName: string;
  accessType?: "AccessKey" | "SystemAssignedManagedIdentity" | "UserAssignedManagedIdentity";
  accessKey?: string;
  clientId?: string;
}

/** Parameters for the checkNameAvailability operation. */
export interface ApiManagementServiceCheckNameAvailabilityParameters {
  name: string;
}

/** Parameters for the applynetworkconfigurationupdates operation. */
export interface ApiManagementServiceApplyNetworkConfigurationParameters {
  location?: string;
}

/** Result of the checkNameAvailability operation. */
export interface ApiManagementServiceNameAvailabilityResult {
  nameAvailable?: boolean;
  message?: string;
  reason?: "Valid" | "Invalid" | "AlreadyExists";
}

/** Result of the getssotoken operation. */
export interface ApiManagementServiceGetSsoTokenResult {
  redirectUri?: string;
}

/** Result of the getDomainOwnershipIdentifier operation. */
export interface ApiManagementServiceGetDomainOwnershipIdentifierResult {
  domainOwnershipIdentifier?: string;
}

/** Paged list of API Management services. */
export interface ApiManagementServiceListResult {
  value: ApiManagementServiceResource[];
  nextLink?: string;
}

/** Display metadata of a REST operation. */
export interface OperationDisplay {
  provider?: string;
  operation?: string;
  resource?: string;
  description?: string;
}

/** One REST operation of the Microsoft.ApiManagement provider. */
export interface Operation {
  name?: string;
  display?: OperationDisplay;
  origin?: string;
  properties?: Record<string, unknown>;
}

/** Paged list of provider operations. */
export interface OperationListResult {
  value?: Operation[];
  nextLink?: string;
}

/** Capacity information of a SKU. */
export interface ResourceSkuCapacity {
  minimum?: number;
  maximum?: number;
  default?: number;
  scaleType?: "automatic" | "manual" | "none";
}

/** A SKU available to a service. */
export interface ResourceSku {
  name?: "Developer" | "Standard" | "Premium" | "Basic" | "Consumption" | "Isolated";
}

/** One available SKU entry. */
export interface ResourceSkuResult {
  resourceType?: string;
  sku?: ResourceSku;
  capacity?: ResourceSkuCapacity;
}

/** Paged list of available SKUs. */
export interface ResourceSkuResults {
  value: ResourceSkuResult[];
  nextLink?: string;
}

/** Options for the generic {@link OrchidClient.send} dispatcher. */
export interface SendOptions extends RequestOptions {
  pathParams?: Record<string, string | number>;
  query?: Record<string, QueryValue>;
  body?: unknown;
}

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2021-04-01-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const PATH_PARAM = /\{([A-Za-z0-9_]+)\}/g;

function assertSafeSegment(name: string, value: string): string {
  if (/[/\\]/.test(value) || value.includes("..") || /[\u0000-\u001f]/.test(value)) {
    throw new Error(`Unsafe path parameter "${name}": ${value}`);
  }
  return value;
}

/** Fill `{placeholder}` segments of an OpenAPI path template. */
export function resolvePath(template: string, params: Record<string, string | number> = {}): string {
  return template.replace(PATH_PARAM, (_match: string, key: string): string => {
    const raw = params[key];
    if (raw === undefined || raw === "") {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeURIComponent(assertSafeSegment(key, String(raw)));
  });
}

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
 * Typed client for the Azure API Management resource manager API.
 *
 * @example
 * const client = new OrchidClient({ subscriptionId, headers: { authorization: `Bearer ${token}` } });
 * const services = await client.listServices();
 */
export class OrchidClient {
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

  /** Dispatch any operation of {@link SDK_ENDPOINTS} by method and path template. */
  async send<T>(method: string, pathTemplate: string, options: SendOptions = {}): Promise<T> {
    const path = resolvePath(pathTemplate, options.pathParams);
    return this.request<T>(method, path, options.query ?? {}, options.body, options);
  }

  /** `GET /providers/Microsoft.ApiManagement/operations`. */
  async listOperations(options: RequestOptions = {}): Promise<OperationListResult> {
    return this.request<OperationListResult>(
      "GET",
      "/providers/Microsoft.ApiManagement/operations",
      this.withApiVersion(),
      undefined,
      options
    );
  }

  /** `GET .../service/{serviceName}/skus`. */
  async listAvailableServiceSkus(
    resourceGroupName: string,
    serviceName: string,
    options: RequestOptions = {}
  ): Promise<ResourceSkuResults> {
    return this.request<ResourceSkuResults>(
      "GET",
      resolvePath(`${SERVICE_PATH}/skus`, {
        subscriptionId: this.subscription(options),
        resourceGroupName,
        serviceName,
      }),
      this.withApiVersion(),
      undefined,
      options
    );
  }

  /** `POST .../service/{serviceName}/restore`. */
  async restoreService(
    resourceGroupName: string,
    serviceName: string,
    parameters: ApiManagementServiceBackupRestoreParameters,
    options: RequestOptions = {}
  ): Promise<ApiManagementServiceResource | undefined> {
    return this.request<ApiManagementServiceResource | undefined>(
      "POST",
      resolvePath(`${SERVICE_PATH}/restore`, {
        subscriptionId: this.subscription(options),
        resourceGroupName,
        serviceName,
      }),
      this.withApiVersion(),
      parameters,
      options
    );
  }

  /** `POST .../service/{serviceName}/backup`. */
  async backupService(
    resourceGroupName: string,
    serviceName: string,
    parameters: ApiManagementServiceBackupRestoreParameters,
    options: RequestOptions = {}
  ): Promise<ApiManagementServiceResource | undefined> {
    return this.request<ApiManagementServiceResource | undefined>(
      "POST",
      resolvePath(`${SERVICE_PATH}/backup`, {
        subscriptionId: this.subscription(options),
        resourceGroupName,
        serviceName,
      }),
      this.withApiVersion(),
      parameters,
      options
    );
  }

  /** `PUT .../service/{serviceName}`. */
  async createOrUpdateService(
    resourceGroupName: string,
    serviceName: string,
    parameters: ApiManagementServiceResource,
    options: RequestOptions = {}
  ): Promise<ApiManagementServiceResource> {
    return this.request<ApiManagementServiceResource>(
      "PUT",
      resolvePath(SERVICE_PATH, {
        subscriptionId: this.subscription(options),
        resourceGroupName,
        serviceName,
      }),
      this.withApiVersion(),
      parameters,
      options
    );
  }

  /** `PATCH .../service/{serviceName}`. */
  async updateService(
    resourceGroupName: string,
    serviceName: string,
    parameters: ApiManagementServiceUpdateParameters,
    options: RequestOptions = {}
  ): Promise<ApiManagementServiceResource> {
    return this.request<ApiManagementServiceResource>(
      "PATCH",
      resolvePath(SERVICE_PATH, {
        subscriptionId: this.subscription(options),
        resourceGroupName,
        serviceName,
      }),
      this.withApiVersion(),
      parameters,
      options
    );
  }

  /** `GET .../service/{serviceName}`. */
  async getService(
    resourceGroupName: string,
    serviceName: string,
    options: RequestOptions = {}
  ): Promise<ApiManagementServiceResource> {
    return this.request<ApiManagementServiceResource>(
      "GET",
      resolvePath(SERVICE_PATH, {
        subscriptionId: this.subscription(options),
        resourceGroupName,
        serviceName,
      }),
      this.withApiVersion(),
      undefined,
      options
    );
  }

  /** `DELETE .../service/{serviceName}`. */
  async deleteService(
    resourceGroupName: string,
    serviceName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<undefined>(
      "DELETE",
      resolvePath(SERVICE_PATH, {
        subscriptionId: this.subscription(options),
        resourceGroupName,
        serviceName,
      }),
      this.withApiVersion(),
      undefined,
      options
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service`. */
  async listServicesByResourceGroup(
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<ApiManagementServiceListResult> {
    return this.request<ApiManagementServiceListResult>(
      "GET",
      resolvePath(SERVICE_COLLECTION_PATH, {
        subscriptionId: this.subscription(options),
        resourceGroupName,
      }),
      this.withApiVersion(),
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.ApiManagement/service`. */
  async listServices(options: RequestOptions = {}): Promise<ApiManagementServiceListResult> {
    return this.request<ApiManagementServiceListResult>(
      "GET",
      resolvePath(SUBSCRIPTION_SERVICE_COLLECTION_PATH, { subscriptionId: this.subscription(options) }),
      this.withApiVersion(),
      undefined,
      options
    );
  }

  /** `POST .../service/{serviceName}/getssotoken`. */
  async getSsoToken(
    resourceGroupName: string,
    serviceName: string,
    options: RequestOptions = {}
  ): Promise<ApiManagementServiceGetSsoTokenResult> {
    return this.request<ApiManagementServiceGetSsoTokenResult>(
      "POST",
      resolvePath(`${SERVICE_PATH}/getssotoken`, {
        subscriptionId: this.subscription(options),
        resourceGroupName,
        serviceName,
      }),
      this.withApiVersion(),
      undefined,
      options
    );
  }

  /** `POST /subscriptions/{subscriptionId}/providers/Microsoft.ApiManagement/checkNameAvailability`. */
  async checkNameAvailability(
    parameters: ApiManagementServiceCheckNameAvailabilityParameters,
    options: RequestOptions = {}
  ): Promise<ApiManagementServiceNameAvailabilityResult> {
    return this.request<ApiManagementServiceNameAvailabilityResult>(
      "POST",
      resolvePath("/subscriptions/{subscriptionId}/providers/Microsoft.ApiManagement/checkNameAvailability", {
        subscriptionId: this.subscription(options),
      }),
      this.withApiVersion(),
      parameters,
      options
    );
  }

  /** `POST /subscriptions/{subscriptionId}/providers/Microsoft.ApiManagement/getDomainOwnershipIdentifier`. */
  async getDomainOwnershipIdentifier(
    options: RequestOptions = {}
  ): Promise<ApiManagementServiceGetDomainOwnershipIdentifierResult> {
    return this.request<ApiManagementServiceGetDomainOwnershipIdentifierResult>(
      "POST",
      resolvePath(
        "/subscriptions/{subscriptionId}/providers/Microsoft.ApiManagement/getDomainOwnershipIdentifier",
        { subscriptionId: this.subscription(options) }
      ),
      this.withApiVersion(),
      undefined,
      options
    );
  }

  /** `POST .../service/{serviceName}/applynetworkconfigurationupdates`. */
  async applyNetworkConfigurationUpdates(
    resourceGroupName: string,
    serviceName: string,
    parameters: ApiManagementServiceApplyNetworkConfigurationParameters = {},
    options: RequestOptions = {}
  ): Promise<ApiManagementServiceResource | undefined> {
    return this.request<ApiManagementServiceResource | undefined>(
      "POST",
      resolvePath(`${SERVICE_PATH}/applynetworkconfigurationupdates`, {
        subscriptionId: this.subscription(options),
        resourceGroupName,
        serviceName,
      }),
      this.withApiVersion(),
      parameters,
      options
    );
  }

  private subscription(options: RequestOptions): string {
    const value = options.subscriptionId ?? this.subscriptionId;
    if (!value) {
      throw new Error("subscriptionId is required (set it on the client or pass it per call)");
    }
    return value;
  }

  private withApiVersion(): Record<string, QueryValue> {
    return { "api-version": this.apiVersion };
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
