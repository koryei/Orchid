/**
 * Zero-dependency TypeScript SDK for the Azure IoT Hub REST API (2018-01-22).
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export interface Resource {
  id?: string;
  location?: string;
  name?: string;
  tags?: Record<string, string>;
  type?: string;
}

export interface OperationDisplay {
  operation?: string;
  provider?: string;
  resource?: string;
}

export interface Operation {
  display?: OperationDisplay;
  name?: string;
}

export interface OperationListResult {
  nextLink?: string;
  value?: Operation[];
}

export interface IotHubSkuInfo {
  capacity?: number;
  name?: "F1" | "S1" | "S2" | "S3";
  tier?: "Free" | "Standard";
}

export interface IotHubDescription extends Resource {
  etag?: string;
  properties?: IotHubProperties;
  sku?: IotHubSkuInfo;
}

export interface IotHubProperties {
  authorizationPolicies?: SharedAccessSignatureAuthorizationRule[];
  comments?: string;
  enableFileUploadNotifications?: boolean;
  features?: "None" | "DeviceManagement";
  hostName?: string;
  provisioningState?: string;
  state?: string;
  [key: string]: unknown;
}

export interface IotHubDescriptionListResult {
  nextLink?: string;
  value?: IotHubDescription[];
}

export interface IotHubNameAvailabilityInfo {
  message?: string;
  nameAvailable?: boolean;
  reason?: "Invalid" | "AlreadyExists";
}

export interface OperationInputs {
  name: string;
}

export interface TagsResource {
  tags?: Record<string, string>;
}

export interface SharedAccessSignatureAuthorizationRule {
  keyName?: string;
  primaryKey?: string;
  rights?: string;
  secondaryKey?: string;
}

export interface SharedAccessSignatureAuthorizationRuleListResult {
  nextLink?: string;
  value?: SharedAccessSignatureAuthorizationRule[];
}

export interface RegistryStatistics {
  disabledDeviceCount?: number;
  enabledDeviceCount?: number;
  totalDeviceCount?: number;
}

export interface CertificateProperties {
  created?: string;
  expiry?: string;
  isVerified?: boolean;
  subject?: string;
  thumbprint?: string;
  updated?: string;
  verificationCode?: string;
}

export interface CertificateDescription extends Resource {
  etag?: string;
  properties?: CertificateProperties;
}

export interface CertificateListDescription {
  value?: CertificateDescription[];
}

export interface CertificateWithNonceDescription extends Resource {
  etag?: string;
  properties?: CertificateProperties;
}

export interface CertificateBodyDescription {
  certificate?: string;
}

export interface CertificateVerificationDescription {
  certificate?: string;
}

export interface EventHubConsumerGroupInfo extends Resource {
  etag?: string;
  properties?: Record<string, string>;
}

export interface EventHubConsumerGroupsListResult {
  nextLink?: string;
  value?: EventHubConsumerGroupInfo[];
}

export interface ExportDevicesRequest {
  excludeKeys: boolean;
  exportBlobContainerUri: string;
}

export interface ImportDevicesRequest {
  inputBlobContainerUri: string;
  outputBlobContainerUri: string;
}

export interface JobResponse {
  endTimeUtc?: string;
  failureReason?: string;
  jobId?: string;
  parentJobId?: string;
  startTimeUtc?: string;
  status?: "unknown" | "enqueued" | "running" | "completed" | "failed" | "cancelled";
  statusMessage?: string;
  type?: string;
}

export interface JobResponseListResult {
  nextLink?: string;
  value?: JobResponse[];
}

export interface IotHubQuotaMetricInfo {
  currentValue?: number;
  maxValue?: number;
  name?: string;
}

export interface IotHubQuotaMetricInfoListResult {
  nextLink?: string;
  value?: IotHubQuotaMetricInfo[];
}

export interface IotHubCapacity {
  default?: number;
  maximum?: number;
  minimum?: number;
  scaleType?: "Automatic" | "Manual" | "None";
}

export interface IotHubSkuDescription {
  capacity?: IotHubCapacity;
  resourceType?: string;
  sku?: IotHubSkuInfo;
}

export interface IotHubSkuDescriptionListResult {
  nextLink?: string;
  value?: IotHubSkuDescription[];
}

export interface ErrorDetails {
  code?: string;
  details?: string;
  httpStatusCode?: string;
  message?: string;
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

export interface HubScope extends ResourceGroupScope {
  resourceName: string;
}

export interface CertificateScope extends HubScope {
  certificateName: string;
}

export interface ConsumerGroupScope extends HubScope {
  eventHubEndpointName: string;
  name: string;
}

export interface ListByResourceGroupParams extends ResourceGroupScope {
  top?: number;
}

export interface CreateOrUpdateHubParams extends HubScope {
  body: IotHubDescription;
  ifMatch?: string;
}

export interface UpdateHubParams extends HubScope {
  body: TagsResource;
}

export interface CheckNameAvailabilityParams extends SubscriptionScope {
  body: OperationInputs;
}

export interface GetKeysForKeyNameParams extends HubScope {
  keyName: string;
}

export interface CreateCertificateParams extends CertificateScope {
  body: CertificateBodyDescription;
  ifMatch?: string;
}

export interface DeleteCertificateParams extends CertificateScope {
  ifMatch: string;
}

export interface GenerateVerificationCodeParams extends CertificateScope {
  ifMatch: string;
}

export interface VerifyCertificateParams extends CertificateScope {
  body: CertificateVerificationDescription;
  ifMatch: string;
}

export interface ExportDevicesParams extends HubScope {
  body: ExportDevicesRequest;
}

export interface ImportDevicesParams extends HubScope {
  body: ImportDevicesRequest;
}

export interface GetJobParams extends HubScope {
  jobId: string;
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

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "GET", path: "/providers/Microsoft.Devices/operations", operationId: "Operations_List" },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Devices/IotHubs",
    operationId: "IotHubResource_ListBySubscription",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Devices/checkNameAvailability",
    operationId: "IotHubResource_CheckNameAvailability",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs",
    operationId: "IotHubResource_ListByResourceGroup",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}",
    operationId: "IotHubResource_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}",
    operationId: "IotHubResource_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}",
    operationId: "IotHubResource_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}",
    operationId: "IotHubResource_CreateOrUpdate",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/IotHubKeys/{keyName}/listkeys",
    operationId: "IotHubResource_GetKeysForKeyName",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/IotHubStats",
    operationId: "IotHubResource_GetStats",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/certificates",
    operationId: "Certificates_ListByIotHub",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/certificates/{certificateName}",
    operationId: "Certificates_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/certificates/{certificateName}",
    operationId: "Certificates_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/certificates/{certificateName}",
    operationId: "Certificates_CreateOrUpdate",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/certificates/{certificateName}/generateVerificationCode",
    operationId: "Certificates_GenerateVerificationCode",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/certificates/{certificateName}/verify",
    operationId: "Certificates_Verify",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/eventHubEndpoints/{eventHubEndpointName}/ConsumerGroups",
    operationId: "IotHubResource_ListEventHubConsumerGroups",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/eventHubEndpoints/{eventHubEndpointName}/ConsumerGroups/{name}",
    operationId: "IotHubResource_DeleteEventHubConsumerGroup",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/eventHubEndpoints/{eventHubEndpointName}/ConsumerGroups/{name}",
    operationId: "IotHubResource_GetEventHubConsumerGroup",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/eventHubEndpoints/{eventHubEndpointName}/ConsumerGroups/{name}",
    operationId: "IotHubResource_CreateEventHubConsumerGroup",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/exportDevices",
    operationId: "IotHubResource_ExportDevices",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/importDevices",
    operationId: "IotHubResource_ImportDevices",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/jobs",
    operationId: "IotHubResource_ListJobs",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/jobs/{jobId}",
    operationId: "IotHubResource_GetJob",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/listkeys",
    operationId: "IotHubResource_ListKeys",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/quotaMetrics",
    operationId: "IotHubResource_GetQuotaMetrics",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/skus",
    operationId: "IotHubResource_GetValidSkus",
  },
];

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2018-01-22";

export function sanitizePathParam(value: string): string {
  const raw = String(value);
  if (
    raw.length === 0 ||
    raw.includes("..") ||
    raw.includes("\\") ||
    /[\r\n\u0000]/.test(raw) ||
    /%2e/i.test(raw)
  ) {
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

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class IotHubClient {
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

  private buildUrl(path: string, query: Record<string, string | number | undefined>): string {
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

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, string | number | undefined>,
    body?: unknown,
    extraHeaders?: Record<string, string>
  ): Promise<T> {
    const url = this.buildUrl(path, query);
    const payload = body === undefined ? undefined : JSON.stringify(body);
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.headers)) {
        if (/[\r\n]/.test(value)) {
          throw new Error("Invalid CRLF sequence in header value");
        }
        headers.set(key, value);
      }
      if (payload !== undefined) {
        headers.set("Content-Type", "application/json");
      }
      if (extraHeaders) {
        for (const [key, value] of Object.entries(extraHeaders)) {
          if (/[\r\n]/.test(value)) {
            throw new Error("Invalid CRLF sequence in header value");
          }
          headers.set(key, value);
        }
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          init.body = payload;
        }
        const response = await this.fetchFn(url, init);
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
          return parsed as T;
        }
        const retryable =
          response.status === 429 ||
          response.status === 502 ||
          response.status === 503 ||
          response.status === 504;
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

  /** Lists all of the available IoT Hub REST API operations. */
  async listOperations(): Promise<OperationListResult | undefined> {
    return this.request<OperationListResult | undefined>("GET", "/providers/Microsoft.Devices/operations", {});
  }

  /** Get all the IoT hubs in a subscription. */
  async listBySubscription(params: SubscriptionScope): Promise<IotHubDescriptionListResult | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    return this.request<IotHubDescriptionListResult | undefined>(
      "GET",
      buildPath("/subscriptions/{subscriptionId}/providers/Microsoft.Devices/IotHubs", { subscriptionId }),
      {}
    );
  }

  /** Check if an IoT hub name is available. */
  async checkNameAvailability(params: CheckNameAvailabilityParams): Promise<IotHubNameAvailabilityInfo | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    if (params.body === undefined || params.body === null) {
      throw new Error("body is required");
    }
    return this.request<IotHubNameAvailabilityInfo | undefined>(
      "POST",
      buildPath("/subscriptions/{subscriptionId}/providers/Microsoft.Devices/checkNameAvailability", {
        subscriptionId,
      }),
      {},
      params.body
    );
  }

  /** Get all the IoT hubs in a resource group. */
  async listByResourceGroup(
    params: ListByResourceGroupParams
  ): Promise<IotHubDescriptionListResult | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    return this.request<IotHubDescriptionListResult | undefined>(
      "GET",
      buildPath("/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs", {
        subscriptionId,
        resourceGroupName,
      }),
      { top: params.top }
    );
  }

  /** Delete an IoT hub. */
  async deleteHub(params: HubScope): Promise<IotHubDescription | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const resourceName = requireValue("resourceName", params.resourceName);
    return this.request<IotHubDescription | undefined>(
      "DELETE",
      buildPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}",
        { subscriptionId, resourceGroupName, resourceName }
      ),
      {}
    );
  }

  /** Get the non-security related metadata of an IoT hub. */
  async getHub(params: HubScope): Promise<IotHubDescription | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const resourceName = requireValue("resourceName", params.resourceName);
    return this.request<IotHubDescription | undefined>(
      "GET",
      buildPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}",
        { subscriptionId, resourceGroupName, resourceName }
      ),
      {}
    );
  }

  /** Update an existing IoT Hub tags. To update other fields use createOrUpdateHub. */
  async updateHub(params: UpdateHubParams): Promise<IotHubDescription | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const resourceName = requireValue("resourceName", params.resourceName);
    if (params.body === undefined || params.body === null) {
      throw new Error("body is required");
    }
    return this.request<IotHubDescription | undefined>(
      "PATCH",
      buildPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}",
        { subscriptionId, resourceGroupName, resourceName }
      ),
      {},
      params.body
    );
  }

  /** Create or update the metadata of an IoT hub. */
  async createOrUpdateHub(params: CreateOrUpdateHubParams): Promise<IotHubDescription | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const resourceName = requireValue("resourceName", params.resourceName);
    if (params.body === undefined || params.body === null) {
      throw new Error("body is required");
    }
    const extraHeaders: Record<string, string> = {};
    if (params.ifMatch !== undefined && params.ifMatch.length > 0) {
      extraHeaders["If-Match"] = params.ifMatch;
    }
    return this.request<IotHubDescription | undefined>(
      "PUT",
      buildPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}",
        { subscriptionId, resourceGroupName, resourceName }
      ),
      {},
      params.body,
      extraHeaders
    );
  }

  /** Get a shared access policy by name from an IoT hub. */
  async getKeysForKeyName(
    params: GetKeysForKeyNameParams
  ): Promise<SharedAccessSignatureAuthorizationRule | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const resourceName = requireValue("resourceName", params.resourceName);
    const keyName = requireValue("keyName", params.keyName);
    return this.request<SharedAccessSignatureAuthorizationRule | undefined>(
      "POST",
      buildPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/IotHubKeys/{keyName}/listkeys",
        { subscriptionId, resourceGroupName, resourceName, keyName }
      ),
      {}
    );
  }

  /** Get the statistics from an IoT hub. */
  async getStats(params: HubScope): Promise<RegistryStatistics | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const resourceName = requireValue("resourceName", params.resourceName);
    return this.request<RegistryStatistics | undefined>(
      "GET",
      buildPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/IotHubStats",
        { subscriptionId, resourceGroupName, resourceName }
      ),
      {}
    );
  }

  /** Returns the list of certificates. */
  async listCertificates(params: HubScope): Promise<CertificateListDescription | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const resourceName = requireValue("resourceName", params.resourceName);
    return this.request<CertificateListDescription | undefined>(
      "GET",
      buildPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/certificates",
        { subscriptionId, resourceGroupName, resourceName }
      ),
      {}
    );
  }

  /** Deletes an existing X509 certificate or does nothing if it does not exist. */
  async deleteCertificate(params: DeleteCertificateParams): Promise<void> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const resourceName = requireValue("resourceName", params.resourceName);
    const certificateName = requireValue("certificateName", params.certificateName);
    const ifMatch = requireValue("ifMatch", params.ifMatch);
    await this.request<undefined>(
      "DELETE",
      buildPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/certificates/{certificateName}",
        { subscriptionId, resourceGroupName, resourceName, certificateName }
      ),
      {},
      undefined,
      { "If-Match": ifMatch }
    );
  }

  /** Returns the certificate. */
  async getCertificate(params: CertificateScope): Promise<CertificateDescription | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const resourceName = requireValue("resourceName", params.resourceName);
    const certificateName = requireValue("certificateName", params.certificateName);
    return this.request<CertificateDescription | undefined>(
      "GET",
      buildPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/certificates/{certificateName}",
        { subscriptionId, resourceGroupName, resourceName, certificateName }
      ),
      {}
    );
  }

  /** Adds new or replaces existing certificate. */
  async createOrUpdateCertificate(
    params: CreateCertificateParams
  ): Promise<CertificateDescription | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const resourceName = requireValue("resourceName", params.resourceName);
    const certificateName = requireValue("certificateName", params.certificateName);
    if (params.body === undefined || params.body === null) {
      throw new Error("body is required");
    }
    const extraHeaders: Record<string, string> = {};
    if (params.ifMatch !== undefined && params.ifMatch.length > 0) {
      extraHeaders["If-Match"] = params.ifMatch;
    }
    return this.request<CertificateDescription | undefined>(
      "PUT",
      buildPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/certificates/{certificateName}",
        { subscriptionId, resourceGroupName, resourceName, certificateName }
      ),
      {},
      params.body,
      extraHeaders
    );
  }

  /** Generates a verification code for proof of possession flow. */
  async generateVerificationCode(
    params: GenerateVerificationCodeParams
  ): Promise<CertificateWithNonceDescription | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const resourceName = requireValue("resourceName", params.resourceName);
    const certificateName = requireValue("certificateName", params.certificateName);
    const ifMatch = requireValue("ifMatch", params.ifMatch);
    return this.request<CertificateWithNonceDescription | undefined>(
      "POST",
      buildPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/certificates/{certificateName}/generateVerificationCode",
        { subscriptionId, resourceGroupName, resourceName, certificateName }
      ),
      {},
      undefined,
      { "If-Match": ifMatch }
    );
  }

  /** Verifies the certificate's private key possession. */
  async verifyCertificate(params: VerifyCertificateParams): Promise<CertificateDescription | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const resourceName = requireValue("resourceName", params.resourceName);
    const certificateName = requireValue("certificateName", params.certificateName);
    const ifMatch = requireValue("ifMatch", params.ifMatch);
    if (params.body === undefined || params.body === null) {
      throw new Error("body is required");
    }
    return this.request<CertificateDescription | undefined>(
      "POST",
      buildPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/certificates/{certificateName}/verify",
        { subscriptionId, resourceGroupName, resourceName, certificateName }
      ),
      {},
      params.body,
      { "If-Match": ifMatch }
    );
  }

  /** Get a list of the consumer groups in the Event Hub-compatible endpoint in an IoT hub. */
  async listEventHubConsumerGroups(
    params: HubScope & { eventHubEndpointName: string }
  ): Promise<EventHubConsumerGroupsListResult | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const resourceName = requireValue("resourceName", params.resourceName);
    const eventHubEndpointName = requireValue("eventHubEndpointName", params.eventHubEndpointName);
    return this.request<EventHubConsumerGroupsListResult | undefined>(
      "GET",
      buildPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/eventHubEndpoints/{eventHubEndpointName}/ConsumerGroups",
        { subscriptionId, resourceGroupName, resourceName, eventHubEndpointName }
      ),
      {}
    );
  }

  /** Delete a consumer group from an Event Hub-compatible endpoint in an IoT hub. */
  async deleteEventHubConsumerGroup(params: ConsumerGroupScope): Promise<void> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const resourceName = requireValue("resourceName", params.resourceName);
    const eventHubEndpointName = requireValue("eventHubEndpointName", params.eventHubEndpointName);
    const name = requireValue("name", params.name);
    await this.request<undefined>(
      "DELETE",
      buildPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/eventHubEndpoints/{eventHubEndpointName}/ConsumerGroups/{name}",
        { subscriptionId, resourceGroupName, resourceName, eventHubEndpointName, name }
      ),
      {}
    );
  }

  /** Get a consumer group from the Event Hub-compatible endpoint for an IoT hub. */
  async getEventHubConsumerGroup(
    params: ConsumerGroupScope
  ): Promise<EventHubConsumerGroupInfo | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const resourceName = requireValue("resourceName", params.resourceName);
    const eventHubEndpointName = requireValue("eventHubEndpointName", params.eventHubEndpointName);
    const name = requireValue("name", params.name);
    return this.request<EventHubConsumerGroupInfo | undefined>(
      "GET",
      buildPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/eventHubEndpoints/{eventHubEndpointName}/ConsumerGroups/{name}",
        { subscriptionId, resourceGroupName, resourceName, eventHubEndpointName, name }
      ),
      {}
    );
  }

  /** Add a consumer group to an Event Hub-compatible endpoint in an IoT hub. */
  async createEventHubConsumerGroup(
    params: ConsumerGroupScope
  ): Promise<EventHubConsumerGroupInfo | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const resourceName = requireValue("resourceName", params.resourceName);
    const eventHubEndpointName = requireValue("eventHubEndpointName", params.eventHubEndpointName);
    const name = requireValue("name", params.name);
    return this.request<EventHubConsumerGroupInfo | undefined>(
      "PUT",
      buildPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/eventHubEndpoints/{eventHubEndpointName}/ConsumerGroups/{name}",
        { subscriptionId, resourceGroupName, resourceName, eventHubEndpointName, name }
      ),
      {}
    );
  }

  /** Exports all the device identities in the IoT hub identity registry to an Azure Storage blob container. */
  async exportDevices(params: ExportDevicesParams): Promise<JobResponse | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const resourceName = requireValue("resourceName", params.resourceName);
    if (params.body === undefined || params.body === null) {
      throw new Error("body is required");
    }
    return this.request<JobResponse | undefined>(
      "POST",
      buildPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/exportDevices",
        { subscriptionId, resourceGroupName, resourceName }
      ),
      {},
      params.body
    );
  }

  /** Import, update, or delete device identities in the IoT hub identity registry from a blob. */
  async importDevices(params: ImportDevicesParams): Promise<JobResponse | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const resourceName = requireValue("resourceName", params.resourceName);
    if (params.body === undefined || params.body === null) {
      throw new Error("body is required");
    }
    return this.request<JobResponse | undefined>(
      "POST",
      buildPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/importDevices",
        { subscriptionId, resourceGroupName, resourceName }
      ),
      {},
      params.body
    );
  }

  /** Get a list of all the jobs in an IoT hub. */
  async listJobs(params: HubScope): Promise<JobResponseListResult | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const resourceName = requireValue("resourceName", params.resourceName);
    return this.request<JobResponseListResult | undefined>(
      "GET",
      buildPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/jobs",
        { subscriptionId, resourceGroupName, resourceName }
      ),
      {}
    );
  }

  /** Get the details of a job from an IoT hub. */
  async getJob(params: GetJobParams): Promise<JobResponse | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const resourceName = requireValue("resourceName", params.resourceName);
    const jobId = requireValue("jobId", params.jobId);
    return this.request<JobResponse | undefined>(
      "GET",
      buildPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/jobs/{jobId}",
        { subscriptionId, resourceGroupName, resourceName, jobId }
      ),
      {}
    );
  }

  /** Get the security metadata for an IoT hub. */
  async listKeys(params: HubScope): Promise<SharedAccessSignatureAuthorizationRuleListResult | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const resourceName = requireValue("resourceName", params.resourceName);
    return this.request<SharedAccessSignatureAuthorizationRuleListResult | undefined>(
      "POST",
      buildPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/listkeys",
        { subscriptionId, resourceGroupName, resourceName }
      ),
      {}
    );
  }

  /** Get the quota metrics for an IoT hub. */
  async getQuotaMetrics(params: HubScope): Promise<IotHubQuotaMetricInfoListResult | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const resourceName = requireValue("resourceName", params.resourceName);
    return this.request<IotHubQuotaMetricInfoListResult | undefined>(
      "GET",
      buildPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/quotaMetrics",
        { subscriptionId, resourceGroupName, resourceName }
      ),
      {}
    );
  }

  /** Get the list of valid SKUs for an IoT hub. */
  async getValidSkus(params: HubScope): Promise<IotHubSkuDescriptionListResult | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const resourceName = requireValue("resourceName", params.resourceName);
    return this.request<IotHubSkuDescriptionListResult | undefined>(
      "GET",
      buildPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/skus",
        { subscriptionId, resourceGroupName, resourceName }
      ),
      {}
    );
  }
}

export function createClient(options: ClientOptions = {}): IotHubClient {
  return new IotHubClient(options);
}
