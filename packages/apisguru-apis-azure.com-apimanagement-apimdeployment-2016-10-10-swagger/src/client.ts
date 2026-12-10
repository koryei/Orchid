/**
 * Zero-dependency TypeScript SDK for the Azure API Management deployment
 * service (`apisguru-apis-azure.com-apimanagement-apimdeployment-2016-10-10-swagger`).
 *
 * Built exclusively on Web Standards: `fetch`, `URL`, `Headers`, `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Path prefix shared by every subscription-scoped operation. */
const SUBSCRIPTION_BASE = "/subscriptions/{subscriptionId}";

/** Path prefix shared by every resource-group-scoped operation. */
const RESOURCE_GROUP_BASE = `${SUBSCRIPTION_BASE}/resourceGroups/{resourceGroupName}`;

/** Path prefix shared by every API Management service operation. */
const SERVICE_BASE = `${RESOURCE_GROUP_BASE}/providers/Microsoft.ApiManagement/service/{serviceName}`;

/** Resource-group scoped collection root (note the trailing slash in the spec). */
const SERVICE_COLLECTION = `${RESOURCE_GROUP_BASE}/providers/Microsoft.ApiManagement/service/`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "GET",
    path: "/providers/Microsoft.ApiManagement/operations",
    operationId: "ApiManagementOperations_List",
  },
  {
    method: "POST",
    path: `${SUBSCRIPTION_BASE}/providers/Microsoft.ApiManagement/checkNameAvailability`,
    operationId: "ApiManagementServices_CheckNameAvailability",
  },
  {
    method: "GET",
    path: `${SUBSCRIPTION_BASE}/providers/Microsoft.ApiManagement/service/`,
    operationId: "ApiManagementServices_List",
  },
  {
    method: "GET",
    path: SERVICE_COLLECTION,
    operationId: "ApiManagementServices_ListByResourceGroup",
  },
  {
    method: "DELETE",
    path: SERVICE_BASE,
    operationId: "ApiManagementServices_Delete",
  },
  {
    method: "GET",
    path: SERVICE_BASE,
    operationId: "ApiManagementServices_Get",
  },
  {
    method: "PATCH",
    path: SERVICE_BASE,
    operationId: "ApiManagementServices_Update",
  },
  {
    method: "PUT",
    path: SERVICE_BASE,
    operationId: "ApiManagementServices_CreateOrUpdate",
  },
  {
    method: "POST",
    path: `${SERVICE_BASE}/applynetworkconfigurationupdates`,
    operationId: "ApiManagementServices_ApplyNetworkConfigurationUpdates",
  },
  {
    method: "POST",
    path: `${SERVICE_BASE}/backup`,
    operationId: "ApiManagementServices_Backup",
  },
  {
    method: "POST",
    path: `${SERVICE_BASE}/getssotoken`,
    operationId: "ApiManagementServices_GetSsoToken",
  },
  {
    method: "POST",
    path: `${SERVICE_BASE}/managedeployments`,
    operationId: "ApiManagementServices_ManageDeployments",
  },
  {
    method: "POST",
    path: `${SERVICE_BASE}/restore`,
    operationId: "ApiManagementServices_Restore",
  },
  {
    method: "POST",
    path: `${SERVICE_BASE}/updatehostname`,
    operationId: "ApiManagementServices_UpdateHostname",
  },
  {
    method: "POST",
    path: `${SERVICE_BASE}/uploadcertificate`,
    operationId: "ApiManagementServices_UploadCertificate",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path parameters accepted by the templated routes. */
export type PathValue = string | number | boolean;

/** Hostname kinds managed by the deployment service. */
export type HostnameType = "Proxy" | "Portal" | "Management" | "Scm";

/** SKU tiers of an API Management service. */
export type SkuType = "Developer" | "Standard" | "Premium";

/** Virtual network deployment modes. */
export type VirtualNetworkType = "None" | "External" | "Internal";

/** Reason returned by the name availability check. */
export type NameAvailabilityReason = "Valid" | "Invalid" | "AlreadyExists";

/** Error Response. */
export interface ErrorResponse {
  readonly code?: string;
  readonly message?: string;
}

/** SSL certificate information. */
export interface CertificateInformation {
  readonly expiry: string;
  readonly thumbprint: string;
  readonly subject: string;
}

/** Custom hostname configuration. */
export interface HostnameConfiguration {
  readonly type: HostnameType;
  readonly hostname: string;
  readonly certificate: CertificateInformation;
}

/** Configuration of a virtual network to which the service is deployed. */
export interface VirtualNetworkConfiguration {
  readonly location?: string;
  readonly subnetResourceId?: string;
  readonly subnetname?: string;
  readonly vnetid?: string;
}

/** Description of an additional API Management resource location. */
export interface AdditionalRegion {
  readonly location: string;
  readonly skuType: SkuType;
  readonly skuUnitCount?: number;
  readonly staticIPs?: readonly string[];
  readonly vpnconfiguration?: VirtualNetworkConfiguration;
}

/** API Management service resource SKU properties. */
export interface ApiManagementServiceSkuProperties {
  readonly name: SkuType;
  readonly capacity?: number;
}

/** Properties of an API Management service resource description. */
export interface ApiManagementServiceProperties {
  readonly publisherEmail: string;
  readonly publisherName: string;
  readonly vpnType?: VirtualNetworkType;
  readonly vpnconfiguration?: VirtualNetworkConfiguration;
  readonly addresserEmail?: string;
  readonly customProperties?: Record<string, string>;
  readonly hostnameConfigurations?: readonly HostnameConfiguration[];
  readonly additionalLocations?: readonly AdditionalRegion[];
  readonly createdAtUtc?: string;
  readonly managementApiUrl?: string;
  readonly portalUrl?: string;
  readonly provisioningState?: string;
  readonly runtimeUrl?: string;
  readonly scmUrl?: string;
  readonly staticIPs?: readonly string[];
  readonly targetProvisioningState?: string;
}

/** A single API Management service resource in a List or Get response. */
export interface ApiManagementServiceResource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly etag?: string;
  readonly location: string;
  readonly tags?: Record<string, string>;
  readonly properties: ApiManagementServiceProperties;
  readonly sku: ApiManagementServiceSkuProperties;
}

