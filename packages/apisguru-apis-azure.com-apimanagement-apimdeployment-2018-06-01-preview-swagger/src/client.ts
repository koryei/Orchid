/**
 * Zero-dependency TypeScript SDK for the Azure API Management deployment API
 * (`apisguru-apis-azure.com-apimanagement-apimdeployment-2018-06-01-preview-swagger`).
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
    path: "/providers/Microsoft.ApiManagement/operations",
    operationId: "ApiManagementOperations_List",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.ApiManagement/checkNameAvailability",
    operationId: "ApiManagementService_CheckNameAvailability",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.ApiManagement/service",
    operationId: "ApiManagementService_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service",
    operationId: "ApiManagementService_ListByResourceGroup",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}",
    operationId: "ApiManagementService_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}",
    operationId: "ApiManagementService_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}",
    operationId: "ApiManagementService_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}",
    operationId: "ApiManagementService_CreateOrUpdate",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/applynetworkconfigurationupdates",
    operationId: "ApiManagementService_ApplyNetworkConfigurationUpdates",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/backup",
    operationId: "ApiManagementService_Backup",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/getssotoken",
    operationId: "ApiManagementService_GetSsoToken",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/restore",
    operationId: "ApiManagementService_Restore",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/skus",
    operationId: "ApiManagementServiceSkus_ListAvailableServiceSkus",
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

/** Hostname type accepted by the certificate and hostname operations. */
export type HostnameType = "Proxy" | "Portal" | "Management" | "Scm";

/** Sku names supported by the API Management service. */
export type SkuType = "Developer" | "Standard" | "Premium" | "Basic" | "Consumption";

/** Operation entry returned by the operations list operation. */
export interface OperationContract {
  readonly name?: string;
  readonly origin?: string;
  readonly display?: {
    readonly provider?: string;
    readonly resource?: string;
    readonly operation?: string;
    readonly description?: string;
  };
  readonly properties?: Readonly<Record<string, unknown>>;
}

/** Paged list of REST API operations. */
export interface OperationListResult {
  readonly value?: readonly OperationContract[];
  readonly nextLink?: string;
}

/** Parameters supplied to the check name availability operation. */
export interface ApiManagementServiceCheckNameAvailabilityParameters {
  readonly name: string;
}

/** Response of the check name availability operation. */
export interface ApiManagementServiceNameAvailabilityResult {
  readonly nameAvailable?: boolean;
  readonly reason?: "Valid" | "Invalid" | "AlreadyExists";
  readonly message?: string;
}

/** Sku properties of an API Management service resource. */
export interface ApiManagementServiceSkuProperties {
  readonly name: SkuType;
  readonly capacity?: number;
}

/** Identity properties of an API Management service resource. */
export interface ApiManagementServiceIdentity {
  readonly type: "SystemAssigned";
  readonly principalId?: string;
  readonly tenantId?: string;
}

/** Certificate information used by hostname configurations. */
export interface CertificateInformation {
  readonly expiry: string;
  readonly thumbprint: string;
  readonly subject: string;
}

/** Custom hostname configuration. */
export interface HostnameConfiguration {
  readonly type: HostnameType;
  readonly hostName: string;
  readonly certificate?: CertificateInformation;
  readonly certificatePassword?: string;
  readonly encodedCertificate?: string;
  readonly keyVaultId?: string;
  readonly defaultSslBinding?: boolean;
  readonly negotiateClientCertificate?: boolean;
}

/** Legacy custom hostname configuration used by the update hostname operation. */
export interface HostnameConfigurationOld {
  readonly type: HostnameType;
  readonly hostname: string;
  readonly certificate: CertificateInformation;
}

/** Virtual network configuration of an API Management service. */
export interface VirtualNetworkConfiguration {
  readonly subnetResourceId?: string;
  readonly subnetname?: string;
  readonly vnetid?: string;
}

/** Additional location of a multi-region API Management service. */
export interface AdditionalLocation {
  readonly location: string;
  readonly sku: ApiManagementServiceSkuProperties;
  readonly gatewayRegionalUrl?: string;
  readonly privateIPAddresses?: readonly string[];
  readonly publicIPAddresses?: readonly string[];
  readonly virtualNetworkConfiguration?: VirtualNetworkConfiguration;
}

