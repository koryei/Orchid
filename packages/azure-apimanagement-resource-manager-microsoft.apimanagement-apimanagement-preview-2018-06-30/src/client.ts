/**
 * Zero-dependency TypeScript SDK for the Azure API Management resource provider
 * (`2018-06-01-preview`). Uses only Web Standards: `fetch`, `URL`, `Headers`
 * and `AbortController`.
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
    path: "/providers/Microsoft.ApiManagement/operations",
    operationId: "ApiManagementOperations_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/skus",
    operationId: "ApiManagementServiceSkus_ListAvailableServiceSkus",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/restore",
    operationId: "ApiManagementService_Restore",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/backup",
    operationId: "ApiManagementService_Backup",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}",
    operationId: "ApiManagementService_CreateOrUpdate",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}",
    operationId: "ApiManagementService_Update",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}",
    operationId: "ApiManagementService_Get",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}",
    operationId: "ApiManagementService_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service",
    operationId: "ApiManagementService_ListByResourceGroup",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.ApiManagement/service",
    operationId: "ApiManagementService_List",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/getssotoken",
    operationId: "ApiManagementService_GetSsoToken",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.ApiManagement/checkNameAvailability",
    operationId: "ApiManagementService_CheckNameAvailability",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/applynetworkconfigurationupdates",
    operationId: "ApiManagementService_ApplyNetworkConfigurationUpdates",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/updatecertificate",
    operationId: "ApiManagementService_UploadCertificate",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/updatehostname",
    operationId: "ApiManagementService_UpdateHostname",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path parameters accepted by the templated routes. */
export type PathValue = string | number | boolean;

/** Arbitrary JSON payload (request bodies and free-form response properties). */
export type Json = Record<string, unknown>;

/** A page of a paged Azure collection. */
export interface Page<T> {
  readonly value: T[];
  readonly nextLink?: string;
}

/** The Resource definition shared by every API Management entity. */
export interface Resource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly tags?: Record<string, string>;
}

/** SKU types supported by an API Management service. */
export type SkuType = "Developer" | "Standard" | "Premium" | "Basic" | "Consumption";

/** SKU properties of an API Management service resource. */
export interface ServiceSku {
  readonly name: SkuType;
  readonly capacity?: number;
}

/** A single API Management service resource. */
export interface ApiManagementService extends Resource {
  readonly location?: string;
  readonly sku?: ServiceSku;
  readonly etag?: string;
  readonly properties?: Json;
  readonly identity?: Json;
}

/** The response of the List API Management services operation. */
export interface ServiceListResult extends Page<ApiManagementService> {}

/** Parameters supplied to the update operation. */
export interface ServiceUpdateParameters extends Resource {
  readonly properties?: Json;
  readonly sku?: ServiceSku;
  readonly identity?: Json;
  readonly etag?: string;
}

/** Capacity and scale information for one SKU. */
export interface ResourceSkuCapacity {
  readonly minimum?: number;
  readonly maximum?: number;
  readonly default?: number;
  readonly scaleType?: string;
}

/** Describes an available API Management SKU. */
export interface ResourceSku {
  readonly name?: SkuType;
}

/** One entry of the available service SKUs response. */
export interface ResourceSkuResult {
  readonly resourceType?: string;
  readonly sku?: ResourceSku;
  readonly capacity?: ResourceSkuCapacity;
}

/** The API Management service SKUs operation response. */
export interface ResourceSkuResults extends Page<ResourceSkuResult> {}

/** A REST API operation descriptor. */
export interface Operation {
  readonly name?: string;
  readonly origin?: string;
  readonly display?: Json;
  readonly properties?: Json;
}

/** Result of the request to list REST API operations. */
export interface OperationListResult extends Page<Operation> {}

/** The response of the GetSsoToken operation. */
export interface SsoTokenResult {
  readonly redirectUri?: string;
}

/** Parameters supplied to the CheckNameAvailability operation. */
export interface CheckNameAvailabilityParameters {
  readonly name: string;
}

/** Response of the CheckNameAvailability operation. */
export interface NameAvailabilityResult {
  readonly nameAvailable?: boolean;
  readonly message?: string;
  readonly reason?: "Valid" | "Invalid" | "AlreadyExists";
}

/** Parameters supplied to the Apply Network configuration operation. */
export interface ApplyNetworkConfigurationParameters {
  readonly location?: string;
}

/** Hostname types of an API Management service endpoint. */
export type HostnameType = "Proxy" | "Portal" | "Management" | "Scm";

/** Parameters supplied to the Upload SSL certificate operation. */
export interface UploadCertificateParameters {
  readonly type: HostnameType;
  readonly certificate: string;
  readonly certificate_password: string;
}

/** SSL certificate information. */
export interface CertificateInformation {
  readonly expiry: string;
  readonly thumbprint: string;
  readonly subject: string;
}

/** Parameters supplied to the UpdateHostname operation. */
export interface UpdateHostnameParameters {
  readonly update?: readonly Json[];
  readonly delete?: readonly HostnameType[];
}

