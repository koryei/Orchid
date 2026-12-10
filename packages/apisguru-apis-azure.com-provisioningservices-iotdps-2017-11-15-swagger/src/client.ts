/**
 * Zero-dependency TypeScript SDK for the Azure IoT Hub Device Provisioning
 * Service REST API (Microsoft.Devices, api-version 2017-11-15).
 * Built exclusively on Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export type AllocationPolicy = "Hashed" | "GeoLatency" | "Static";

export type ProvisioningState =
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

export type AccessRights =
  | "ServiceConfig"
  | "EnrollmentRead"
  | "EnrollmentWrite"
  | "DeviceConnect"
  | "RegistrationStatusRead"
  | "RegistrationStatusWrite";

export type CertificatePurpose = "clientAuthentication" | "serverAuthentication";

export type NameUnavailabilityReason = "Invalid" | "AlreadyExists";

export interface OperationDisplay {
  provider?: string;
  resource?: string;
  operation?: string;
}

export interface Operation {
  name?: string;
  display?: OperationDisplay;
}

export interface OperationListResult {
  value?: Operation[];
  nextLink?: string;
}

export interface OperationInputs {
  name: string;
}

export interface NameAvailabilityInfo {
  nameAvailable?: boolean;
  reason?: NameUnavailabilityReason;
  message?: string;
}

export interface IotHubDefinitionDescription {
  applyAllocationPolicy?: boolean;
  allocationWeight?: number;
  name?: string;
  connectionString: string;
  location: string;
}

export interface SharedAccessSignatureAuthorizationRule {
  keyName: string;
  primaryKey?: string;
  secondaryKey?: string;
  rights: AccessRights;
}

export interface IotDpsSkuInfo {
  name?: "S1";
  tier?: string;
  capacity?: number;
}

export interface IotDpsPropertiesDescription {
  state?: ProvisioningState;
  allocationPolicy?: AllocationPolicy;
  iotHubs?: IotHubDefinitionDescription[];
  authorizationPolicies?: SharedAccessSignatureAuthorizationRule[];
  deviceProvisioningHostName?: string;
  idScope?: string;
  serviceOperationsHostName?: string;
  provisioningState?: string;
}

export interface ProvisioningServiceDescription {
  id?: string;
  name?: string;
  type?: string;
  location: string;
  tags?: Record<string, string>;
  etag?: string;
  properties: IotDpsPropertiesDescription;
  sku: IotDpsSkuInfo;
}

export interface ProvisioningServiceDescriptionListResult {
  value?: ProvisioningServiceDescription[];
  nextLink?: string;
}

export interface SharedAccessSignatureAuthorizationRuleListResult {
  value?: SharedAccessSignatureAuthorizationRule[];
  nextLink?: string;
}

export interface IotDpsSkuDefinition {
  name?: "S1";
}

export interface IotDpsSkuDefinitionListResult {
  value?: IotDpsSkuDefinition[];
  nextLink?: string;
}

export interface CertificateBodyDescription {
  certificate?: string;
}

export interface CertificateProperties {
  subject?: string;
  expiry?: string;
  thumbprint?: string;
  created?: string;
  updated?: string;
  isVerified?: boolean;
}

export interface CertificateResponse {
  id?: string;
  name?: string;
  etag?: string;
  type?: string;
  properties?: CertificateProperties;
}

export interface CertificateListDescription {
  value?: CertificateResponse[];
}

export interface VerificationCodeRequest {
  certificate?: string;
}

export interface VerificationCodeResponseProperties {
  subject?: string;
  expiry?: string;
  thumbprint?: string;
  created?: string;
  updated?: string;
  isVerified?: boolean;
  verificationCode?: string;
}

export interface VerificationCodeResponse {
  id?: string;
  name?: string;
  etag?: string;
  type?: string;
  properties?: VerificationCodeResponseProperties;
}

export interface ErrorMesssage {
  code?: string;
  message?: string;
  details?: string;
}

export interface AsyncOperationResult {
  status?: string;
  error?: ErrorMesssage;
}

export interface ErrorDetails {
  Code?: string;
  Message?: string;
  HttpStatusCode?: string;
  Details?: string;
}

export interface TagsResource {
  tags?: Record<string, string>;
}

export interface CertificateQuery {
  name?: string;
  rawBytes?: string;
  isVerified?: boolean;
  purpose?: CertificatePurpose;
  created?: string;
  lastUpdated?: string;
  hasPrivateKey?: boolean;
  nonce?: string;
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
  provisioningServiceName: string;
}

export interface CertificateScope extends ServiceScope {
  certificateName: string;
}

export interface KeyNameScope extends ServiceScope {
  keyName: string;
}

export interface OperationResultScope extends ServiceScope {
  operationId: string;
  asyncinfo: string;
}

export interface BodyScope<TBody> extends ServiceScope {
  body: TBody;
}

export interface CheckNameParams extends SubscriptionScope {
  body: OperationInputs;
}

export interface IfMatchParams {
  ifMatch?: string;
}

export interface CertificateMutationParams extends CertificateScope, IfMatchParams {
  certificate?: CertificateQuery;
}

export interface DeleteCertificateParams extends CertificateMutationParams {
  ifMatch: string;
}

export interface VerifyCertificateParams extends CertificateMutationParams {
  ifMatch: string;
  body: VerificationCodeRequest;
}

export interface ListCertificatesParams extends ServiceScope {}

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

const SVC = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/provisioningServices/{provisioningServiceName}";
const CERT = `${SVC}/certificates/{certificateName}`;

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "GET", path: "/providers/Microsoft.Devices/operations", operationId: "Operations_List" },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Devices/checkProvisioningServiceNameAvailability",
    operationId: "IotDpsResource_CheckProvisioningServiceNameAvailability",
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
  { method: "DELETE", path: SVC, operationId: "IotDpsResource_Delete" },
  { method: "GET", path: SVC, operationId: "IotDpsResource_Get" },
  { method: "PATCH", path: SVC, operationId: "IotDpsResource_Update" },
  { method: "PUT", path: SVC, operationId: "IotDpsResource_CreateOrUpdate" },
  { method: "GET", path: `${SVC}/certificates`, operationId: "DpsCertificates_List" },
  { method: "DELETE", path: CERT, operationId: "DpsCertificate_Delete" },
  { method: "GET", path: CERT, operationId: "DpsCertificate_Get" },
  { method: "PUT", path: CERT, operationId: "DpsCertificate_CreateOrUpdate" },
  { method: "POST", path: `${CERT}/generateVerificationCode`, operationId: "DpsCertificate_GenerateVerificationCode" },
  { method: "POST", path: `${CERT}/verify`, operationId: "DpsCertificate_VerifyCertificate" },
  { method: "POST", path: `${SVC}/keys/{keyName}/listkeys`, operationId: "IotDpsResource_ListKeysForKeyName" },
  { method: "POST", path: `${SVC}/listkeys`, operationId: "IotDpsResource_ListKeys" },
  { method: "GET", path: `${SVC}/operationresults/{operationId}`, operationId: "IotDpsResource_GetOperationResult" },
  { method: "GET", path: `${SVC}/skus`, operationId: "IotDpsResource_listValidSkus" },
];

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2017-11-15";

type QueryValue = string | number | boolean | undefined;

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

function certificateQuery(certificate: CertificateQuery | undefined): Record<string, QueryValue> {
  if (!certificate) {
    return {};
  }
  return {
    "certificate.name": certificate.name,
    "certificate.rawBytes": certificate.rawBytes,
    "certificate.isVerified": certificate.isVerified,
    "certificate.purpose": certificate.purpose,
    "certificate.created": certificate.created,
    "certificate.lastUpdated": certificate.lastUpdated,
    "certificate.hasPrivateKey": certificate.hasPrivateKey,
    "certificate.nonce": certificate.nonce,
  };
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

interface RequestOptions {
  body?: unknown;
  headers?: Record<string, string | undefined>;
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

  private buildUrl(path: string, query: Record<string, QueryValue>): string {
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

  private async request<T>(method: string, path: string, query: Record<string, QueryValue>, options: RequestOptions = {}): Promise<T> {
    const url = this.buildUrl(path, query);
    const payload = options.body === undefined ? undefined : JSON.stringify(options.body);
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      const merged: Record<string, string | undefined> = { ...this.headers, ...options.headers };
      for (const [key, value] of Object.entries(merged)) {
        if (value === undefined) {
          continue;
        }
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

  /** Lists all of the available Microsoft.Devices REST API operations. */
  async listOperations(): Promise<OperationListResult | undefined> {
    return this.request<OperationListResult | undefined>("GET", "/providers/Microsoft.Devices/operations", {});
  }

  /** Checks whether a provisioning service name is syntactically valid and usable. */
  async checkProvisioningServiceNameAvailability(params: CheckNameParams): Promise<NameAvailabilityInfo | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    if (params.body === undefined || params.body === null) {
      throw new Error("body is required");
    }
    return this.request<NameAvailabilityInfo | undefined>(
      "POST",
      buildPath("/subscriptions/{subscriptionId}/providers/Microsoft.Devices/checkProvisioningServiceNameAvailability", {
        subscriptionId,
      }),
      {},
      { body: params.body }
    );
  }

  /** Lists every provisioning service in a subscription. */
  async listBySubscription(params: SubscriptionScope): Promise<ProvisioningServiceDescriptionListResult | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    return this.request<ProvisioningServiceDescriptionListResult | undefined>(
      "GET",
      buildPath("/subscriptions/{subscriptionId}/providers/Microsoft.Devices/provisioningServices", { subscriptionId }),
      {}
    );
  }

  /** Lists every provisioning service inside a resource group. */
  async listByResourceGroup(
    params: ResourceGroupScope
  ): Promise<ProvisioningServiceDescriptionListResult | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    return this.request<ProvisioningServiceDescriptionListResult | undefined>(
      "GET",
      buildPath("/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/provisioningServices", {
        subscriptionId,
        resourceGroupName,
      }),
      {}
    );
  }

  /** Gets the metadata of a provisioning service without SAS keys. */
  async get(params: ServiceScope): Promise<ProvisioningServiceDescription | undefined> {
    const [pathParams, query] = this.serviceScope(params);
    return this.request<ProvisioningServiceDescription | undefined>("GET", buildPath(SVC, pathParams), query);
  }

  /** Creates or updates the metadata of a provisioning service. */
  async createOrUpdate(
    params: BodyScope<ProvisioningServiceDescription>
  ): Promise<ProvisioningServiceDescription | undefined> {
    const [pathParams, query] = this.serviceScope(params);
    if (params.body === undefined || params.body === null) {
      throw new Error("body is required");
    }
    return this.request<ProvisioningServiceDescription | undefined>("PUT", buildPath(SVC, pathParams), query, {
      body: params.body,
    });
  }

  /** Updates the tags of an existing provisioning service. */
  async update(params: BodyScope<TagsResource>): Promise<ProvisioningServiceDescription | undefined> {
    const [pathParams, query] = this.serviceScope(params);
    if (params.body === undefined || params.body === null) {
      throw new Error("body is required");
    }
    return this.request<ProvisioningServiceDescription | undefined>("PATCH", buildPath(SVC, pathParams), query, {
      body: params.body,
    });
  }

  /** Deletes a provisioning service. */
  async deleteService(params: ServiceScope): Promise<ProvisioningServiceDescription | undefined> {
    const [pathParams, query] = this.serviceScope(params);
    return this.request<ProvisioningServiceDescription | undefined>("DELETE", buildPath(SVC, pathParams), query);
  }

  /** Gets all certificates tied to a provisioning service. */
  async listCertificates(params: ListCertificatesParams): Promise<CertificateListDescription | undefined> {
    const [pathParams, query] = this.serviceScope(params);
    return this.request<CertificateListDescription | undefined>(
      "GET",
      buildPath(`${SVC}/certificates`, pathParams),
      query
    );
  }

  /** Gets a certificate from the provisioning service. */
  async getCertificate(params: CertificateMutationParams): Promise<CertificateResponse | undefined> {
    const [pathParams, query, headers] = this.certificateScope(params);
    return this.request<CertificateResponse | undefined>("GET", buildPath(CERT, pathParams), query, { headers });
  }

  /** Adds a new certificate or updates an existing one. */
  async createOrUpdateCertificate(
    params: CertificateMutationParams & { body: CertificateBodyDescription }
  ): Promise<CertificateResponse | undefined> {
    const [pathParams, query, headers] = this.certificateScope(params);
    if (params.body === undefined || params.body === null) {
      throw new Error("body is required");
    }
    return this.request<CertificateResponse | undefined>("PUT", buildPath(CERT, pathParams), query, {
      headers,
      body: params.body,
    });
  }

  /** Deletes the specified certificate associated with the provisioning service. */
  async deleteCertificate(params: DeleteCertificateParams): Promise<void> {
    const [pathParams, query, headers] = this.certificateScope(params);
    headers["If-Match"] = requireValue("If-Match", params.ifMatch);
    await this.request<undefined>("DELETE", buildPath(CERT, pathParams), query, { headers });
  }

  /** Generates a verification code for proof of possession. */
  async generateVerificationCode(
    params: DeleteCertificateParams
  ): Promise<VerificationCodeResponse | undefined> {
    const [pathParams, query, headers] = this.certificateScope(params);
    headers["If-Match"] = requireValue("If-Match", params.ifMatch);
    return this.request<VerificationCodeResponse | undefined>(
      "POST",
      buildPath(`${CERT}/generateVerificationCode`, pathParams),
      query,
      { headers }
    );
  }

  /** Verifies a certificate's private key possession. */
  async verifyCertificate(params: VerifyCertificateParams): Promise<CertificateResponse | undefined> {
    const [pathParams, query, headers] = this.certificateScope(params);
    headers["If-Match"] = requireValue("If-Match", params.ifMatch);
    if (params.body === undefined || params.body === null) {
      throw new Error("body is required");
    }
    return this.request<CertificateResponse | undefined>("POST", buildPath(`${CERT}/verify`, pathParams), query, {
      headers,
      body: params.body,
    });
  }

  /** Lists the primary and secondary keys for a specific key name. */
  async listKeysForKeyName(
    params: KeyNameScope
  ): Promise<SharedAccessSignatureAuthorizationRule | undefined> {
    const [pathParams, query] = this.serviceScope(params);
    const keyName = requireValue("keyName", params.keyName);
    return this.request<SharedAccessSignatureAuthorizationRule | undefined>(
      "POST",
      buildPath(`${SVC}/keys/{keyName}/listkeys`, { ...pathParams, keyName }),
      query
    );
  }

  /** Lists the primary and secondary keys for a provisioning service. */
  async listKeys(
    params: ServiceScope
  ): Promise<SharedAccessSignatureAuthorizationRuleListResult | undefined> {
    const [pathParams, query] = this.serviceScope(params);
    return this.request<SharedAccessSignatureAuthorizationRuleListResult | undefined>(
      "POST",
      buildPath(`${SVC}/listkeys`, pathParams),
      query
    );
  }

  /** Gets the status of a long running operation. */
  async getOperationResult(params: OperationResultScope): Promise<AsyncOperationResult | undefined> {
    const [pathParams, query] = this.serviceScope(params);
    const operationId = requireValue("operationId", params.operationId);
    const asyncinfo = requireValue("asyncinfo", params.asyncinfo);
    return this.request<AsyncOperationResult | undefined>(
      "GET",
      buildPath(`${SVC}/operationresults/{operationId}`, { ...pathParams, operationId }),
      { ...query, asyncinfo }
    );
  }

  /** Gets the list of valid SKUs and tiers for a provisioning service. */
  async listValidSkus(params: ServiceScope): Promise<IotDpsSkuDefinitionListResult | undefined> {
    const [pathParams, query] = this.serviceScope(params);
    return this.request<IotDpsSkuDefinitionListResult | undefined>("GET", buildPath(`${SVC}/skus`, pathParams), query);
  }

  private serviceScope(params: ServiceScope): [Record<string, string>, Record<string, QueryValue>] {
    return [
      {
        subscriptionId: requireValue("subscriptionId", params.subscriptionId),
        resourceGroupName: requireValue("resourceGroupName", params.resourceGroupName),
        provisioningServiceName: requireValue("provisioningServiceName", params.provisioningServiceName),
      },
      {},
    ];
  }

  private certificateScope(
    params: CertificateMutationParams
  ): [Record<string, string>, Record<string, QueryValue>, Record<string, string | undefined>] {
    const [pathParams, query] = this.serviceScope(params);
    pathParams["certificateName"] = requireValue("certificateName", params.certificateName);
    return [pathParams, { ...query, ...certificateQuery(params.certificate) }, { "If-Match": params.ifMatch }];
  }
}

export function createClient(options: ClientOptions = {}): IotDpsClient {
  return new IotDpsClient(options);
}
