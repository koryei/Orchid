/**
 * Zero-dependency TypeScript SDK for the Azure IoT Hub Device Provisioning
 * Service (iotDps) resource provider, API version 2017-11-15.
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
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/provisioningServices/{provisioningServiceName}",
    operationId: "IotDpsResource_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/provisioningServices/{provisioningServiceName}",
    operationId: "IotDpsResource_CreateOrUpdate",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/provisioningServices/{provisioningServiceName}/certificates",
    operationId: "DpsCertificate_List",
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
    operationId: "IotDpsResource_ListKeysForKeyName",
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

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** JSON object with arbitrary string keys. */
export type JsonRecord = Record<string, unknown>;

/** Display metadata of one Microsoft.Devices operation. */
export interface OperationDisplay {
  readonly operation?: string;
  readonly provider?: string;
  readonly resource?: string;
}

/** One Microsoft.Devices REST API operation. */
export interface Operation {
  readonly name?: string;
  readonly display?: OperationDisplay;
}

/** Result of listing Microsoft.Devices operations. */
export interface OperationListResult {
  readonly value?: readonly Operation[];
  readonly nextLink?: string;
}

/** Input values for the name-availability operation. */
export interface OperationInputs {
  readonly name: string;
}

/** Description of provisioning service name availability. */
export interface NameAvailabilityInfo {
  readonly nameAvailable?: boolean;
  readonly reason?: "Invalid" | "AlreadyExists";
  readonly message?: string;
}

/** Service specific properties of a provisioning service. */
export interface IotDpsPropertiesDescription {
  readonly allocationPolicy?: "Hashed" | "GeoLatency" | "Static";
  readonly authorizationPolicies?: readonly SharedAccessSignatureAuthorizationRule[];
  readonly deviceProvisioningHostName?: string;
  readonly idScope?: string;
  readonly iotHubs?: readonly IotHubDefinitionDescription[];
  readonly provisioningState?: string;
  readonly serviceOperationsHostName?: string;
  readonly state?: string;
}

/** Description of an IoT hub linked to a provisioning service. */
export interface IotHubDefinitionDescription {
  readonly allocationWeight?: number;
  readonly applyAllocationPolicy?: boolean;
  readonly connectionString: string;
  readonly location: string;
  readonly name?: string;
}

/** SKU information of a provisioning service. */
export interface IotDpsSkuInfo {
  readonly capacity?: number;
  readonly name?: "S1";
  readonly tier?: string;
}