/** Parameters supplied to the Update API Management service operation. */
export interface ApiManagementServiceUpdateParameters {
  readonly properties?: ApiManagementServiceProperties;
  readonly sku?: ApiManagementServiceSkuProperties;
  readonly tags?: Record<string, string>;
}

/** Parameters supplied to the CheckNameAvailability operation. */
export interface ApiManagementServiceCheckNameAvailabilityParameters {
  readonly name: string;
}

/** Response of the CheckNameAvailability operation. */
export interface ApiManagementServiceNameAvailabilityResult {
  readonly nameAvailable: boolean;
  readonly reason?: NameAvailabilityReason;
  readonly message?: string;
}

/** Parameters supplied to the Backup/Restore operations. */
export interface ApiManagementServiceBackupRestoreParameters {
  readonly storageAccount: string;
  readonly accessKey: string;
  readonly containerName: string;
  readonly backupName: string;
}

/** Parameters supplied to the ManageDeployments operation. */
export interface ApiManagementServiceManageDeploymentsParameters {
  readonly location: string;
  readonly skuType: SkuType;
  readonly skuUnitCount?: number;
  readonly additionalLocations?: readonly AdditionalRegion[];
  readonly vpnConfiguration?: VirtualNetworkConfiguration;
  readonly vpnType?: VirtualNetworkType;
}

/** Parameters supplied to the UpdateHostname operation. */
export interface ApiManagementServiceUpdateHostnameParameters {
  readonly update?: readonly HostnameConfiguration[];
  readonly delete?: readonly HostnameType[];
}

/** Parameters supplied to the Upload SSL certificate operation. */
export interface ApiManagementServiceUploadCertificateParameters {
  readonly type: HostnameType;
  readonly certificate: string;
  readonly certificate_password: string;
}

/** The response of the GetSsoToken operation. */
export interface ApiManagementServiceGetSsoTokenResult {
  readonly redirect_uri?: string;
}

