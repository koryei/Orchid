/**
 * Zero-dependency TypeScript SDK for the Azure API Management deployment
 * service (`apisguru-apis-azure.com-apimanagement-apimdeployment-2016-07-07-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Path template of the subscription-scoped resource provider root. */
export const PROVIDER_PATH_TEMPLATE = "/subscriptions/{subscriptionId}/providers/Microsoft.ApiManagement";

/** Path template of the resource-group scoped service collection (trailing slash as in the spec). */
export const SERVICE_COLLECTION_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/";

/** Path template of a single API Management service resource. */
export const SERVICE_PATH_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "POST",
    path: `${PROVIDER_PATH_TEMPLATE}/checkNameAvailability`,
    operationId: "ApiManagementServices_CheckNameAvailability",
  },
  {
    method: "GET",
    path: `${PROVIDER_PATH_TEMPLATE}/service/`,
    operationId: "ApiManagementServices_List",
  },
  {
    method: "GET",
    path: SERVICE_COLLECTION_TEMPLATE,
    operationId: "ApiManagementServices_ListByResourceGroup",
  },
  {
    method: "DELETE",
    path: SERVICE_PATH_TEMPLATE,
    operationId: "ApiManagementServices_Delete",
  },
  {
    method: "GET",
    path: SERVICE_PATH_TEMPLATE,
    operationId: "ApiManagementServices_Get",
  },
  {
    method: "PATCH",
    path: SERVICE_PATH_TEMPLATE,
    operationId: "ApiManagementServices_Update",
  },
  {
    method: "PUT",
    path: SERVICE_PATH_TEMPLATE,
    operationId: "ApiManagementServices_CreateOrUpdate",
  },
  {
    method: "POST",
    path: `${SERVICE_PATH_TEMPLATE}/backup`,
    operationId: "ApiManagementServices_Backup",
  },
  {
    method: "GET",
    path: `${SERVICE_PATH_TEMPLATE}/getssotoken`,
    operationId: "ApiManagementServices_GetSsoToken",
  },
  {
    method: "POST",
    path: `${SERVICE_PATH_TEMPLATE}/managedeployments`,
    operationId: "ApiManagementServices_ManageDeployments",
  },
  {
    method: "POST",
    path: `${SERVICE_PATH_TEMPLATE}/restore`,
    operationId: "ApiManagementServices_Restore",
  },
  {
    method: "POST",
    path: `${SERVICE_PATH_TEMPLATE}/updatecertificate`,
    operationId: "ApiManagementServices_UploadCertificate",
  },
  {
    method: "POST",
    path: `${SERVICE_PATH_TEMPLATE}/updatehostname`,
    operationId: "ApiManagementServices_UpdateHostname",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path parameters accepted by the templated service routes. */
export type PathValue = string | number | boolean;

/** SKU type of an API Management service. */
export type SkuType = "Developer" | "Standard" | "Premium";

/** Hostname type of a service endpoint. */
export type HostnameType = "Proxy" | "Portal" | "Management" | "Scm";

/** Virtual network type of a service deployment. */
export type VirtualNetworkType = "None" | "External" | "Internal";

/** Reason reported by the name availability check. */
export type NameAvailabilityReason = "Valid" | "Invalid" | "AlreadyExists";

/** Configuration of a virtual network to which the service is deployed. */
export interface VirtualNetworkConfiguration {
  readonly location?: string;
  readonly subnetResourceId?: string;
  readonly subnetname?: string;
  readonly vnetid?: string;
}

/** SSL certificate information. */
export interface CertificateInformation {
  readonly expiry: string;
  readonly subject: string;
  readonly thumbprint: string;
}

/** Custom hostname configuration. */
export interface HostnameConfiguration {
  readonly certificate: CertificateInformation;
  readonly hostname: string;
  readonly type: HostnameType;
}

/** Description of an additional API Management resource location. */
export interface AdditionalRegion {
  readonly location: string;
  readonly skuType: SkuType;
  readonly skuUnitCount?: number;
  readonly staticIPs?: readonly string[];
  readonly vpnconfiguration?: VirtualNetworkConfiguration;
}

/** Properties of an API Management service resource description. */
export interface ApiManagementServiceProperties {
  readonly additionalLocations?: readonly AdditionalRegion[];
  readonly addresserEmail?: string;
  readonly createdAtUtc?: string;
  readonly customProperties?: Record<string, string>;
  readonly hostnameConfigurations?: readonly HostnameConfiguration[];
  readonly managementApiUrl?: string;
  readonly portalUrl?: string;
  readonly provisioningState?: string;
  readonly publisherEmail: string;
  readonly publisherName: string;
  readonly runtimeUrl?: string;
  readonly scmUrl?: string;
  readonly staticIPs?: readonly string[];
  readonly targetProvisioningState?: string;
  readonly vpnType?: VirtualNetworkType;
  readonly vpnconfiguration?: VirtualNetworkConfiguration;
}

/** API Management service resource SKU properties. */
export interface ApiManagementServiceSkuProperties {
  readonly capacity?: number;
  readonly name: SkuType;
}

/** Parameters supplied to the Update API Management service operation. */
export interface ApiManagementServiceBaseParameters {
  readonly properties?: ApiManagementServiceProperties;
  readonly sku?: ApiManagementServiceSkuProperties;
  readonly tags?: Record<string, string>;
}

/** Description of an API Management service resource. */
export interface ApiManagementServiceResource extends ApiManagementServiceBaseParameters {
  readonly etag?: string;
  readonly id?: string;
  readonly location: string;
  readonly name?: string;
  readonly properties: ApiManagementServiceProperties;
  readonly sku: ApiManagementServiceSkuProperties;
  readonly type?: string;
}

/** Parameters supplied to the Backup/Restore of an API Management service operation. */
export interface ApiManagementServiceBackupRestoreParameters {
  readonly accessKey: string;
  readonly backupName: string;
  readonly containerName: string;
  readonly storageAccount: string;
}

/** Parameters supplied to the CheckNameAvailability operation. */
export interface ApiManagementServiceCheckNameAvailabilityParameters {
  readonly name: string;
}

/** The response of the GetSsoToken operation. */
export interface ApiManagementServiceGetSsoTokenResult {
  readonly redirect_uri?: string;
}

/** The response of the List API Management services operation. */
export interface ApiManagementServiceListResult {
  readonly nextLink?: string;
  readonly value: readonly ApiManagementServiceResource[];
}

/** Parameters supplied to the ManageDeployments operation. */
export interface ApiManagementServiceManageDeploymentsParameters {
  readonly additionalLocations?: readonly AdditionalRegion[];
  readonly location: string;
  readonly skuType?: SkuType;
  readonly skuUnitCount?: number;
  readonly vpnConfiguration?: VirtualNetworkConfiguration;
  readonly vpnType?: VirtualNetworkType;
}

/** Response of the CheckNameAvailability operation. */
export interface ApiManagementServiceNameAvailabilityResult {
  readonly message?: string;
  readonly nameAvailable: boolean;
  readonly reason?: NameAvailabilityReason;
}

/** Parameters supplied to the UpdateHostname operation. */
export interface ApiManagementServiceUpdateHostnameParameters {
  readonly delete?: readonly HostnameType[];
  readonly update?: readonly HostnameConfiguration[];
}

/** Parameters supplied to the Upload SSL certificate operation. */
export interface ApiManagementServiceUploadCertificateParameters {
  readonly certificate: string;
  readonly certificate_password: string;
  readonly type: HostnameType;
}

/** Error Response. */
export interface ErrorResponse {
  readonly code?: string;
  readonly message?: string;
}

/** Parameters identifying a subscription. */
export interface SubscriptionParams {
  readonly subscriptionId: string;
}

/** Parameters identifying a subscription and a resource group. */
export interface ResourceGroupParams extends SubscriptionParams {
  readonly resourceGroupName: string;
}

/** Parameters identifying a single API Management service. */
export interface ServiceParams extends ResourceGroupParams {
  readonly serviceName: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter value. */
  apiVersion?: string;
  /** Bearer token sent in the `Authorization` header. */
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
const DEFAULT_API_VERSION = "2016-07-07";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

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

/**
 * Typed client for the Azure API Management deployment service.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const services = await client.list({ subscriptionId: "sub-id" });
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

  /** `POST .../checkNameAvailability` — checks availability and correctness of a service name. */
  async checkNameAvailability(
    params: SubscriptionParams,
    body: ApiManagementServiceCheckNameAvailabilityParameters,
    options: RequestOptions = {}
  ): Promise<ApiManagementServiceNameAvailabilityResult> {
    return this.request<ApiManagementServiceNameAvailabilityResult>(
      "POST",
      `${PROVIDER_PATH_TEMPLATE}/checkNameAvailability`,
      { subscriptionId: params.subscriptionId },
      {},
      body,
      options
    );
  }

  /** `GET .../providers/Microsoft.ApiManagement/service/` — lists all services in a subscription. */
  async list(params: SubscriptionParams, options: RequestOptions = {}): Promise<ApiManagementServiceListResult> {
    return this.request<ApiManagementServiceListResult>(
      "GET",
      `${PROVIDER_PATH_TEMPLATE}/service/`,
      { subscriptionId: params.subscriptionId },
      {},
      undefined,
      options
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/.../service/` — lists all services in a resource group. */
  async listByResourceGroup(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<ApiManagementServiceListResult> {
    return this.request<ApiManagementServiceListResult>(
      "GET",
      SERVICE_COLLECTION_TEMPLATE,
      { subscriptionId: params.subscriptionId, resourceGroupName: params.resourceGroupName },
      {},
      undefined,
      options
    );
  }

  /** `DELETE .../service/{serviceName}` — deletes an existing API Management service. */
  async delete(params: ServiceParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", SERVICE_PATH_TEMPLATE, this.servicePathParams(params), {}, undefined, options);
  }

  /** `GET .../service/{serviceName}` — gets a service resource description. */
  async get(params: ServiceParams, options: RequestOptions = {}): Promise<ApiManagementServiceResource> {
    return this.request<ApiManagementServiceResource>(
      "GET",
      SERVICE_PATH_TEMPLATE,
      this.servicePathParams(params),
      {},
      undefined,
      options
    );
  }

  /** `PATCH .../service/{serviceName}` — updates an existing API Management service. */
  async update(
    params: ServiceParams,
    body: ApiManagementServiceBaseParameters,
    options: RequestOptions = {}
  ): Promise<ApiManagementServiceResource> {
    return this.request<ApiManagementServiceResource>(
      "PATCH",
      SERVICE_PATH_TEMPLATE,
      this.servicePathParams(params),
      {},
      body,
      options
    );
  }

  /** `PUT .../service/{serviceName}` — creates or updates an API Management service. */
  async createOrUpdate(
    params: ServiceParams,
    body: ApiManagementServiceResource,
    options: RequestOptions = {}
  ): Promise<ApiManagementServiceResource> {
    return this.request<ApiManagementServiceResource>(
      "PUT",
      SERVICE_PATH_TEMPLATE,
      this.servicePathParams(params),
      {},
      body,
      options
    );
  }

  /** `POST .../service/{serviceName}/backup` — backs the service up to an Azure Storage account. */
  async backup(
    params: ServiceParams,
    body: ApiManagementServiceBackupRestoreParameters,
    options: RequestOptions = {}
  ): Promise<ApiManagementServiceResource> {
    return this.request<ApiManagementServiceResource>(
      "POST",
      `${SERVICE_PATH_TEMPLATE}/backup`,
      this.servicePathParams(params),
      {},
      body,
      options
    );
  }

  /** `GET .../service/{serviceName}/getssotoken` — gets the Single-Sign-On token of the service. */
  async getSsoToken(
    params: ServiceParams,
    options: RequestOptions = {}
  ): Promise<ApiManagementServiceGetSsoTokenResult> {
    return this.request<ApiManagementServiceGetSsoTokenResult>(
      "GET",
      `${SERVICE_PATH_TEMPLATE}/getssotoken`,
      this.servicePathParams(params),
      {},
      undefined,
      options
    );
  }

  /** `POST .../service/{serviceName}/managedeployments` — manages service deployments (SKU, units, VPN). */
  async manageDeployments(
    params: ServiceParams,
    body: ApiManagementServiceManageDeploymentsParameters,
    options: RequestOptions = {}
  ): Promise<ApiManagementServiceResource> {
    return this.request<ApiManagementServiceResource>(
      "POST",
      `${SERVICE_PATH_TEMPLATE}/managedeployments`,
      this.servicePathParams(params),
      {},
      body,
      options
    );
  }

  /** `POST .../service/{serviceName}/restore` — restores a backup onto the service. */
  async restore(
    params: ServiceParams,
    body: ApiManagementServiceBackupRestoreParameters,
    options: RequestOptions = {}
  ): Promise<ApiManagementServiceResource> {
    return this.request<ApiManagementServiceResource>(
      "POST",
      `${SERVICE_PATH_TEMPLATE}/restore`,
      this.servicePathParams(params),
      {},
      body,
      options
    );
  }

  /** `POST .../service/{serviceName}/updatecertificate` — uploads a custom domain SSL certificate. */
  async uploadCertificate(
    params: ServiceParams,
    body: ApiManagementServiceUploadCertificateParameters,
    options: RequestOptions = {}
  ): Promise<CertificateInformation> {
    return this.request<CertificateInformation>(
      "POST",
      `${SERVICE_PATH_TEMPLATE}/updatecertificate`,
      this.servicePathParams(params),
      {},
      body,
      options
    );
  }

  /** `POST .../service/{serviceName}/updatehostname` — creates, updates or deletes custom hostnames. */
  async updateHostname(
    params: ServiceParams,
    body: ApiManagementServiceUpdateHostnameParameters,
    options: RequestOptions = {}
  ): Promise<ApiManagementServiceResource> {
    return this.request<ApiManagementServiceResource>(
      "POST",
      `${SERVICE_PATH_TEMPLATE}/updatehostname`,
      this.servicePathParams(params),
      {},
      body,
      options
    );
  }

  private servicePathParams(params: ServiceParams): Record<string, PathValue> {
    return {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      serviceName: params.serviceName,
    };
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
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(pathTemplate, pathParams, {
      ...query,
      "api-version": options.apiVersion ?? this.apiVersion,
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
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        const token = await this.resolveToken();
        if (token) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
        }

        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          init.body = JSON.stringify(body);
        }
        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text, response.ok, response.status);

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

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