/** The description of a provisioning service. */
export interface ProvisioningServiceDescription {
  readonly etag?: string;
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly properties?: IotDpsPropertiesDescription;
  readonly sku?: IotDpsSkuInfo;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** List of provisioning service descriptions. */
export interface ProvisioningServiceDescriptionListResult {
  readonly value?: readonly ProvisioningServiceDescription[];
  readonly nextLink?: string;
}

/** A container holding only the tags for a resource. */
export interface TagsResource {
  readonly tags?: Record<string, string>;
}

/** The JSON-serialized X509 certificate. */
export interface CertificateBodyDescription {
  readonly certificate?: string;
}

/** Description of an X509 CA certificate. */
export interface CertificateProperties {
  readonly created?: string;
  readonly expiry?: string;
  readonly isVerified?: boolean;
  readonly subject?: string;
  readonly thumbprint?: string;
  readonly updated?: string;
}

/** The X509 certificate resource. */
export interface CertificateResponse {
  readonly etag?: string;
  readonly id?: string;
  readonly name?: string;
  readonly properties?: CertificateProperties;
  readonly type?: string;
}

/** The JSON-serialized array of certificate objects. */
export interface CertificateListDescription {
  readonly value?: readonly CertificateResponse[];
}

/** The JSON-serialized leaf certificate used for proof of possession. */
export interface VerificationCodeRequest {
  readonly certificate?: string;
}

/** Verification code response for a certificate. */
export interface VerificationCodeResponse {
  readonly etag?: string;
  readonly id?: string;
  readonly name?: string;
  readonly properties?: CertificateProperties & { readonly verificationCode?: string };
  readonly type?: string;
}

/** Rights granted by a shared access policy. */
export type AccessRightsDescription =
  | "ServiceConfig"
  | "EnrollmentRead"
  | "EnrollmentWrite"
  | "DeviceConnect"
  | "RegistrationStatusRead"
  | "RegistrationStatusWrite";

/** Description of a shared access key. */
export interface SharedAccessSignatureAuthorizationRule {
  readonly keyName: string;
  readonly primaryKey?: string;
  readonly rights: AccessRightsDescription;
  readonly secondaryKey?: string;
}

/** List of shared access keys. */
export interface SharedAccessSignatureAuthorizationRuleListResult {
  readonly value?: readonly SharedAccessSignatureAuthorizationRule[];
  readonly nextLink?: string;
}

/** Result of a long running operation. */
export interface AsyncOperationResult {
  readonly status?: string;
  readonly error?: JsonRecord;
}

/** Available SKUs of tier and units. */
export interface IotDpsSkuDefinition {
  readonly name?: "S1";
}

/** List of available SKUs. */
export interface IotDpsSkuDefinitionListResult {
  readonly value?: readonly IotDpsSkuDefinition[];
  readonly nextLink?: string;
}

/** Common error envelope returned by the provisioning service. */
export interface ErrorDetails {
  readonly Code?: string;
  readonly Details?: string;
  readonly HttpStatusCode?: string;
  readonly Message?: string;
}

/** Certificate metadata accepted as query parameters by certificate operations. */
export interface CertificateQuery {
  readonly name?: string;
  readonly rawBytes?: string;
  readonly isVerified?: boolean;
  readonly purpose?: "clientAuthentication" | "serverAuthentication";
  readonly created?: string;
  readonly lastUpdated?: string;
  readonly hasPrivateKey?: boolean;
  readonly nonce?: string;
}

/** Constructor options for {@link IotDpsClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter (defaults to the spec version). */
  apiVersion?: string;
  /** Bearer token sent as an `Authorization` header. */
  accessToken?: string;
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

/** Path parameters identifying one provisioning service. */
export interface ServiceParams {
  subscriptionId: string;
  resourceGroupName: string;
  provisioningServiceName: string;
  apiVersion?: string;
}

/** Path parameters identifying one certificate of a provisioning service. */
export interface CertificateParams extends ServiceParams {
  certificateName: string;
  /** ETag sent as the `If-Match` header. */
  ifMatch?: string;
  /** Certificate metadata forwarded as `certificate.*` query parameters. */
  certificate?: CertificateQuery;
}

/** Options accepted by `Operations_List`. */
export interface OperationsListParams {
  apiVersion?: string;
}

/** Options accepted by the subscription-wide operations. */
export interface SubscriptionParams {
  subscriptionId: string;
  apiVersion?: string;
}

/** Options accepted by the resource-group listing operation. */
export interface ResourceGroupParams {
  subscriptionId: string;
  resourceGroupName: string;
  apiVersion?: string;
}

/** Options accepted by `IotDpsResource_GetOperationResult`. */
export interface OperationResultParams extends ServiceParams {
  operationId: string;
  asyncinfo: string;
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
const DEFAULT_API_VERSION = "2017-11-15";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeSegment(value: string, label: string): string {
  if (value.length === 0) {
    throw new Error(`Missing required path parameter: ${label}`);
  }
  return encodeURIComponent(value);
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

/**
 * Typed client for the Azure Device Provisioning Service resource provider.
 *
 * @example
 * const client = new IotDpsClient({ accessToken: token });
 * const services = await client.listBySubscription({ subscriptionId: "sub" });
 */
export class IotDpsClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly accessToken: string | undefined;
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

  /** `GET /providers/Microsoft.Devices/operations` — list all available REST API operations. */
  async operationsList(params: OperationsListParams = {}, options: RequestOptions = {}): Promise<OperationListResult> {
    return this.request<OperationListResult>(
      "GET",
      "/providers/Microsoft.Devices/operations",
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /**
   * `POST /subscriptions/{subscriptionId}/providers/Microsoft.Devices/checkProvisioningServiceNameAvailability`
   * — check whether a provisioning service name is syntactically valid and usable.
   */
  async checkProvisioningServiceNameAvailability(
    params: SubscriptionParams & { body: OperationInputs },
    options: RequestOptions = {}
  ): Promise<NameAvailabilityInfo> {
    return this.request<NameAvailabilityInfo>(
      "POST",
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
        "/providers/Microsoft.Devices/checkProvisioningServiceNameAvailability",
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Devices/provisioningServices` — list by subscription. */
  async listBySubscription(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<ProvisioningServiceDescriptionListResult> {
    return this.request<ProvisioningServiceDescriptionListResult>(
      "GET",
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}/providers/Microsoft.Devices/provisioningServices`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/provisioningServices` — list by resource group. */
  async listByResourceGroup(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<ProvisioningServiceDescriptionListResult> {
    return this.request<ProvisioningServiceDescriptionListResult>(
      "GET",
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
        `/resourceGroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}` +
        "/providers/Microsoft.Devices/provisioningServices",
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../provisioningServices/{provisioningServiceName}` — get metadata without SAS keys. */
  async getProvisioningService(
    params: ServiceParams,
    options: RequestOptions = {}
  ): Promise<ProvisioningServiceDescription> {
    return this.request<ProvisioningServiceDescription>(
      "GET",
      this.servicePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PUT .../provisioningServices/{provisioningServiceName}` — create or update a provisioning service. */
  async createOrUpdateProvisioningService(
    params: ServiceParams & { body: ProvisioningServiceDescription },
    options: RequestOptions = {}
  ): Promise<ProvisioningServiceDescription> {
    return this.request<ProvisioningServiceDescription>(
      "PUT",
      this.servicePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `PATCH .../provisioningServices/{provisioningServiceName}` — update the tags of a provisioning service. */
  async updateProvisioningService(
    params: ServiceParams & { body: TagsResource },
    options: RequestOptions = {}
  ): Promise<ProvisioningServiceDescription> {
    return this.request<ProvisioningServiceDescription>(
      "PATCH",
      this.servicePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `DELETE .../provisioningServices/{provisioningServiceName}` — delete a provisioning service. */
  async deleteProvisioningService(params: ServiceParams, options: RequestOptions = {}): Promise<unknown> {
    return this.request<unknown>(
      "DELETE",
      this.servicePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../provisioningServices/{provisioningServiceName}/certificates` — list certificates. */
  async listCertificates(
    params: ServiceParams,
    options: RequestOptions = {}
  ): Promise<CertificateListDescription> {
    return this.request<CertificateListDescription>(
      "GET",
      `${this.servicePath(params)}/certificates`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../certificates/{certificateName}` — get one certificate. */
  async getCertificate(params: CertificateParams, options: RequestOptions = {}): Promise<CertificateResponse> {
    return this.request<CertificateResponse>(
      "GET",
      this.certificatePath(params),
      { ...certificateQuery(params.certificate), "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options,
      params.ifMatch
    );
  }

  /** `PUT .../certificates/{certificateName}` — add or update a certificate. */
  async createOrUpdateCertificate(
    params: CertificateParams & { body: CertificateBodyDescription },
    options: RequestOptions = {}
  ): Promise<CertificateResponse> {
    return this.request<CertificateResponse>(
      "PUT",
      this.certificatePath(params),
      { ...certificateQuery(params.certificate), "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options,
      params.ifMatch
    );
  }

  /** `DELETE .../certificates/{certificateName}` — delete a certificate. */
  async deleteCertificate(params: CertificateParams, options: RequestOptions = {}): Promise<unknown> {
    return this.request<unknown>(
      "DELETE",
      this.certificatePath(params),
      { ...certificateQuery(params.certificate), "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options,
      params.ifMatch
    );
  }

  /** `POST .../certificates/{certificateName}/generateVerificationCode` — proof-of-possession code. */
  async generateVerificationCode(
    params: CertificateParams,
    options: RequestOptions = {}
  ): Promise<VerificationCodeResponse> {
    return this.request<VerificationCodeResponse>(
      "POST",
      `${this.certificatePath(params)}/generateVerificationCode`,
      { ...certificateQuery(params.certificate), "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options,
      params.ifMatch
    );
  }

  /** `POST .../certificates/{certificateName}/verify` — verify certificate private key possession. */
  async verifyCertificate(
    params: CertificateParams & { body: VerificationCodeRequest },
    options: RequestOptions = {}
  ): Promise<CertificateResponse> {
    return this.request<CertificateResponse>(
      "POST",
      `${this.certificatePath(params)}/verify`,
      { ...certificateQuery(params.certificate), "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options,
      params.ifMatch
    );
  }

  /** `POST .../provisioningServices/{provisioningServiceName}/listkeys` — list the SAS keys. */
  async listKeys(
    params: ServiceParams,
    options: RequestOptions = {}
  ): Promise<SharedAccessSignatureAuthorizationRuleListResult> {
    return this.request<SharedAccessSignatureAuthorizationRuleListResult>(
      "POST",
      `${this.servicePath(params)}/listkeys`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `POST .../provisioningServices/{provisioningServiceName}/keys/{keyName}/listkeys` — keys for one policy. */
  async listKeysForKeyName(
    params: ServiceParams & { keyName: string },
    options: RequestOptions = {}
  ): Promise<SharedAccessSignatureAuthorizationRule> {
    return this.request<SharedAccessSignatureAuthorizationRule>(
      "POST",
      `${this.servicePath(params)}/keys/${encodeSegment(params.keyName, "keyName")}/listkeys`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../provisioningServices/{provisioningServiceName}/operationresults/{operationId}` — poll a long running operation. */
  async getOperationResult(
    params: OperationResultParams,
    options: RequestOptions = {}
  ): Promise<AsyncOperationResult> {
    return this.request<AsyncOperationResult>(
      "GET",
      `${this.servicePath(params)}/operationresults/${encodeSegment(params.operationId, "operationId")}`,
      { asyncinfo: params.asyncinfo, "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../provisioningServices/{provisioningServiceName}/skus` — valid SKUs and tiers. */
  async listValidSkus(
    params: ServiceParams,
    options: RequestOptions = {}
  ): Promise<IotDpsSkuDefinitionListResult> {
    return this.request<IotDpsSkuDefinitionListResult>(
      "GET",
      `${this.servicePath(params)}/skus`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  private servicePath(params: ServiceParams): string {
    return (
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      `/resourceGroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}` +
      `/providers/Microsoft.Devices/provisioningServices/${encodeSegment(
        params.provisioningServiceName,
        "provisioningServiceName"
      )}`
    );
  }

  private certificatePath(params: CertificateParams): string {
    return `${this.servicePath(params)}/certificates/${encodeSegment(params.certificateName, "certificateName")}`;
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions,
    ifMatch?: string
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
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        if (ifMatch !== undefined) {
          headers.set("If-Match", sanitizeHeaderValue(ifMatch));
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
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

/** Convenience factory mirroring `new IotDpsClient(options)`. */
export function createClient(options: ClientOptions = {}): IotDpsClient {
  return new IotDpsClient(options);
}