/** The response of the List API Management services operation. */
export interface ApiManagementServiceListResult {
  readonly value: readonly ApiManagementServiceResource[];
  readonly nextLink?: string;
}

/** REST API operation description. */
export interface Operation {
  readonly name?: string;
  readonly display?: {
    readonly provider?: string;
    readonly resource?: string;
    readonly operation?: string;
    readonly description?: string;
  };
}

/** Result of the request to list REST API operations. */
export interface OperationListResult {
  readonly value?: readonly Operation[];
  readonly nextLink?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server declared by the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter value. */
  apiVersion?: string;
  /** Bearer token, or a resolver invoked per request (refresh-race safe). */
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

/** Subscription-scoped parameters. */
export interface SubscriptionParams {
  readonly subscriptionId: string;
}

/** Resource-group-scoped parameters. */
export interface ResourceGroupParams extends SubscriptionParams {
  readonly resourceGroupName: string;
}

/** Service-scoped parameters. */
export interface ServiceParams extends ResourceGroupParams {
  readonly serviceName: string;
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
const DEFAULT_API_VERSION = "2016-10-10";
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
 * const services = await client.servicesListByResourceGroup({
 *   subscriptionId: "sub",
 *   resourceGroupName: "rg",
 * });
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

  /** `GET /providers/Microsoft.ApiManagement/operations` — lists provider operations. */
  operationsList(options: RequestOptions = {}): Promise<OperationListResult> {
    return this.request<OperationListResult>("GET", "/providers/Microsoft.ApiManagement/operations", {}, {}, options);
  }

  /** `POST .../checkNameAvailability` — checks a service name for availability. */
  servicesCheckNameAvailability(
    subscriptionId: string,
    parameters: ApiManagementServiceCheckNameAvailabilityParameters,
    options: RequestOptions = {}
  ): Promise<ApiManagementServiceNameAvailabilityResult> {
    return this.request<ApiManagementServiceNameAvailabilityResult>(
      "POST",
      `${SUBSCRIPTION_BASE}/providers/Microsoft.ApiManagement/checkNameAvailability`,
      { subscriptionId },
      {},
      options,
      parameters
    );
  }

