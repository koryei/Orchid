/**
 * Zero-dependency TypeScript SDK for the Azure IoT Hub Device Provisioning
 * Service REST API (2017-08-21-preview).
 *
 * Uses only Web Standards: fetch, URL, Headers and AbortController.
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

export type AllocationPolicy = "Hashed" | "GeoLatency" | "Static";

export type ProvisioningServiceState =
  | "Activating"
  | "Active"
  | "Deleting"
  | "Deleted"
  | "ActivationFailed"
  | "DeletionFailed"
  | "Transitioning"
  | "Suspending"
  | "Suspended"
  | "Resuming"
  | "FailingOver"
  | "FailoverFailed";

export type AccessRightsDescription =
  | "ServiceConfig"
  | "EnrollmentRead"
  | "EnrollmentWrite"
  | "DeviceConnect"
  | "RegistrationStatusRead"
  | "RegistrationStatusWrite";

export type CertificatePurpose = "clientAuthentication" | "serverAuthentication";

export type NameUnavailabilityReason = "Invalid" | "AlreadyExists";

export type IotDpsSku = "S1";

export interface SharedAccessSignatureAuthorizationRule {
  keyName: string;
  primaryKey?: string;
  rights: AccessRightsDescription;
  secondaryKey?: string;
}

export interface SharedAccessSignatureAuthorizationRuleListResult {
  nextLink?: string;
  value?: SharedAccessSignatureAuthorizationRule[];
}

export interface IotHubDefinitionDescription {
  allocationWeight?: number;
  applyAllocationPolicy?: boolean;
  connectionString: string;
  location: string;
  name?: string;
}

export interface IotDpsPropertiesDescription {
  allocationPolicy?: AllocationPolicy;
  authorizationPolicies?: SharedAccessSignatureAuthorizationRule[];
  deviceProvisioningHostName?: string;
  idScope?: string;
  iotHubs?: IotHubDefinitionDescription[];
  provisioningState?: string;
  serviceOperationsHostName?: string;
  state?: ProvisioningServiceState;
}

export interface IotDpsSkuInfo {
  capacity?: number;
  name?: IotDpsSku;
  tier?: string;
}

export interface ProvisioningServiceDescription extends Resource {
  etag?: string;
  properties: IotDpsPropertiesDescription;
  sku: IotDpsSkuInfo;
}

export interface ProvisioningServiceDescriptionListResult {
  nextLink?: string;
  value?: ProvisioningServiceDescription[];
}

export interface CertificateProperties {
  created?: string;
  expiry?: string;
  isVerified?: boolean;
  subject?: string;
  thumbprint?: string;
  updated?: string;
}

export interface CertificateResponse extends Resource {
  etag?: string;
  properties?: CertificateProperties;
}

export interface CertificateListDescription {
  value?: CertificateResponse[];
}

export interface CertificateBodyDescription {
  certificate?: string;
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

export interface OperationInputs {
  name: string;
}

export interface NameAvailabilityInfo {
  message?: string;
  nameAvailable?: boolean;
  reason?: NameUnavailabilityReason;
}

export interface ErrorMesssage {
  code?: string;
  details?: string;
  message?: string;
}

export interface AsyncOperationResult {
  error?: ErrorMesssage;
  status?: string;
}

export interface ErrorDetails {
  code?: string;
  details?: string;
  httpStatusCode?: string;
  message?: string;
}

export interface VerificationCodeRequest {
  certificate?: string;
}

export interface VerificationCodeResponse {
  created?: string;
  etag?: string;
  expiry?: string;
  isVerified?: boolean;
  name?: string;
  subject?: string;
  thumbprint?: string;
  updated?: string;
  verificationCode?: string;
}

export interface IotDpsSkuDefinition {
  name?: IotDpsSku;
}

export interface IotDpsSkuDefinitionListResult {
  nextLink?: string;
  value?: IotDpsSkuDefinition[];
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

export interface ProvisioningServiceScope extends ResourceGroupScope {
  provisioningServiceName: string;
}

export interface CertificateScope extends ProvisioningServiceScope {
  certificateName: string;
}

export interface KeyScope extends ProvisioningServiceScope {
  keyName: string;
}

export interface OperationResultScope extends ProvisioningServiceScope {
  operationId: string;
  asyncinfo: string;
}

/** Optional `certificate.*` query parameters accepted by certificate operations. */
export interface CertificateQueryOptions {
  certificateCommonName?: string;
  certificateRawBytes?: string;
  certificateIsVerified?: boolean;
  certificatePurpose?: CertificatePurpose;
  certificateCreated?: string;
  certificateLastUpdated?: string;
  certificateHasPrivateKey?: boolean;
  certificateNonce?: string;
}