/** Parameters supplied to the Backup/Restore operations. */
export interface BackupRestoreParameters {
  readonly storageAccount: string;
  readonly accessKey: string;
  readonly containerName: string;
  readonly backupName: string;
}

/** Error Field contract. */
export interface ErrorFieldContract {
  readonly code?: string;
  readonly message?: string;
  readonly target?: string;
}

/** Error Body contract. */
export interface ErrorResponseBody {
  readonly code?: string;
  readonly details?: readonly ErrorFieldContract[];
  readonly message?: string;
}

/** Error Response. */
export interface ErrorResponse {
  readonly error?: ErrorResponseBody;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter value. */
  apiVersion?: string;
  /** Bearer token sent in the `Authorization` header (or a lazy provider). */
  accessToken?: string | (() => string | Promise<string>);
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
  readonly apiVersion?: string;
}

/** Parameters identifying an API Management service instance. */
export interface ServiceParams {
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
  readonly serviceName: string;
}

/** Parameters identifying an API Management service instance inside a resource group. */
export interface ResourceGroupParams {
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
}

/** Parameters identifying an Azure subscription. */
export interface SubscriptionParams {
  readonly subscriptionId: string;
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
const DEFAULT_API_VERSION = "2018-06-01-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const SERVICE_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const SERVICE_COLLECTION_RG =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service";
const SERVICE_COLLECTION_SUB = "/subscriptions/{subscriptionId}/providers/Microsoft.ApiManagement/service";
const OPERATIONS_PATH = "/providers/Microsoft.ApiManagement/operations";
const CHECK_NAME_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.ApiManagement/checkNameAvailability";

/** One decoded HTTP response with the interesting metadata preserved. */
interface ResponseEnvelope<T> {
  readonly status: number;
  readonly etag: string | null;
  readonly data: T;
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(value: PathValue): string {
  const raw = String(value);
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, ok: boolean, status: number): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", status, text);
    }
    return text;
  }
}

function servicePathParams(params: ServiceParams): Record<string, PathValue> {
  return {
    subscriptionId: params.subscriptionId,
    resourceGroupName: params.resourceGroupName,
    serviceName: params.serviceName,
  };
}

function optionalQuery(entries: Record<string, QueryValue>): Record<string, QueryValue> {
  const query: Record<string, QueryValue> = {};
  for (const [key, value] of Object.entries(entries)) {
    if (value !== undefined && value !== null) {
      query[key] = value;
    }
  }
  return query;
}