/** Certificate configuration installed on the service. */
export interface CertificateConfiguration {
  readonly storeName: "CertificateAuthority" | "Root";
  readonly certificate?: CertificateInformation;
  readonly certificatePassword?: string;
  readonly encodedCertificate?: string;
}

/** Base properties of an API Management service resource. */
export interface ApiManagementServiceBaseProperties {
  readonly publisherEmail?: string;
  readonly publisherName?: string;
  readonly notificationSenderEmail?: string;
  readonly additionalLocations?: readonly AdditionalLocation[];
  readonly certificates?: readonly CertificateConfiguration[];
  readonly customProperties?: Readonly<Record<string, string>>;
  readonly hostnameConfigurations?: readonly HostnameConfiguration[];
  readonly virtualNetworkConfiguration?: VirtualNetworkConfiguration;
  readonly virtualNetworkType?: "None" | "External" | "Internal";
  readonly createdAtUtc?: string;
  readonly gatewayRegionalUrl?: string;
  readonly gatewayUrl?: string;
  readonly managementApiUrl?: string;
  readonly portalUrl?: string;
  readonly scmUrl?: string;
  readonly provisioningState?: string;
  readonly targetProvisioningState?: string;
  readonly privateIPAddresses?: readonly string[];
  readonly publicIPAddresses?: readonly string[];
}

/** Properties of an API Management service resource description. */
export interface ApiManagementServiceProperties extends ApiManagementServiceBaseProperties {
  readonly publisherEmail: string;
  readonly publisherName: string;
}

/** A single API Management service resource in a List or Get response. */
export interface ApiManagementServiceResource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly etag?: string;
  readonly location: string;
  readonly sku: ApiManagementServiceSkuProperties;
  readonly properties: ApiManagementServiceProperties;
  readonly identity?: ApiManagementServiceIdentity;
  readonly tags?: Readonly<Record<string, string>>;
}

/** Parameters supplied to the update API Management service operation. */
export interface ApiManagementServiceUpdateParameters {
  readonly identity?: ApiManagementServiceIdentity;
  readonly sku?: ApiManagementServiceSkuProperties;
  readonly properties?: ApiManagementServiceBaseProperties;
  readonly tags?: Readonly<Record<string, string>>;
}

/** Paged list of API Management services. */
export interface ApiManagementServiceListResult {
  readonly value: readonly ApiManagementServiceResource[];
  readonly nextLink?: string;
}

/** Parameters supplied to the backup/restore operations. */
export interface ApiManagementServiceBackupRestoreParameters {
  readonly storageAccount: string;
  readonly accessKey: string;
  readonly containerName: string;
  readonly backupName: string;
}

/** Parameters supplied to the apply network configuration operation. */
export interface ApiManagementServiceApplyNetworkConfigurationParameters {
  readonly location?: string;
}

/** Parameters supplied to the upload certificate operation. */
export interface ApiManagementServiceUploadCertificateParameters {
  readonly type: HostnameType;
  readonly certificate: string;
  readonly certificate_password: string;
}

/** Parameters supplied to the update hostname operation. */
export interface ApiManagementServiceUpdateHostnameParameters {
  readonly update?: readonly HostnameConfigurationOld[];
  readonly delete?: readonly HostnameType[];
}

/** Response of the get SSO token operation. */
export interface ApiManagementServiceGetSsoTokenResult {
  readonly redirectUri?: string;
}

/** Describes an available API Management SKU. */
export interface ResourceSku {
  readonly name?: SkuType;
}

/** Describes scaling information of a SKU. */
export interface ResourceSkuCapacity {
  readonly minimum?: number;
  readonly maximum?: number;
  readonly default?: number;
  readonly scaleType?: "automatic" | "manual" | "none";
}

/** Describes an available API Management service SKU. */
export interface ResourceSkuResult {
  readonly resourceType?: string;
  readonly sku?: ResourceSku;
  readonly capacity?: ResourceSkuCapacity;
}