export interface DeleteCertificateParams extends CertificateScope, CertificateQueryOptions {
  ifMatch: string;
}

export interface GetCertificateParams extends CertificateScope {
  ifMatch?: string;
}

export interface CreateOrUpdateCertificateParams extends CertificateScope {
  ifMatch?: string;
  body: CertificateBodyDescription;
}

export interface GenerateVerificationCodeParams extends CertificateScope, CertificateQueryOptions {
  ifMatch: string;
}

export interface VerifyCertificateParams extends CertificateScope, CertificateQueryOptions {
  ifMatch: string;
  body: VerificationCodeRequest;
}

export interface CreateOrUpdateProvisioningServiceParams extends ProvisioningServiceScope {
  body: ProvisioningServiceDescription;
}

export interface CheckNameAvailabilityParams extends SubscriptionScope {
  body: OperationInputs;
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
    method: "POST",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Devices/checkProvisioningServiceNameAvailability",
    operationId: "IotDpsResource_CheckNameAvailability",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Devices/provisioningServices",
    operationId: "IotDpsResource_ListBySubscription",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/provisioningServices",
    operationId: "IotDpsResource_ListByResourceGroup",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/provisioningServices/{provisioningServiceName}",
    operationId: "IotDpsResource_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/provisioningServices/{provisioningServiceName}",
    operationId: "IotDpsResource_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/provisioningServices/{provisioningServiceName}",
    operationId: "IotDpsResource_CreateOrUpdate",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/provisioningServices/{provisioningServiceName}/certificates",
    operationId: "DpsCertificates_List",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/provisioningServices/{provisioningServiceName}/certificates/{certificateName}",
    operationId: "DpsCertificate_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/provisioningServices/{provisioningServiceName}/certificates/{certificateName}",
    operationId: "DpsCertificate_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/provisioningServices/{provisioningServiceName}/certificates/{certificateName}",
    operationId: "DpsCertificate_CreateOrUpdate",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/provisioningServices/{provisioningServiceName}/certificates/{certificateName}/generateVerificationCode",
    operationId: "DpsCertificate_GenerateVerificationCode",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/provisioningServices/{provisioningServiceName}/certificates/{certificateName}/verify",
    operationId: "DpsCertificate_VerifyCertificate",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/provisioningServices/{provisioningServiceName}/keys/{keyName}/listkeys",
    operationId: "IotDpsResource_GetKeysForKeyName",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/provisioningServices/{provisioningServiceName}/listkeys",
    operationId: "IotDpsResource_ListKeys",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/provisioningServices/{provisioningServiceName}/operationresults/{operationId}",
    operationId: "IotDpsResource_GetOperationResult",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/provisioningServices/{provisioningServiceName}/skus",
    operationId: "IotDpsResource_listValidSkus",
  },
];

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2017-08-21-preview";
const OPERATIONS_PATH = "/providers/Microsoft.Devices/operations";
const SERVICE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/provisioningServices/{provisioningServiceName}";
const CERTIFICATE_PATH = `${SERVICE_PATH}/certificates/{certificateName}`;

type QueryValue = string | number | boolean | undefined;
type QueryParams = Record<string, QueryValue>;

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

function certificateQuery(options: CertificateQueryOptions): QueryParams {
  return {
    "certificate.name": options.certificateCommonName,
    "certificate.rawBytes": options.certificateRawBytes,
    "certificate.isVerified": options.certificateIsVerified,
    "certificate.purpose": options.certificatePurpose,
    "certificate.created": options.certificateCreated,
    "certificate.lastUpdated": options.certificateLastUpdated,
    "certificate.hasPrivateKey": options.certificateHasPrivateKey,
    "certificate.nonce": options.certificateNonce,
  };
}

export class IotDpsClient {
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

  private async request<T>(
    method: string,
    path: string,
    query: QueryParams,
    body?: unknown,
    extraHeaders: Record<string, string> = {}
  ): Promise<T> {
    const url = this.buildUrl(path, query);
    const payload = body === undefined ? undefined : JSON.stringify(body);

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      for (const [key, value] of Object.entries({ ...this.headers, ...extraHeaders })) {
        if (/[\r\n]/.test(value)) {
          throw new Error("Invalid CRLF sequence in header value");
        }
        headers.set(key, value);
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
    throw new ApiError("Request failed after retries", 0, undefined);
  }

  /** Lists all available Microsoft.Devices REST API operations. */
  async listOperations(): Promise<OperationListResult | undefined> {
    return this.request<OperationListResult | undefined>("GET", OPERATIONS_PATH, {});
  }

  /** Checks whether a provisioning service name is available. */
  async checkNameAvailability(params: CheckNameAvailabilityParams): Promise<NameAvailabilityInfo | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    if (params.body === undefined || params.body === null) {
      throw new Error("body is required");
    }
    return this.request<NameAvailabilityInfo | undefined>(
      "POST",
      buildPath(
        "/subscriptions/{subscriptionId}/providers/Microsoft.Devices/checkProvisioningServiceNameAvailability",
        { subscriptionId }
      ),
      {},
      params.body
    );
  }

