/**
 * Zero-dependency TypeScript SDK for the Azure API Management deployment REST
 * API (`apisguru-apis-azure.com-apimanagement-apimdeployment-2017-03-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SUBSCRIPTIONS = "/subscriptions/{subscriptionId}";
const PROVIDER = "/providers/Microsoft.ApiManagement";
const SERVICE = `${SUBSCRIPTIONS}/resourceGroups/{resourceGroupName}${PROVIDER}/service`;
const SERVICE_NAME = `${SERVICE}/{serviceName}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: `${PROVIDER}/operations`, operationId: "ApiManagementOperations_List" },
  {
    method: "POST",
    path: `${SUBSCRIPTIONS}${PROVIDER}/checkNameAvailability`,
    operationId: "ApiManagementService_CheckNameAvailability",
  },
  { method: "GET", path: `${SUBSCRIPTIONS}${PROVIDER}/service`, operationId: "ApiManagementService_List" },
  { method: "GET", path: SERVICE, operationId: "ApiManagementService_ListByResourceGroup" },
  { method: "DELETE", path: SERVICE_NAME, operationId: "ApiManagementService_Delete" },
  { method: "GET", path: SERVICE_NAME, operationId: "ApiManagementService_Get" },
  { method: "PATCH", path: SERVICE_NAME, operationId: "ApiManagementService_Update" },
  { method: "PUT", path: SERVICE_NAME, operationId: "ApiManagementService_CreateOrUpdate" },
  {
    method: "POST",
    path: `${SERVICE_NAME}/applynetworkconfigurationupdates`,
    operationId: "ApiManagementService_ApplyNetworkConfigurationUpdates",
  },
  { method: "POST", path: `${SERVICE_NAME}/backup`, operationId: "ApiManagementService_Backup" },
  { method: "POST", path: `${SERVICE_NAME}/getssotoken`, operationId: "ApiManagementService_GetSsoToken" },
  { method: "POST", path: `${SERVICE_NAME}/restore`, operationId: "ApiManagementService_Restore" },
  { method: "POST", path: `${SERVICE_NAME}/updatehostname`, operationId: "ApiManagementService_UpdateHostname" },
  { method: "POST", path: `${SERVICE_NAME}/uploadcertificate`, operationId: "ApiManagementService_UploadCertificate" },
];

/** Web Standard fetch subset the SDK depends on. */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Default subscription id used when a call omits it. */
  subscriptionId?: string;
  /** Bearer token sent as the `Authorization` header. */
  accessToken?: string;
  /** Default `api-version` query parameter value. */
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

/** Hostname type of a custom hostname configuration. */
export type HostnameType = "Proxy" | "Portal" | "Management" | "Scm";

/** Virtual network type of the Api Management service. */
export type VirtualNetworkType = "None" | "External" | "Internal";

/** SKU name of the Api Management service. */
export type SkuType = "Developer" | "Standard" | "Premium" | "Basic";

/** Name availability verdict. */
export type NameAvailabilityReason = "Valid" | "Invalid" | "AlreadyExists";