/** The API Management service SKUs operation response. */
export interface ResourceSkuResults {
  readonly value: readonly ResourceSkuResult[];
  readonly nextLink?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Azure subscription id used to fill `{subscriptionId}`. */
  subscriptionId?: string;
  /** Bearer token sent in the `Authorization` header. */
  accessToken?: string;
  /** Default `api-version` query value (default `2018-06-01-preview`). */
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

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Parameters common to every path-scoped operation. */
export interface ServiceScopeParams {
  /** The name of the resource group. */
  resourceGroupName: string;
  /** The name of the API Management service. */
  serviceName: string;
  /** Version of the API to be used with the client request. */
  apiVersion?: string;
}

/** Parameters accepted by {@link OrchidClient.serviceListByResourceGroup}. */
export interface ListByResourceGroupParams {
  resourceGroupName: string;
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
const DEFAULT_API_VERSION = "2018-06-01-preview";
const OPERATIONS_PATH = "/providers/Microsoft.ApiManagement/operations";
const CHECK_NAME_PATH =
  "/subscriptions/{subscriptionId}/providers/Microsoft.ApiManagement/checkNameAvailability";
const SERVICE_BY_SUBSCRIPTION_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.ApiManagement/service";
const SERVICE_BY_GROUP_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service";
const SERVICE_PATH = `${SERVICE_BY_GROUP_PATH}/{serviceName}`;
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

function segment(value: string): string {
  if (value.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  return encodeURIComponent(value);
}

/**
 * Typed client for the Azure API Management deployment API.
 *
 * @example
 * const client = new OrchidClient({ subscriptionId, accessToken });
 * const service = await client.serviceGet({ resourceGroupName: "rg1", serviceName: "apimService1" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly subscriptionId: string;
  private readonly accessToken: string | undefined;
  private readonly apiVersion: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.subscriptionId = options.subscriptionId ?? "";
    this.accessToken = options.accessToken;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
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

  /** Fill `{placeholder}` segments of an OpenAPI path template. */
  resolvePath(template: string, values: Record<string, string>): string {
    return template.replace(/\{([A-Za-z0-9_]+)\}/g, (match: string, key: string): string => {
      const value = values[key];
      return value === undefined ? match : segment(value);
    });
  }

  /** `GET /providers/Microsoft.ApiManagement/operations` (`ApiManagementOperations_List`). */
  async operationsList(
    params: { apiVersion?: string } = {},
    options: RequestOptions = {}
  ): Promise<OperationListResult> {
    return this.request<OperationListResult>(
      "GET",
      OPERATIONS_PATH,
      { "api-version": params.apiVersion ?? this.apiVersion },
      options
    );
  }

  /** `POST .../checkNameAvailability` (`ApiManagementService_CheckNameAvailability`). */
  async serviceCheckNameAvailability(
    params: { body: ApiManagementServiceCheckNameAvailabilityParameters; apiVersion?: string },
    options: RequestOptions = {}
  ): Promise<ApiManagementServiceNameAvailabilityResult> {
    const path = this.resolvePath(CHECK_NAME_PATH, { subscriptionId: this.subscriptionId });
    return this.request<ApiManagementServiceNameAvailabilityResult>(
      "POST",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      options,
      params.body
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.ApiManagement/service` (`ApiManagementService_List`). */
  async serviceList(
    params: { apiVersion?: string } = {},
    options: RequestOptions = {}
  ): Promise<ApiManagementServiceListResult> {
    const path = this.resolvePath(SERVICE_BY_SUBSCRIPTION_PATH, { subscriptionId: this.subscriptionId });
    return this.request<ApiManagementServiceListResult>(
      "GET",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      options
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service` (`ApiManagementService_ListByResourceGroup`). */
  async serviceListByResourceGroup(
    params: ListByResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<ApiManagementServiceListResult> {
    const path = this.resolvePath(SERVICE_BY_GROUP_PATH, {
      subscriptionId: this.subscriptionId,
      resourceGroupName: params.resourceGroupName,
    });
    return this.request<ApiManagementServiceListResult>(
      "GET",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      options
    );
  }

  /** `GET .../service/{serviceName}` (`ApiManagementService_Get`). */
  async serviceGet(
    params: ServiceScopeParams,
    options: RequestOptions = {}
  ): Promise<ApiManagementServiceResource> {
    return this.request<ApiManagementServiceResource>(
      "GET",
      this.servicePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      options
    );
  }

  /** `PUT .../service/{serviceName}` (`ApiManagementService_CreateOrUpdate`). */
  async serviceCreateOrUpdate(
    params: ServiceScopeParams & { body: ApiManagementServiceResource },
    options: RequestOptions = {}
  ): Promise<ApiManagementServiceResource> {
    return this.request<ApiManagementServiceResource>(
      "PUT",
      this.servicePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      options,
      params.body
    );
  }

  /** `PATCH .../service/{serviceName}` (`ApiManagementService_Update`). */
  async serviceUpdate(
    params: ServiceScopeParams & { body: ApiManagementServiceUpdateParameters },
    options: RequestOptions = {}
  ): Promise<ApiManagementServiceResource> {
    return this.request<ApiManagementServiceResource>(
      "PATCH",
      this.servicePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      options,
      params.body
    );
  }

  /** `DELETE .../service/{serviceName}` (`ApiManagementService_Delete`). */
  async serviceDelete(
    params: ServiceScopeParams,
    options: RequestOptions = {}
  ): Promise<ApiManagementServiceResource | undefined> {
    return this.request<ApiManagementServiceResource | undefined>(
      "DELETE",
      this.servicePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      options
    );
  }

  /** `POST .../service/{serviceName}/applynetworkconfigurationupdates` (`ApiManagementService_ApplyNetworkConfigurationUpdates`). */
  async serviceApplyNetworkConfigurationUpdates(
    params: ServiceScopeParams & { body?: ApiManagementServiceApplyNetworkConfigurationParameters },
    options: RequestOptions = {}
  ): Promise<ApiManagementServiceResource> {
    return this.request<ApiManagementServiceResource>(
      "POST",
      `${this.servicePath(params)}/applynetworkconfigurationupdates`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      options,
      params.body
    );
  }

  /** `POST .../service/{serviceName}/backup` (`ApiManagementService_Backup`). */
  async serviceBackup(
    params: ServiceScopeParams & { body: ApiManagementServiceBackupRestoreParameters },
    options: RequestOptions = {}
  ): Promise<ApiManagementServiceResource> {
    return this.request<ApiManagementServiceResource>(
      "POST",
      `${this.servicePath(params)}/backup`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      options,
      params.body
    );
  }

  /** `POST .../service/{serviceName}/restore` (`ApiManagementService_Restore`). */
  async serviceRestore(
    params: ServiceScopeParams & { body: ApiManagementServiceBackupRestoreParameters },
    options: RequestOptions = {}
  ): Promise<ApiManagementServiceResource> {
    return this.request<ApiManagementServiceResource>(
      "POST",
      `${this.servicePath(params)}/restore`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      options,
      params.body
    );
  }

  /** `POST .../service/{serviceName}/getssotoken` (`ApiManagementService_GetSsoToken`). */
  async serviceGetSsoToken(
    params: ServiceScopeParams,
    options: RequestOptions = {}
  ): Promise<ApiManagementServiceGetSsoTokenResult> {
    return this.request<ApiManagementServiceGetSsoTokenResult>(
      "POST",
      `${this.servicePath(params)}/getssotoken`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      options
    );
  }

  /** `GET .../service/{serviceName}/skus` (`ApiManagementServiceSkus_ListAvailableServiceSkus`). */
  async serviceSkusListAvailable(
    params: ServiceScopeParams,
    options: RequestOptions = {}
  ): Promise<ResourceSkuResults> {
    return this.request<ResourceSkuResults>(
      "GET",
      `${this.servicePath(params)}/skus`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      options
    );
  }

  /** `POST .../service/{serviceName}/updatecertificate` (`ApiManagementService_UploadCertificate`). */
  async serviceUploadCertificate(
    params: ServiceScopeParams & { body: ApiManagementServiceUploadCertificateParameters },
    options: RequestOptions = {}
  ): Promise<CertificateInformation> {
    return this.request<CertificateInformation>(
      "POST",
      `${this.servicePath(params)}/updatecertificate`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      options,
      params.body
    );
  }

  /** `POST .../service/{serviceName}/updatehostname` (`ApiManagementService_UpdateHostname`). */
  async serviceUpdateHostname(
    params: ServiceScopeParams & { body: ApiManagementServiceUpdateHostnameParameters },
    options: RequestOptions = {}
  ): Promise<ApiManagementServiceResource> {
    return this.request<ApiManagementServiceResource>(
      "POST",
      `${this.servicePath(params)}/updatehostname`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      options,
      params.body
    );
  }

  private servicePath(params: ServiceScopeParams): string {
    return this.resolvePath(SERVICE_PATH, {
      subscriptionId: this.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      serviceName: params.serviceName,
    });
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions,
    body?: unknown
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
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          signal: controller.signal,
          body: body === undefined ? undefined : JSON.stringify(body),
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