  /** Gets all provisioning services in a subscription. */
  async listBySubscription(
    params: SubscriptionScope
  ): Promise<ProvisioningServiceDescriptionListResult | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    return this.request<ProvisioningServiceDescriptionListResult | undefined>(
      "GET",
      buildPath("/subscriptions/{subscriptionId}/providers/Microsoft.Devices/provisioningServices", {
        subscriptionId,
      }),
      {}
    );
  }

  /** Gets all provisioning services in a resource group. */
  async listByResourceGroup(
    params: ResourceGroupScope
  ): Promise<ProvisioningServiceDescriptionListResult | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    return this.request<ProvisioningServiceDescriptionListResult | undefined>(
      "GET",
      buildPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/provisioningServices",
        { subscriptionId, resourceGroupName }
      ),
      {}
    );
  }

  /** Deletes a provisioning service. */
  async deleteProvisioningService(params: ProvisioningServiceScope): Promise<void> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const provisioningServiceName = requireValue("provisioningServiceName", params.provisioningServiceName);
    await this.request<undefined>(
      "DELETE",
      buildPath(SERVICE_PATH, { subscriptionId, resourceGroupName, provisioningServiceName }),
      {}
    );
  }

  /** Gets the non-security related metadata of a provisioning service. */
  async getProvisioningService(
    params: ProvisioningServiceScope
  ): Promise<ProvisioningServiceDescription | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const provisioningServiceName = requireValue("provisioningServiceName", params.provisioningServiceName);
    return this.request<ProvisioningServiceDescription | undefined>(
      "GET",
      buildPath(SERVICE_PATH, { subscriptionId, resourceGroupName, provisioningServiceName }),
      {}
    );
  }

  /** Creates or updates the metadata of a provisioning service. */
  async createOrUpdateProvisioningService(
    params: CreateOrUpdateProvisioningServiceParams
  ): Promise<ProvisioningServiceDescription | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const provisioningServiceName = requireValue("provisioningServiceName", params.provisioningServiceName);
    if (params.body === undefined || params.body === null) {
      throw new Error("body is required");
    }
    return this.request<ProvisioningServiceDescription | undefined>(
      "PUT",
      buildPath(SERVICE_PATH, { subscriptionId, resourceGroupName, provisioningServiceName }),
      {},
      params.body
    );
  }

  /** Gets all certificates tied to a provisioning service. */
  async listCertificates(params: ProvisioningServiceScope): Promise<CertificateListDescription | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const provisioningServiceName = requireValue("provisioningServiceName", params.provisioningServiceName);
    return this.request<CertificateListDescription | undefined>(
      "GET",
      buildPath(`${SERVICE_PATH}/certificates`, {
        subscriptionId,
        resourceGroupName,
        provisioningServiceName,
      }),
      {}
    );
  }

  /** Deletes a certificate from a provisioning service. */
  async deleteCertificate(params: DeleteCertificateParams): Promise<void> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const provisioningServiceName = requireValue("provisioningServiceName", params.provisioningServiceName);
    const certificateName = requireValue("certificateName", params.certificateName);
    const ifMatch = requireValue("ifMatch", params.ifMatch);
    await this.request<undefined>(
      "DELETE",
      buildPath(CERTIFICATE_PATH, {
        subscriptionId,
        resourceGroupName,
        provisioningServiceName,
        certificateName,
      }),
      certificateQuery(params),
      undefined,
      { "If-Match": ifMatch }
    );
  }

  /** Gets a certificate from a provisioning service. */
  async getCertificate(params: GetCertificateParams): Promise<CertificateResponse | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const provisioningServiceName = requireValue("provisioningServiceName", params.provisioningServiceName);
    const certificateName = requireValue("certificateName", params.certificateName);
    const extraHeaders: Record<string, string> = {};
    if (params.ifMatch !== undefined) {
      extraHeaders["If-Match"] = requireValue("ifMatch", params.ifMatch);
    }
    return this.request<CertificateResponse | undefined>(
      "GET",
      buildPath(CERTIFICATE_PATH, {
        subscriptionId,
        resourceGroupName,
        provisioningServiceName,
        certificateName,
      }),
      {},
      undefined,
      extraHeaders
    );
  }

  /** Adds a new certificate or updates an existing one. */
  async createOrUpdateCertificate(
    params: CreateOrUpdateCertificateParams
  ): Promise<CertificateResponse | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const provisioningServiceName = requireValue("provisioningServiceName", params.provisioningServiceName);
    const certificateName = requireValue("certificateName", params.certificateName);
    if (params.body === undefined || params.body === null) {
      throw new Error("body is required");
    }
    const extraHeaders: Record<string, string> = {};
    if (params.ifMatch !== undefined) {
      extraHeaders["If-Match"] = requireValue("ifMatch", params.ifMatch);
    }
    return this.request<CertificateResponse | undefined>(
      "PUT",
      buildPath(CERTIFICATE_PATH, {
        subscriptionId,
        resourceGroupName,
        provisioningServiceName,
        certificateName,
      }),
      {},
      params.body,
      extraHeaders
    );
  }

  /** Generates a verification code for Proof of Possession. */
  async generateVerificationCode(
    params: GenerateVerificationCodeParams
  ): Promise<VerificationCodeResponse | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const provisioningServiceName = requireValue("provisioningServiceName", params.provisioningServiceName);
    const certificateName = requireValue("certificateName", params.certificateName);
    const ifMatch = requireValue("ifMatch", params.ifMatch);
    return this.request<VerificationCodeResponse | undefined>(
      "POST",
      buildPath(`${CERTIFICATE_PATH}/generateVerificationCode`, {
        subscriptionId,
        resourceGroupName,
        provisioningServiceName,
        certificateName,
      }),
      certificateQuery(params),
      undefined,
      { "If-Match": ifMatch }
    );
  }

  /** Verifies a certificate for a provisioning service. */
  async verifyCertificate(params: VerifyCertificateParams): Promise<CertificateResponse | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const provisioningServiceName = requireValue("provisioningServiceName", params.provisioningServiceName);
    const certificateName = requireValue("certificateName", params.certificateName);
    const ifMatch = requireValue("ifMatch", params.ifMatch);
    if (params.body === undefined || params.body === null) {
      throw new Error("body is required");
    }
    return this.request<CertificateResponse | undefined>(
      "POST",
      buildPath(`${CERTIFICATE_PATH}/verify`, {
        subscriptionId,
        resourceGroupName,
        provisioningServiceName,
        certificateName,
      }),
      certificateQuery(params),
      params.body,
      { "If-Match": ifMatch }
    );
  }

  /** Gets a shared access policy by name from a provisioning service. */
  async getKeysForKeyName(
    params: KeyScope
  ): Promise<SharedAccessSignatureAuthorizationRule | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const provisioningServiceName = requireValue("provisioningServiceName", params.provisioningServiceName);
    const keyName = requireValue("keyName", params.keyName);
    return this.request<SharedAccessSignatureAuthorizationRule | undefined>(
      "POST",
      buildPath(`${SERVICE_PATH}/keys/{keyName}/listkeys`, {
        subscriptionId,
        resourceGroupName,
        provisioningServiceName,
        keyName,
      }),
      {}
    );
  }

  /** Gets the security metadata for a provisioning service. */
  async listKeys(
    params: ProvisioningServiceScope
  ): Promise<SharedAccessSignatureAuthorizationRuleListResult | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const provisioningServiceName = requireValue("provisioningServiceName", params.provisioningServiceName);
    return this.request<SharedAccessSignatureAuthorizationRuleListResult | undefined>(
      "POST",
      buildPath(`${SERVICE_PATH}/listkeys`, {
        subscriptionId,
        resourceGroupName,
        provisioningServiceName,
      }),
      {}
    );
  }

  /** Gets the status of a long running operation. */
  async getOperationResult(params: OperationResultScope): Promise<AsyncOperationResult | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const provisioningServiceName = requireValue("provisioningServiceName", params.provisioningServiceName);
    const operationId = requireValue("operationId", params.operationId);
    const asyncinfo = requireValue("asyncinfo", params.asyncinfo);
    return this.request<AsyncOperationResult | undefined>(
      "GET",
      buildPath(`${SERVICE_PATH}/operationresults/{operationId}`, {
        subscriptionId,
        resourceGroupName,
        provisioningServiceName,
        operationId,
      }),
      { asyncinfo }
    );
  }

  /** Gets the list of valid SKUs for a provisioning service. */
  async listValidSkus(
    params: ProvisioningServiceScope
  ): Promise<IotDpsSkuDefinitionListResult | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const provisioningServiceName = requireValue("provisioningServiceName", params.provisioningServiceName);
    return this.request<IotDpsSkuDefinitionListResult | undefined>(
      "GET",
      buildPath(`${SERVICE_PATH}/skus`, {
        subscriptionId,
        resourceGroupName,
        provisioningServiceName,
      }),
      {}
    );
  }
}

export function createClient(options: ClientOptions = {}): IotDpsClient {
  return new IotDpsClient(options);
}