/**
 * Typed client for the Azure API Management resource provider.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const services = await client.serviceList({ subscriptionId: "sub" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly accessToken: ClientOptions["accessToken"];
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

  /** Build a same-origin URL for a known endpoint path template. */
  buildUrl(
    pathTemplate: string,
    pathParams: Record<string, PathValue> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return sanitizePathParam(value);
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /providers/Microsoft.ApiManagement/operations` — lists the provider operations. */
  async operationsList(options: RequestOptions = {}): Promise<OperationListResult> {
    const response = await this.request<OperationListResult>("GET", OPERATIONS_PATH, {}, {}, options);
    return response.data;
  }

  /** `GET .../service/{serviceName}/skus` — lists the available SKUs for a service. */
  async serviceSkusListAvailableServiceSkus(
    params: ServiceParams,
    options: RequestOptions = {}
  ): Promise<ResourceSkuResults> {
    const response = await this.request<ResourceSkuResults>(
      "GET",
      `${SERVICE_BASE}/skus`,
      servicePathParams(params),
      {},
      options
    );
    return response.data;
  }

  /** `POST .../service/{serviceName}/restore` — restores a service from a backup. */
  async serviceRestore(
    params: ServiceParams,
    body: BackupRestoreParameters,
    options: RequestOptions = {}
  ): Promise<ApiManagementService | undefined> {
    const response = await this.request<ApiManagementService | undefined>(
      "POST",
      `${SERVICE_BASE}/restore`,
      servicePathParams(params),
      {},
      options,
      body
    );
    return response.data;
  }

  /** `POST .../service/{serviceName}/backup` — backs a service up to a storage account. */
  async serviceBackup(
    params: ServiceParams,
    body: BackupRestoreParameters,
    options: RequestOptions = {}
  ): Promise<ApiManagementService | undefined> {
    const response = await this.request<ApiManagementService | undefined>(
      "POST",
      `${SERVICE_BASE}/backup`,
      servicePathParams(params),
      {},
      options,
      body
    );
    return response.data;
  }

  /** `PUT .../service/{serviceName}` — creates or updates a service. */
  async serviceCreateOrUpdate(
    params: ServiceParams,
    body: Json,
    options: RequestOptions = {}
  ): Promise<ApiManagementService> {
    const response = await this.request<ApiManagementService>(
      "PUT",
      SERVICE_BASE,
      servicePathParams(params),
      {},
      options,
      body
    );
    return response.data;
  }

  /** `PATCH .../service/{serviceName}` — updates an existing service. */
  async serviceUpdate(
    params: ServiceParams,
    body: ServiceUpdateParameters,
    options: RequestOptions = {}
  ): Promise<ApiManagementService | undefined> {
    const response = await this.request<ApiManagementService | undefined>(
      "PATCH",
      SERVICE_BASE,
      servicePathParams(params),
      {},
      options,
      body
    );
    return response.data;
  }

  /** `GET .../service/{serviceName}` — gets a service resource description. */
  async serviceGet(params: ServiceParams, options: RequestOptions = {}): Promise<ApiManagementService> {
    const response = await this.request<ApiManagementService>(
      "GET",
      SERVICE_BASE,
      servicePathParams(params),
      {},
      options
    );
    return response.data;
  }

  /** `DELETE .../service/{serviceName}` — deletes an existing service. */
  async serviceDelete(params: ServiceParams, options: RequestOptions = {}): Promise<void> {
    await this.request<undefined>("DELETE", SERVICE_BASE, servicePathParams(params), {}, options);
  }

  /** `GET .../resourceGroups/{resourceGroupName}/.../service` — lists services in a resource group. */
  async serviceListByResourceGroup(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<ServiceListResult> {
    const response = await this.request<ServiceListResult>(
      "GET",
      SERVICE_COLLECTION_RG,
      { subscriptionId: params.subscriptionId, resourceGroupName: params.resourceGroupName },
      {},
      options
    );
    return response.data;
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.ApiManagement/service` — lists services in a subscription. */
  async serviceList(params: SubscriptionParams, options: RequestOptions = {}): Promise<ServiceListResult> {
    const response = await this.request<ServiceListResult>(
      "GET",
      SERVICE_COLLECTION_SUB,
      { subscriptionId: params.subscriptionId },
      {},
      options
    );
    return response.data;
  }

  /** `POST .../service/{serviceName}/getssotoken` — gets the Single-Sign-On token of a service. */
  async serviceGetSsoToken(params: ServiceParams, options: RequestOptions = {}): Promise<SsoTokenResult> {
    const response = await this.request<SsoTokenResult>(
      "POST",
      `${SERVICE_BASE}/getssotoken`,
      servicePathParams(params),
      {},
      options
    );
    return response.data;
  }

  /** `POST .../checkNameAvailability` — checks the availability of a service name. */
  async serviceCheckNameAvailability(
    params: SubscriptionParams,
    body: CheckNameAvailabilityParameters,
    options: RequestOptions = {}
  ): Promise<NameAvailabilityResult> {
    const response = await this.request<NameAvailabilityResult>(
      "POST",
      CHECK_NAME_PATH,
      { subscriptionId: params.subscriptionId },
      {},
      options,
      body
    );
    return response.data;
  }

  /** `POST .../service/{serviceName}/applynetworkconfigurationupdates` — applies pending network updates. */
  async serviceApplyNetworkConfigurationUpdates(
    params: ServiceParams,
    body: ApplyNetworkConfigurationParameters = {},
    options: RequestOptions = {}
  ): Promise<ApiManagementService | undefined> {
    const response = await this.request<ApiManagementService | undefined>(
      "POST",
      `${SERVICE_BASE}/applynetworkconfigurationupdates`,
      servicePathParams(params),
      {},
      options,
      body
    );
    return response.data;
  }

  /** `POST .../service/{serviceName}/updatecertificate` — uploads a custom domain SSL certificate. */
  async serviceUploadCertificate(
    params: ServiceParams,
    body: UploadCertificateParameters,
    options: RequestOptions = {}
  ): Promise<CertificateInformation> {
    const response = await this.request<CertificateInformation>(
      "POST",
      `${SERVICE_BASE}/updatecertificate`,
      servicePathParams(params),
      {},
      options,
      body
    );
    return response.data;
  }

  /** `POST .../service/{serviceName}/updatehostname` — creates, updates or deletes custom hostnames. */
  async serviceUpdateHostname(
    params: ServiceParams,
    body: UpdateHostnameParameters,
    options: RequestOptions = {}
  ): Promise<ApiManagementService | undefined> {
    const response = await this.request<ApiManagementService | undefined>(
      "POST",
      `${SERVICE_BASE}/updatehostname`,
      servicePathParams(params),
      {},
      options,
      body
    );
    return response.data;
  }

  private async resolveToken(): Promise<string | undefined> {
    if (typeof this.accessToken === "function") {
      return await this.accessToken();
    }
    return this.accessToken;
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, PathValue>,
    query: Record<string, QueryValue>,
    options: RequestOptions,
    body?: unknown
  ): Promise<ResponseEnvelope<T>> {
    const url = this.buildUrl(pathTemplate, pathParams, {
      ...optionalQuery(query),
      "api-version": options.apiVersion ?? this.apiVersion,
    });
    const hasBody = body !== undefined;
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
        if (hasBody) {
          headers.set("Content-Type", "application/json");
        }
        const token = await this.resolveToken();
        if (token) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
        }

        const response = await this.fetchFn(url.toString(), {
          method,
          headers,
          body: hasBody ? JSON.stringify(body) : undefined,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok, response.status);
        const etag = response.headers.get("ETag");

        if (response.ok) {
          return { status: response.status, etag, data: parsed as T };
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

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