  /** `GET .../providers/Microsoft.ApiManagement/service/` — lists services in a subscription. */
  servicesList(subscriptionId: string, options: RequestOptions = {}): Promise<ApiManagementServiceListResult> {
    return this.request<ApiManagementServiceListResult>(
      "GET",
      `${SUBSCRIPTION_BASE}/providers/Microsoft.ApiManagement/service/`,
      { subscriptionId },
      {},
      options
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/.../service/` — lists services in a group. */
  servicesListByResourceGroup(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<ApiManagementServiceListResult> {
    return this.request<ApiManagementServiceListResult>("GET", SERVICE_COLLECTION, this.groupPath(params), {}, options);
  }

  /** `GET .../service/{serviceName}` — gets a service resource description. */
  servicesGet(
    params: ServiceParams,
    options: RequestOptions = {}
  ): Promise<ApiManagementServiceResource> {
    return this.request<ApiManagementServiceResource>("GET", SERVICE_BASE, this.servicePath(params), {}, options);
  }

  /** `PUT .../service/{serviceName}` — creates or updates a service (long running). */
  servicesCreateOrUpdate(
    params: ServiceParams,
    parameters: ApiManagementServiceResource,
    options: RequestOptions = {}
  ): Promise<ApiManagementServiceResource> {
    return this.request<ApiManagementServiceResource>(
      "PUT",
      SERVICE_BASE,
      this.servicePath(params),
      {},
      options,
      parameters
    );
  }

  /** `PATCH .../service/{serviceName}` — updates an existing service (long running). */
  servicesUpdate(
    params: ServiceParams,
    parameters: ApiManagementServiceUpdateParameters,
    options: RequestOptions = {}
  ): Promise<ApiManagementServiceResource | undefined> {
    return this.request<ApiManagementServiceResource | undefined>(
      "PATCH",
      SERVICE_BASE,
      this.servicePath(params),
      {},
      options,
      parameters
    );
  }

  /** `DELETE .../service/{serviceName}` — deletes an existing service. */
  servicesDelete(params: ServiceParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", SERVICE_BASE, this.servicePath(params), {}, options);
  }

  /** `POST .../applynetworkconfigurationupdates` — refreshes virtual network settings. */
  servicesApplyNetworkConfigurationUpdates(
    params: ServiceParams,
    options: RequestOptions = {}
  ): Promise<ApiManagementServiceResource | undefined> {
    return this.request<ApiManagementServiceResource | undefined>(
      "POST",
      `${SERVICE_BASE}/applynetworkconfigurationupdates`,
      this.servicePath(params),
      {},
      options
    );
  }

  /** `POST .../backup` — backs the service up to a storage account (long running). */
  servicesBackup(
    params: ServiceParams,
    parameters: ApiManagementServiceBackupRestoreParameters,
    options: RequestOptions = {}
  ): Promise<ApiManagementServiceResource | undefined> {
    return this.request<ApiManagementServiceResource | undefined>(
      "POST",
      `${SERVICE_BASE}/backup`,
      this.servicePath(params),
      {},
      options,
      parameters
    );
  }

  /** `POST .../getssotoken` — gets a five-minute single-sign-on token. */
  servicesGetSsoToken(
    params: ServiceParams,
    options: RequestOptions = {}
  ): Promise<ApiManagementServiceGetSsoTokenResult> {
    return this.request<ApiManagementServiceGetSsoTokenResult>(
      "POST",
      `${SERVICE_BASE}/getssotoken`,
      this.servicePath(params),
      {},
      options
    );
  }

  /** `POST .../managedeployments` — changes SKU, units, tier or VPN config. */
  servicesManageDeployments(
    params: ServiceParams,
    parameters: ApiManagementServiceManageDeploymentsParameters,
    options: RequestOptions = {}
  ): Promise<ApiManagementServiceResource | undefined> {
    return this.request<ApiManagementServiceResource | undefined>(
      "POST",
      `${SERVICE_BASE}/managedeployments`,
      this.servicePath(params),
      {},
      options,
      parameters
    );
  }

  /** `POST .../restore` — restores a backup onto the service (long running). */
  servicesRestore(
    params: ServiceParams,
    parameters: ApiManagementServiceBackupRestoreParameters,
    options: RequestOptions = {}
  ): Promise<ApiManagementServiceResource | undefined> {
    return this.request<ApiManagementServiceResource | undefined>(
      "POST",
      `${SERVICE_BASE}/restore`,
      this.servicePath(params),
      {},
      options,
      parameters
    );
  }

  /** `POST .../updatehostname` — creates, updates or deletes custom hostnames. */
  servicesUpdateHostname(
    params: ServiceParams,
    parameters: ApiManagementServiceUpdateHostnameParameters,
    options: RequestOptions = {}
  ): Promise<ApiManagementServiceResource | undefined> {
    return this.request<ApiManagementServiceResource | undefined>(
      "POST",
      `${SERVICE_BASE}/updatehostname`,
      this.servicePath(params),
      {},
      options,
      parameters
    );
  }

  /** `POST .../uploadcertificate` — uploads a custom domain SSL certificate. */
  servicesUploadCertificate(
    params: ServiceParams,
    parameters: ApiManagementServiceUploadCertificateParameters,
    options: RequestOptions = {}
  ): Promise<CertificateInformation> {
    return this.request<CertificateInformation>(
      "POST",
      `${SERVICE_BASE}/uploadcertificate`,
      this.servicePath(params),
      {},
      options,
      parameters
    );
  }

  private groupPath(params: ResourceGroupParams): Record<string, PathValue> {
    return { subscriptionId: params.subscriptionId, resourceGroupName: params.resourceGroupName };
  }

  private servicePath(params: ServiceParams): Record<string, PathValue> {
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
    options: RequestOptions,
    body?: unknown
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
        const token = await this.resolveToken();
        if (token) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
        }
        let payload: string | undefined;
        if (body !== undefined) {
          payload = JSON.stringify(body);
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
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