/** The Resource definition shared by Api Management resources. */
export interface Resource {
  readonly id?: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** Configuration of a virtual network to which the service is deployed. */
export interface VirtualNetworkConfiguration {
  readonly subnetResourceId?: string;
  readonly subnetname?: string;
  readonly vnetid?: string;
}

/** API Management service resource SKU properties. */
export interface ApiManagementServiceSkuProperties {
  readonly capacity?: number;
  readonly name: SkuType;
}

/** Description of an additional API Management resource location. */
export interface AdditionalLocation {
  readonly gatewayRegionalUrl?: string;
  readonly location: string;
  readonly sku: ApiManagementServiceSkuProperties;
  readonly staticIps?: readonly string[];
  readonly virtualNetworkConfiguration?: VirtualNetworkConfiguration;
}

/** SSL certificate information. */
export interface CertificateInformation {
  readonly expiry: string;
  readonly subject: string;
  readonly thumbprint: string;
}

/** Certificate configuration with non-trusted intermediates and root certificates. */
export interface CertificateConfiguration {
  readonly certificate?: CertificateInformation;
  readonly certificatePassword?: string;
  readonly encodedCertificate?: string;
  readonly storeName: "CertificateAuthority" | "Root";
}

/** Custom hostname configuration. */
export interface HostnameConfiguration {
  readonly certificate?: CertificateInformation;
  readonly certificatePassword?: string;
  readonly defaultSslBinding?: boolean;
  readonly encodedCertificate?: string;
  readonly hostName: string;
  readonly keyVaultId?: string;
  readonly negotiateClientCertificate?: boolean;
  readonly type: HostnameType;
}

/** Custom hostname configuration used by the deprecated UpdateHostname operation. */
export interface HostnameConfigurationOld {
  readonly certificate: CertificateInformation;
  readonly hostname: string;
  readonly type: HostnameType;
}

/** Identity properties of the Api Management service resource. */
export interface ApiManagementServiceIdentity {
  readonly principalId?: string;
  readonly tenantId?: string;
  readonly type: "SystemAssigned";
}

/** Base properties of an API Management service resource description. */
export interface ApiManagementServiceBaseProperties {
  readonly additionalLocations?: readonly AdditionalLocation[];
  readonly certificates?: readonly CertificateConfiguration[];
  readonly createdAtUtc?: string;
  readonly customProperties?: Record<string, string>;
  readonly gatewayRegionalUrl?: string;
  readonly gatewayUrl?: string;
  readonly hostnameConfigurations?: readonly HostnameConfiguration[];
  readonly managementApiUrl?: string;
  readonly notificationSenderEmail?: string;
  readonly portalUrl?: string;
  readonly provisioningState?: string;
  readonly scmUrl?: string;
  readonly staticIps?: readonly string[];
  readonly targetProvisioningState?: string;
  readonly virtualNetworkConfiguration?: VirtualNetworkConfiguration;
  readonly virtualNetworkType?: VirtualNetworkType;
}

/** Properties of an API Management service resource description. */
export interface ApiManagementServiceProperties extends ApiManagementServiceBaseProperties {
  readonly publisherEmail: string;
  readonly publisherName: string;
}

/** Properties accepted by the update operation. */
export interface ApiManagementServiceUpdateProperties extends ApiManagementServiceBaseProperties {
  readonly publisherEmail?: string;
  readonly publisherName?: string;
}

/** A single API Management service resource in List or Get response. */
export interface ApiManagementServiceResource extends Resource {
  readonly etag?: string;
  readonly identity?: ApiManagementServiceIdentity;
  readonly location: string;
  readonly properties: ApiManagementServiceProperties;
  readonly sku: ApiManagementServiceSkuProperties;
}

/** Parameter supplied to Update Api Management Service. */
export interface ApiManagementServiceUpdateParameters extends Resource {
  readonly etag?: string;
  readonly identity?: ApiManagementServiceIdentity;
  readonly properties?: ApiManagementServiceUpdateProperties;
  readonly sku?: ApiManagementServiceSkuProperties;
}

/** The response of the List API Management services operation. */
export interface ApiManagementServiceListResult {
  readonly nextLink?: string;
  readonly value: readonly ApiManagementServiceResource[];
}

/** Parameters supplied to the CheckNameAvailability operation. */
export interface ApiManagementServiceCheckNameAvailabilityParameters {
  readonly name: string;
}

/** Response of the CheckNameAvailability operation. */
export interface ApiManagementServiceNameAvailabilityResult {
  readonly message?: string;
  readonly nameAvailable?: boolean;
  readonly reason?: NameAvailabilityReason;
}

/** Parameters supplied to the Apply Network configuration operation. */
export interface ApiManagementServiceApplyNetworkConfigurationParameters {
  readonly location?: string;
}

/** Parameters supplied to the Backup/Restore operation. */
export interface ApiManagementServiceBackupRestoreParameters {
  readonly accessKey: string;
  readonly backupName: string;
  readonly containerName: string;
  readonly storageAccount: string;
}

/** Parameters supplied to the UpdateHostname operation. */
export interface ApiManagementServiceUpdateHostnameParameters {
  readonly delete?: readonly HostnameType[];
  readonly update?: readonly HostnameConfigurationOld[];
}

/** Parameters supplied to the Upload SSL certificate operation. */
export interface ApiManagementServiceUploadCertificateParameters {
  readonly certificate: string;
  readonly certificate_password: string;
  readonly type: HostnameType;
}

/** The response of the GetSsoToken operation. */
export interface ApiManagementServiceGetSsoTokenResult {
  readonly redirectUri?: string;
}

/** The object that describes an operation. */
export interface OperationDisplay {
  readonly description?: string;
  readonly operation?: string;
  readonly provider?: string;
  readonly resource?: string;
}

/** REST API operation. */
export interface Operation {
  readonly display?: OperationDisplay;
  readonly name?: string;
  readonly origin?: string;
  readonly properties?: Record<string, unknown>;
}

/** Result of the request to list REST API operations. */
export interface OperationListResult {
  readonly nextLink?: string;
  readonly value?: readonly Operation[];
}

/** Path parameters identifying an Azure subscription. */
export interface SubscriptionParams {
  /** Subscription id; falls back to the client-level `subscriptionId` when omitted. */
  subscriptionId?: string;
}

/** Path parameters identifying a resource group inside a subscription. */
export interface ResourceGroupParams extends SubscriptionParams {
  resourceGroupName: string;
}

/** Path parameters identifying an Api Management service. */
export interface ServicePathParams extends ResourceGroupParams {
  serviceName: string;
}

/** Parameters of the check name availability operation. */
export interface CheckNameAvailabilityParams extends SubscriptionParams {
  body: ApiManagementServiceCheckNameAvailabilityParameters;
}

/** Parameters of the create or update operation. */
export interface ServiceCreateOrUpdateParams extends ServicePathParams {
  body: ApiManagementServiceResource;
}

/** Parameters of the update operation. */
export interface ServiceUpdateParams extends ServicePathParams {
  body: ApiManagementServiceUpdateParameters;
}

/** Parameters of the apply network configuration updates operation. */
export interface ServiceApplyNetworkConfigurationParams extends ServicePathParams {
  location?: string;
}

/** Parameters of the backup operation. */
export interface ServiceBackupParams extends ServicePathParams {
  body: ApiManagementServiceBackupRestoreParameters;
}

/** Parameters of the restore operation. */
export interface ServiceRestoreParams extends ServicePathParams {
  body: ApiManagementServiceBackupRestoreParameters;
}

/** Parameters of the update hostname operation. */
export interface ServiceUpdateHostnameParams extends ServicePathParams {
  body: ApiManagementServiceUpdateHostnameParameters;
}

/** Parameters of the upload certificate operation. */
export interface ServiceUploadCertificateParams extends ServicePathParams {
  body: ApiManagementServiceUploadCertificateParameters;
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
const DEFAULT_API_VERSION = "2017-03-01";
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

/**
 * Typed client for the Azure API Management deployment REST API.
 *
 * @example
 * const client = new OrchidClient({ subscriptionId: "subid", accessToken: token });
 * const service = await client.serviceGet({ resourceGroupName: "rg1", serviceName: "apim1" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly subscriptionId: string | undefined;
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

  /** Expand `{param}` placeholders of an endpoint path. */
  expandPath(template: string, params: Record<string, string>): string {
    return template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = params[key];
      if (value === undefined || value.length === 0) {
        throw new Error(`Missing path parameter: ${key}`);
      }
      return encodeURIComponent(value);
    });
  }

  /** `GET /providers/Microsoft.ApiManagement/operations` — lists provider operations. */
  async operationsList(options: RequestOptions = {}): Promise<OperationListResult> {
    return this.request<OperationListResult>(
      "GET",
      `${PROVIDER}/operations`,
      {},
      {},
      undefined,
      options
    );
  }

  /** `POST .../checkNameAvailability` — checks a service name for availability. */
  async serviceCheckNameAvailability(
    params: CheckNameAvailabilityParams,
    options: RequestOptions = {}
  ): Promise<ApiManagementServiceNameAvailabilityResult> {
    return this.request<ApiManagementServiceNameAvailabilityResult>(
      "POST",
      `${SUBSCRIPTIONS}${PROVIDER}/checkNameAvailability`,
      this.subscriptionPath(params),
      {},
      params.body,
      options
    );
  }

  /** `GET .../service` — lists all services of a subscription. */
  async serviceList(
    params: SubscriptionParams = {},
    options: RequestOptions = {}
  ): Promise<ApiManagementServiceListResult> {
    return this.request<ApiManagementServiceListResult>(
      "GET",
      `${SUBSCRIPTIONS}${PROVIDER}/service`,
      this.subscriptionPath(params),
      {},
      undefined,
      options
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}.../service` — lists services of a group. */
  async serviceListByResourceGroup(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<ApiManagementServiceListResult> {
    return this.request<ApiManagementServiceListResult>(
      "GET",
      SERVICE,
      this.resourceGroupPath(params),
      {},
      undefined,
      options
    );
  }

  /** `DELETE .../service/{serviceName}` — deletes an Api Management service. */
  async serviceDelete(params: ServicePathParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("DELETE", SERVICE_NAME, this.servicePath(params), {}, undefined, options);
  }

  /** `GET .../service/{serviceName}` — reads an Api Management service description. */
  async serviceGet(
    params: ServicePathParams,
    options: RequestOptions = {}
  ): Promise<ApiManagementServiceResource> {
    return this.request<ApiManagementServiceResource>(
      "GET",
      SERVICE_NAME,
      this.servicePath(params),
      {},
      undefined,
      options
    );
  }

  /** `PATCH .../service/{serviceName}` — updates an existing service. */
  async serviceUpdate(
    params: ServiceUpdateParams,
    options: RequestOptions = {}
  ): Promise<ApiManagementServiceResource> {
    return this.request<ApiManagementServiceResource>(
      "PATCH",
      SERVICE_NAME,
      this.servicePath(params),
      {},
      params.body,
      options
    );
  }

  /** `PUT .../service/{serviceName}` — creates or updates a service. */
  async serviceCreateOrUpdate(
    params: ServiceCreateOrUpdateParams,
    options: RequestOptions = {}
  ): Promise<ApiManagementServiceResource> {
    return this.request<ApiManagementServiceResource>(
      "PUT",
      SERVICE_NAME,
      this.servicePath(params),
      {},
      params.body,
      options
    );
  }

  /** `POST .../applynetworkconfigurationupdates` — applies pending network updates. */
  async serviceApplyNetworkConfigurationUpdates(
    params: ServiceApplyNetworkConfigurationParams,
    options: RequestOptions = {}
  ): Promise<ApiManagementServiceResource> {
    const body: ApiManagementServiceApplyNetworkConfigurationParameters | undefined =
      params.location === undefined ? undefined : { location: params.location };
    return this.request<ApiManagementServiceResource>(
      "POST",
      `${SERVICE_NAME}/applynetworkconfigurationupdates`,
      this.servicePath(params),
      {},
      body,
      options
    );
  }

  /** `POST .../backup` — backs the service up to a storage account. */
  async serviceBackup(
    params: ServiceBackupParams,
    options: RequestOptions = {}
  ): Promise<ApiManagementServiceResource> {
    return this.request<ApiManagementServiceResource>(
      "POST",
      `${SERVICE_NAME}/backup`,
      this.servicePath(params),
      {},
      params.body,
      options
    );
  }

  /** `POST .../getssotoken` — returns the Single-Sign-On token of the service. */
  async serviceGetSsoToken(
    params: ServicePathParams,
    options: RequestOptions = {}
  ): Promise<ApiManagementServiceGetSsoTokenResult> {
    return this.request<ApiManagementServiceGetSsoTokenResult>(
      "POST",
      `${SERVICE_NAME}/getssotoken`,
      this.servicePath(params),
      {},
      undefined,
      options
    );
  }

  /** `POST .../restore` — restores a service from a backup. */
  async serviceRestore(
    params: ServiceRestoreParams,
    options: RequestOptions = {}
  ): Promise<ApiManagementServiceResource> {
    return this.request<ApiManagementServiceResource>(
      "POST",
      `${SERVICE_NAME}/restore`,
      this.servicePath(params),
      {},
      params.body,
      options
    );
  }

  /** `POST .../updatehostname` — creates, updates or deletes custom hostnames. */
  async serviceUpdateHostname(
    params: ServiceUpdateHostnameParams,
    options: RequestOptions = {}
  ): Promise<ApiManagementServiceResource> {
    return this.request<ApiManagementServiceResource>(
      "POST",
      `${SERVICE_NAME}/updatehostname`,
      this.servicePath(params),
      {},
      params.body,
      options
    );
  }

  /** `POST .../uploadcertificate` — uploads a custom domain SSL certificate. */
  async serviceUploadCertificate(
    params: ServiceUploadCertificateParams,
    options: RequestOptions = {}
  ): Promise<CertificateInformation> {
    return this.request<CertificateInformation>(
      "POST",
      `${SERVICE_NAME}/uploadcertificate`,
      this.servicePath(params),
      {},
      params.body,
      options
    );
  }

  private subscriptionPath(params: SubscriptionParams): Record<string, string> {
    const subscriptionId = params.subscriptionId ?? this.subscriptionId;
    if (subscriptionId === undefined || subscriptionId.length === 0) {
      throw new Error("Missing path parameter: subscriptionId");
    }
    return { subscriptionId };
  }

  private resourceGroupPath(params: ResourceGroupParams): Record<string, string> {
    return { ...this.subscriptionPath(params), resourceGroupName: params.resourceGroupName };
  }

  private servicePath(params: ServicePathParams): Record<string, string> {
    return { ...this.resourceGroupPath(params), serviceName: params.serviceName };
  }

  private async request<T>(
    method: string,
    template: string,
    pathParams: Record<string, string>,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions,
    extraHeaders: Record<string, string> = {}
  ): Promise<T> {
    const path = this.expandPath(template, pathParams);
    const url = this.buildUrl(path, { "api-version": this.apiVersion, ...query });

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
        for (const [key, value] of Object.entries(extraHeaders)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        headers.set("Accept", "application/json");

        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          init.body = JSON.stringify(body);
          if (!headers.has("Content-Type")) {
            headers.set("Content-Type", "application/json");
          }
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
