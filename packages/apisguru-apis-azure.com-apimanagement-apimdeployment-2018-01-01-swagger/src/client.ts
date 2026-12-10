/**
 * Zero-dependency TypeScript SDK for the Azure API Management Deployment
 * REST API (2018-01-01).
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export interface ApimResource {
  id?: string;
  name?: string;
  type?: string;
  tags?: Record<string, string>;
}

export interface CertificateInformation {
  expiry: string;
  thumbprint: string;
  subject: string;
}

export interface HostnameConfiguration {
  type: string;
  hostName: string;
  certificate?: CertificateInformation;
  certificatePassword?: string;
  encodedCertificate?: string;
  keyVaultId?: string;
  defaultSslBinding?: boolean;
  negotiateClientCertificate?: boolean;
}

export interface HostnameConfigurationOld {
  type: string;
  hostname: string;
  certificate: CertificateInformation;
}

export interface VirtualNetworkConfiguration {
  subnetResourceId?: string;
  subnetname?: string;
  vnetid?: string;
}

export interface CertificateConfiguration {
  storeName: string;
  certificate?: CertificateInformation;
  certificatePassword?: string;
  encodedCertificate?: string;
}

export interface AdditionalLocation {
  location: string;
  sku?: ApiManagementServiceSkuProperties;
  gatewayRegionalUrl?: string;
  privateIPAddresses?: string[];
  publicIPAddresses?: string[];
  virtualNetworkConfiguration?: VirtualNetworkConfiguration;
}

export interface ApiManagementServiceSkuProperties {
  name: string;
  capacity?: number;
}

export interface ApiManagementServiceIdentity {
  type: string;
  principalId?: string;
  tenantId?: string;
}

export interface ApiManagementServiceBaseProperties {
  additionalLocations?: AdditionalLocation[];
  certificates?: CertificateConfiguration[];
  createdAtUtc?: string;
  customProperties?: Record<string, string>;
  gatewayRegionalUrl?: string;
  gatewayUrl?: string;
  hostnameConfigurations?: HostnameConfiguration[];
  managementApiUrl?: string;
  notificationSenderEmail?: string;
  portalUrl?: string;
  privateIPAddresses?: string[];
  provisioningState?: string;
  publicIPAddresses?: string[];
  scmUrl?: string;
  targetProvisioningState?: string;
  virtualNetworkConfiguration?: VirtualNetworkConfiguration;
  virtualNetworkType?: "None" | "External" | "Internal";
}

export interface ApiManagementServiceProperties extends ApiManagementServiceBaseProperties {
  publisherEmail: string;
  publisherName: string;
}

export interface ApiManagementServiceUpdateProperties extends ApiManagementServiceBaseProperties {
  publisherEmail?: string;
  publisherName?: string;
}

export interface ApiManagementServiceResource extends ApimResource {
  location: string;
  sku: ApiManagementServiceSkuProperties;
  properties: ApiManagementServiceProperties;
  etag?: string;
  identity?: ApiManagementServiceIdentity;
}

export interface ApiManagementServiceUpdateParameters extends ApimResource {
  etag?: string;
  identity?: ApiManagementServiceIdentity;
  properties?: ApiManagementServiceUpdateProperties;
  sku?: ApiManagementServiceSkuProperties;
}

export interface ApiManagementServiceListResult {
  value: ApiManagementServiceResource[];
  nextLink?: string;
}

export interface ApiManagementServiceCheckNameAvailabilityParameters {
  name: string;
}

export interface ApiManagementServiceNameAvailabilityResult {
  message?: string;
  nameAvailable?: boolean;
  reason?: "Valid" | "Invalid" | "AlreadyExists";
}

export interface ApiManagementServiceApplyNetworkConfigurationParameters {
  location?: string;
}

export interface ApiManagementServiceBackupRestoreParameters {
  storageAccount: string;
  accessKey: string;
  containerName: string;
  backupName: string;
}

export interface ApiManagementServiceUploadCertificateParameters {
  type: string;
  certificate: string;
  certificate_password: string;
}

export interface ApiManagementServiceUpdateHostnameParameters {
  update?: HostnameConfigurationOld[];
  delete?: string[];
}

export interface ApiManagementServiceGetSsoTokenResult {
  redirectUri?: string;
}

export interface ResourceSku {
  name?: string;
}

export interface ResourceSkuCapacity {
  default?: number;
  maximum?: number;
  minimum?: number;
  scaleType?: "automatic" | "manual" | "none";
}

export interface ResourceSkuResult {
  capacity?: ResourceSkuCapacity;
  resourceType?: string;
  sku?: ResourceSku;
}

export interface ResourceSkuResults {
  value: ResourceSkuResult[];
  nextLink?: string;
}

export interface Operation {
  name?: string;
  origin?: string;
  display?: {
    provider?: string;
    resource?: string;
    operation?: string;
    description?: string;
  };
  properties?: Record<string, unknown>;
}

export interface OperationListResult {
  value?: Operation[];
  nextLink?: string;
}

export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

export interface ClientOptions extends RetryOptions {
  baseUrl?: string;
  fetch?: typeof globalThis.fetch;
  headers?: Record<string, string>;
  apiVersion?: string;
}

export interface SubscriptionScope {
  subscriptionId: string;
}

export interface ResourceGroupScope extends SubscriptionScope {
  resourceGroupName: string;
}

export interface ServiceScope extends ResourceGroupScope {
  serviceName: string;
}

export interface ListServicesParams extends SubscriptionScope {
  filter?: string;
  top?: number;
  skip?: number;
}

export interface ListServicesByResourceGroupParams extends ResourceGroupScope {
  filter?: string;
  top?: number;
  skip?: number;
}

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

const OPERATIONS_PATH = "/providers/Microsoft.ApiManagement/operations";
const CHECK_NAME_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.ApiManagement/checkNameAvailability";
const SERVICES_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.ApiManagement/service";
const SERVICES_BY_RG_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service";
const SERVICE_PATH = `${SERVICES_BY_RG_PATH}/{serviceName}`;

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "GET", path: OPERATIONS_PATH, operationId: "ApiManagementOperations_List" },
  { method: "POST", path: CHECK_NAME_PATH, operationId: "ApiManagementService_CheckNameAvailability" },
  { method: "GET", path: SERVICES_PATH, operationId: "ApiManagementService_List" },
  { method: "GET", path: SERVICES_BY_RG_PATH, operationId: "ApiManagementService_ListByResourceGroup" },
  { method: "DELETE", path: SERVICE_PATH, operationId: "ApiManagementService_Delete" },
  { method: "GET", path: SERVICE_PATH, operationId: "ApiManagementService_Get" },
  { method: "PATCH", path: SERVICE_PATH, operationId: "ApiManagementService_Update" },
  { method: "PUT", path: SERVICE_PATH, operationId: "ApiManagementService_CreateOrUpdate" },
  { method: "POST", path: `${SERVICE_PATH}/applynetworkconfigurationupdates`, operationId: "ApiManagementService_ApplyNetworkConfigurationUpdates" },
  { method: "POST", path: `${SERVICE_PATH}/backup`, operationId: "ApiManagementService_Backup" },
  { method: "POST", path: `${SERVICE_PATH}/getssotoken`, operationId: "ApiManagementService_GetSsoToken" },
  { method: "POST", path: `${SERVICE_PATH}/restore`, operationId: "ApiManagementService_Restore" },
  { method: "GET", path: `${SERVICE_PATH}/skus`, operationId: "ApiManagementServiceSkus_ListAvailableServiceSkus" },
  { method: "POST", path: `${SERVICE_PATH}/updatecertificate`, operationId: "ApiManagementService_UploadCertificate" },
  { method: "POST", path: `${SERVICE_PATH}/updatehostname`, operationId: "ApiManagementService_UpdateHostname" },
];

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2018-01-01";

const SERVICE_NAME_PATTERN = /^[a-zA-Z](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?$/;

export function sanitizePathParam(value: string): string {
  const raw = String(value);
  if (raw.length === 0 || raw.includes("..") || raw.includes("\\") || /[\r\n\u0000]/.test(raw) || /%2e/i.test(raw)) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return raw
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");
}

export function buildPath(template: string, params: Record<string, string>): string {
  const resolved = template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return sanitizePathParam(value);
  });
  const normalized = resolved.replace(/\/{2,}/g, "/");
  return normalized.startsWith("/") ? normalized : `/${normalized}`;
}

function requireValue(name: string, value: string): string {
  if (typeof value !== "string" || value.length === 0) {
    throw new Error(`${name} is required`);
  }
  return value;
}

function requireServiceName(value: string): string {
  const serviceName = requireValue("serviceName", value);
  if (serviceName.length > 50 || !SERVICE_NAME_PATTERN.test(serviceName)) {
    throw new Error(`serviceName does not match the required pattern: ${serviceName}`);
  }
  return serviceName;
}

function requireHeaderSafe(name: string, value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error(`Invalid CRLF sequence in ${name} header value`);
  }
  return value;
}

function subscriptionParams(scope: SubscriptionScope): Record<string, string> {
  return { subscriptionId: requireValue("subscriptionId", scope.subscriptionId) };
}

function resourceGroupParams(scope: ResourceGroupScope): Record<string, string> {
  return {
    ...subscriptionParams(scope),
    resourceGroupName: requireValue("resourceGroupName", scope.resourceGroupName),
  };
}

function serviceParams(scope: ServiceScope): Record<string, string> {
  return { ...resourceGroupParams(scope), serviceName: requireServiceName(scope.serviceName) };
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

type QueryParams = Record<string, string | number | undefined>;

interface RawResult<T> {
  data: T;
  etag: string | null;
  status: number;
}

export class ApiManagementDeploymentClient {
  private readonly baseUrl: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;
  private readonly apiVersion: string;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
  }

  private buildUrl(path: string, query: QueryParams): string {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const basePath = base.pathname.replace(/\/+$/, "");
    const url = new URL(`${base.origin}${basePath}${path}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    url.searchParams.set("api-version", this.apiVersion);
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url.toString();
  }

  private async send<T>(
    method: string,
    path: string,
    query: QueryParams,
    body?: unknown,
    extraHeaders?: Record<string, string>
  ): Promise<RawResult<T>> {
    const url = this.buildUrl(path, query);
    const payload = body === undefined ? undefined : JSON.stringify(body);
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.headers)) {
        headers.set(key, requireHeaderSafe(key, value));
      }
      for (const [key, value] of Object.entries(extraHeaders ?? {})) {
        headers.set(key, requireHeaderSafe(key, value));
      }
      if (payload !== undefined) {
        headers.set("Content-Type", "application/json");
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          init.body = payload;
        }
        const response = await this.fetchFn(url, init);
        const etag = response.headers.get("ETag");
        const text = await response.text();
        let parsed: unknown = undefined;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text);
          } catch {
            if (response.ok) {
              throw new ApiError(`Malformed JSON response (${response.status})`, response.status, text);
            }
            parsed = text;
          }
        }
        if (response.ok) {
          return { data: parsed as T, etag, status: response.status };
        }
        const retryable =
          response.status === 429 || response.status === 502 || response.status === 503 || response.status === 504;
        if (retryable && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const wait = retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : this.baseDelayMs * (attempt + 1);
          await delay(wait);
          continue;
        }
        throw new ApiError(`HTTP ${response.status}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (error instanceof ApiError && error.status < 500 && error.status !== 429) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await delay(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
      }
    }
    throw lastError;
  }

  private async request<T>(
    method: string,
    path: string,
    query: QueryParams,
    body?: unknown,
    extraHeaders?: Record<string, string>
  ): Promise<T> {
    const result = await this.send<T>(method, path, query, body, extraHeaders);
    return result.data;
  }

  /** Lists all of the available REST API operations of the Microsoft.ApiManagement provider. */
  async listOperations(): Promise<OperationListResult> {
    return this.request<OperationListResult>("GET", OPERATIONS_PATH, {});
  }

  /** Checks availability and correctness of a name for an API Management service. */
  async checkNameAvailability(
    params: SubscriptionScope & { body: ApiManagementServiceCheckNameAvailabilityParameters }
  ): Promise<ApiManagementServiceNameAvailabilityResult> {
    return this.request<ApiManagementServiceNameAvailabilityResult>(
      "POST",
      buildPath(CHECK_NAME_PATH, subscriptionParams(params)),
      {},
      params.body
    );
  }

  /** Lists all API Management services within an Azure subscription. */
  async listServices(params: ListServicesParams = { subscriptionId: "" }): Promise<ApiManagementServiceListResult> {
    return this.request<ApiManagementServiceListResult>("GET", buildPath(SERVICES_PATH, subscriptionParams(params)), {
      $filter: params.filter,
      $top: params.top,
      $skip: params.skip,
    });
  }

  /** List all API Management services within a resource group. */
  async listServicesByResourceGroup(
    params: ListServicesByResourceGroupParams
  ): Promise<ApiManagementServiceListResult> {
    return this.request<ApiManagementServiceListResult>(
      "GET",
      buildPath(SERVICES_BY_RG_PATH, resourceGroupParams(params)),
      { $filter: params.filter, $top: params.top, $skip: params.skip }
    );
  }

  /** Deletes an existing API Management service. */
  async deleteService(params: ServiceScope): Promise<void> {
    await this.request<undefined>("DELETE", buildPath(SERVICE_PATH, serviceParams(params)), {});
  }

  /** Gets an API Management service resource description. */
  async getService(params: ServiceScope): Promise<ApiManagementServiceResource> {
    return this.request<ApiManagementServiceResource>("GET", buildPath(SERVICE_PATH, serviceParams(params)), {});
  }

  /** Updates an existing API Management service. */
  async updateService(
    params: ServiceScope & { body: ApiManagementServiceUpdateParameters }
  ): Promise<ApiManagementServiceResource> {
    return this.request<ApiManagementServiceResource>(
      "PATCH",
      buildPath(SERVICE_PATH, serviceParams(params)),
      {},
      params.body
    );
  }

  /** Creates or updates an API Management service. */
  async createOrUpdateService(
    params: ServiceScope & { body: ApiManagementServiceResource }
  ): Promise<ApiManagementServiceResource> {
    return this.request<ApiManagementServiceResource>(
      "PUT",
      buildPath(SERVICE_PATH, serviceParams(params)),
      {},
      params.body
    );
  }

  /** Updates the Microsoft.ApiManagement resource running in the Virtual network to pick the updated network settings. */
  async applyNetworkConfigurationUpdates(
    params: ServiceScope & { body?: ApiManagementServiceApplyNetworkConfigurationParameters }
  ): Promise<ApiManagementServiceResource> {
    return this.request<ApiManagementServiceResource>(
      "POST",
      buildPath(`${SERVICE_PATH}/applynetworkconfigurationupdates`, serviceParams(params)),
      {},
      params.body
    );
  }

  /** Creates a backup of the API Management service to the given Azure Storage Account. */
  async backup(params: ServiceScope & { body: ApiManagementServiceBackupRestoreParameters }): Promise<ApiManagementServiceResource> {
    return this.request<ApiManagementServiceResource>(
      "POST",
      buildPath(`${SERVICE_PATH}/backup`, serviceParams(params)),
      {},
      params.body
    );
  }

  /** Gets the Single-Sign-On token for the API Management Service which is valid for 5 Minutes. */
  async getSsoToken(params: ServiceScope): Promise<ApiManagementServiceGetSsoTokenResult> {
    return this.request<ApiManagementServiceGetSsoTokenResult>(
      "POST",
      buildPath(`${SERVICE_PATH}/getssotoken`, serviceParams(params)),
      {}
    );
  }

  /** Restores a backup of an API Management service. */
  async restore(params: ServiceScope & { body: ApiManagementServiceBackupRestoreParameters }): Promise<ApiManagementServiceResource> {
    return this.request<ApiManagementServiceResource>(
      "POST",
      buildPath(`${SERVICE_PATH}/restore`, serviceParams(params)),
      {},
      params.body
    );
  }

  /** Gets all available SKU for a given API Management service. */
  async listAvailableServiceSkus(params: ServiceScope): Promise<ResourceSkuResults> {
    return this.request<ResourceSkuResults>(
      "GET",
      buildPath(`${SERVICE_PATH}/skus`, serviceParams(params)),
      {}
    );
  }

  /** Upload Custom Domain SSL certificate for an API Management service. */
  async uploadCertificate(
    params: ServiceScope & { body: ApiManagementServiceUploadCertificateParameters }
  ): Promise<CertificateInformation> {
    return this.request<CertificateInformation>(
      "POST",
      buildPath(`${SERVICE_PATH}/updatecertificate`, serviceParams(params)),
      {},
      params.body
    );
  }

  /** Creates, updates, or deletes the custom hostnames for an API Management service. */
  async updateHostname(
    params: ServiceScope & { body: ApiManagementServiceUpdateHostnameParameters }
  ): Promise<ApiManagementServiceResource> {
    return this.request<ApiManagementServiceResource>(
      "POST",
      buildPath(`${SERVICE_PATH}/updatehostname`, serviceParams(params)),
      {},
      params.body
    );
  }
}

export function createClient(options: ClientOptions = {}): ApiManagementDeploymentClient {
  return new ApiManagementDeploymentClient(options);
}
