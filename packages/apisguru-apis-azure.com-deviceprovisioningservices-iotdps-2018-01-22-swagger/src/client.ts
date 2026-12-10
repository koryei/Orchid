/**
 * Zero-dependency TypeScript SDK for the Azure IoT Hub Device Provisioning
 * Service API (`iotDpsClient`, api-version 2018-01-22).
 *
 * Only Web Standards are used: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const RG =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/provisioningServices";
const SVC = `${RG}/{provisioningServiceName}`;
const CERT = `${SVC}/certificates/{certificateName}`;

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
  { method: "GET", path: RG, operationId: "IotDpsResource_ListByResourceGroup" },
  { method: "DELETE", path: SVC, operationId: "IotDpsResource_Delete" },
  { method: "GET", path: SVC, operationId: "IotDpsResource_Get" },
  { method: "PATCH", path: SVC, operationId: "IotDpsResource_Update" },
  { method: "PUT", path: SVC, operationId: "IotDpsResource_CreateOrUpdate" },
  { method: "GET", path: `${SVC}/certificates`, operationId: "DpsCertificate_List" },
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

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Access rights of a shared access policy. */
export type AccessRightsDescription =
  | "ServiceConfig"
  | "EnrollmentRead"
  | "EnrollmentWrite"
  | "DeviceConnect"
  | "RegistrationStatusRead"
  | "RegistrationStatusWrite";

/** Current lifecycle state of a provisioning service. */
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

/** Allocation policy used by a provisioning service. */
export type AllocationPolicy = "Hashed" | "GeoLatency" | "Static";

/** Purpose of an X509 certificate. */
export type CertificatePurpose = "clientAuthentication" | "serverAuthentication";

/** Description of a shared access key. */
export interface SharedAccessSignatureAuthorizationRule {
  keyName: string;
  rights: AccessRightsDescription;
  primaryKey?: string;
  secondaryKey?: string;
}

/** Description of an IoT hub linked to a provisioning service. */
export interface IotHubDefinitionDescription {
  connectionString: string;
  location: string;
  allocationWeight?: number;
  applyAllocationPolicy?: boolean;
  name?: string;
}

/** Service specific properties of a provisioning service. */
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

/** SKU information of a provisioning service. */
export interface IotDpsSkuInfo {
  name?: "S1";
  capacity?: number;
  tier?: string;
}

/** Description of a provisioning service resource. */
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

/** Paged list of provisioning service descriptions. */
export interface ProvisioningServiceDescriptionListResult {
  value?: ProvisioningServiceDescription[];
  nextLink?: string;
}

/** Tags-only patch container. */
export interface TagsResource {
  tags?: Record<string, string>;
}

/** Input of the name availability check. */
export interface OperationInputs {
  name: string;
}

/** Result of the name availability check. */
export interface NameAvailabilityInfo {
  nameAvailable?: boolean;
  reason?: "Invalid" | "AlreadyExists";
  message?: string;
}

/** Display metadata of an operation. */
export interface OperationDisplay {
  operation?: string;
  provider?: string;
  resource?: string;
}

/** One resource-provider operation. */
export interface Operation {
  name?: string;
  display?: OperationDisplay;
}

/** Paged list of resource-provider operations. */
export interface OperationListResult {
  value?: Operation[];
  nextLink?: string;
}

/** Properties of an X509 CA certificate. */
export interface CertificateProperties {
  subject?: string;
  expiry?: string;
  thumbprint?: string;
  created?: string;
  updated?: string;
  isVerified?: boolean;
}

/** An X509 certificate resource. */
export interface CertificateResponse {
  id?: string;
  name?: string;
  type?: string;
  etag?: string;
  properties?: CertificateProperties;
}

/** List of certificates. */
export interface CertificateListDescription {
  value?: CertificateResponse[];
}

/** Body used to upload a certificate. */
export interface CertificateBodyDescription {
  certificate?: string;
}

/** Body used to verify a certificate. */
export interface VerificationCodeRequest {
  certificate?: string;
}

/** Properties of a generated verification code. */
export interface VerificationCodeProperties extends CertificateProperties {
  verificationCode?: string;
}

/** Response of the verification-code generation. */
export interface VerificationCodeResponse {
  id?: string;
  name?: string;
  type?: string;
  etag?: string;
  properties?: VerificationCodeProperties;
}

/** Paged list of shared access policies. */
export interface SharedAccessSignatureAuthorizationRuleListResult {
  value?: SharedAccessSignatureAuthorizationRule[];
  nextLink?: string;
}

/** Error payload of a long running operation. */
export interface ErrorMesssage {
  code?: string;
  message?: string;
  details?: string;
}

/** Result of a long running operation. */
export interface AsyncOperationResult {
  status?: string;
  error?: ErrorMesssage;
}

/** One available SKU. */
export interface IotDpsSkuDefinition {
  name?: "S1";
}

/** List of available SKUs. */
export interface IotDpsSkuDefinitionListResult {
  value?: IotDpsSkuDefinition[];
  nextLink?: string;
}

/** Default error body returned by the service. */
export interface ErrorDetails {
  code?: string;
  message?: string;
  details?: string;
  httpStatusCode?: string;
}

/**
 * Query parameters describing the certificate an operation targets.
 *
 * The index signature keeps the object assignable to the generic query map
 * while every documented parameter stays explicitly typed.
 */
export interface CertificateQuery {
  [key: string]: QueryValue;
  "certificate.name"?: string;
  "certificate.rawBytes"?: string;
  "certificate.isVerified"?: boolean;
  "certificate.purpose"?: CertificatePurpose;
  "certificate.created"?: string;
  "certificate.lastUpdated"?: string;
  "certificate.hasPrivateKey"?: boolean;
  "certificate.nonce"?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2018-01-22`. */
  apiVersion?: string;
  /** Optional bearer token sent as an `Authorization` header. */
  token?: string;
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
const DEFAULT_API_VERSION = "2018-01-22";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

interface RequestSpec {
  method: string;
  path: string;
  pathParams?: Record<string, string>;
  query?: Record<string, QueryValue>;
  headers?: Record<string, string>;
  body?: unknown;
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function fillPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{([^}]+)\}/g, (_whole, name: string): string => {
    const value = params[name];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return encodeURIComponent(value);
  });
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
 * Typed client for the Azure IoT Hub Device Provisioning Service API.
 *
 * @example
 * const client = new OrchidClient({ token: process.env.AZURE_TOKEN });
 * const services = await client.listBySubscription("sub-id");
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.token = options.token;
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

  /** `GET /providers/Microsoft.Devices/operations` — list provider operations. */
  async operationsList(options: RequestOptions = {}): Promise<OperationListResult> {
    return this.request<OperationListResult>(
      { method: "GET", path: "/providers/Microsoft.Devices/operations" },
      options
    );
  }

  /** `POST .../checkProvisioningServiceNameAvailability` — check a service name. */
  async checkProvisioningServiceNameAvailability(
    subscriptionId: string,
    body: OperationInputs,
    options: RequestOptions = {}
  ): Promise<NameAvailabilityInfo> {
    return this.request<NameAvailabilityInfo>(
      {
        method: "POST",
        path: "/subscriptions/{subscriptionId}/providers/Microsoft.Devices/checkProvisioningServiceNameAvailability",
        pathParams: { subscriptionId },
        body,
      },
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Devices/provisioningServices`. */
  async listBySubscription(
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<ProvisioningServiceDescriptionListResult> {
    return this.request<ProvisioningServiceDescriptionListResult>(
      {
        method: "GET",
        path: "/subscriptions/{subscriptionId}/providers/Microsoft.Devices/provisioningServices",
        pathParams: { subscriptionId },
      },
      options
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/.../provisioningServices`. */
  async listByResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<ProvisioningServiceDescriptionListResult> {
    return this.request<ProvisioningServiceDescriptionListResult>(
      { method: "GET", path: RG, pathParams: { subscriptionId, resourceGroupName } },
      options
    );
  }

  /** `GET .../provisioningServices/{provisioningServiceName}` — non-security metadata. */
  async get(
    subscriptionId: string,
    resourceGroupName: string,
    provisioningServiceName: string,
    options: RequestOptions = {}
  ): Promise<ProvisioningServiceDescription> {
    return this.request<ProvisioningServiceDescription>(
      { method: "GET", path: SVC, pathParams: { subscriptionId, resourceGroupName, provisioningServiceName } },
      options
    );
  }

  /** `PUT .../provisioningServices/{provisioningServiceName}` — create or update. */
  async createOrUpdate(
    subscriptionId: string,
    resourceGroupName: string,
    provisioningServiceName: string,
    body: ProvisioningServiceDescription,
    options: RequestOptions = {}
  ): Promise<ProvisioningServiceDescription> {
    return this.request<ProvisioningServiceDescription>(
      {
        method: "PUT",
        path: SVC,
        pathParams: { subscriptionId, resourceGroupName, provisioningServiceName },
        body,
      },
      options
    );
  }

  /** `PATCH .../provisioningServices/{provisioningServiceName}` — update tags. */
  async update(
    subscriptionId: string,
    resourceGroupName: string,
    provisioningServiceName: string,
    body: TagsResource,
    options: RequestOptions = {}
  ): Promise<ProvisioningServiceDescription> {
    return this.request<ProvisioningServiceDescription>(
      {
        method: "PATCH",
        path: SVC,
        pathParams: { subscriptionId, resourceGroupName, provisioningServiceName },
        body,
      },
      options
    );
  }

  /** `DELETE .../provisioningServices/{provisioningServiceName}`. */
  async delete(
    subscriptionId: string,
    resourceGroupName: string,
    provisioningServiceName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    try {
      await this.request<void>(
        { method: "DELETE", path: SVC, pathParams: { subscriptionId, resourceGroupName, provisioningServiceName } },
        options
      );
    } catch (error) {
      if (error instanceof ApiError && error.status === 404) {
        return;
      }
      throw error;
    }
  }

  /** `GET .../provisioningServices/{provisioningServiceName}/certificates`. */
  async certificatesList(
    subscriptionId: string,
    resourceGroupName: string,
    provisioningServiceName: string,
    options: RequestOptions = {}
  ): Promise<CertificateListDescription> {
    return this.request<CertificateListDescription>(
      {
        method: "GET",
        path: `${SVC}/certificates`,
        pathParams: { subscriptionId, resourceGroupName, provisioningServiceName },
      },
      options
    );
  }

  /** `GET .../certificates/{certificateName}`. */
  async certificatesGet(
    subscriptionId: string,
    resourceGroupName: string,
    provisioningServiceName: string,
    certificateName: string,
    ifMatch?: string,
    options: RequestOptions = {}
  ): Promise<CertificateResponse> {
    return this.request<CertificateResponse>(
      {
        method: "GET",
        path: CERT,
        pathParams: { subscriptionId, resourceGroupName, provisioningServiceName, certificateName },
        headers: ifMatch === undefined ? undefined : { "If-Match": ifMatch },
      },
      options
    );
  }

  /** `PUT .../certificates/{certificateName}` — upload or update a certificate. */
  async certificatesCreateOrUpdate(
    subscriptionId: string,
    resourceGroupName: string,
    provisioningServiceName: string,
    certificateName: string,
    body: CertificateBodyDescription,
    ifMatch?: string,
    options: RequestOptions = {}
  ): Promise<CertificateResponse> {
    return this.request<CertificateResponse>(
      {
        method: "PUT",
        path: CERT,
        pathParams: { subscriptionId, resourceGroupName, provisioningServiceName, certificateName },
        headers: ifMatch === undefined ? undefined : { "If-Match": ifMatch },
        body,
      },
      options
    );
  }

  /** `DELETE .../certificates/{certificateName}`. */
  async certificatesDelete(
    subscriptionId: string,
    resourceGroupName: string,
    provisioningServiceName: string,
    certificateName: string,
    ifMatch: string,
    query: CertificateQuery = {},
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<void>(
      {
        method: "DELETE",
        path: CERT,
        pathParams: { subscriptionId, resourceGroupName, provisioningServiceName, certificateName },
        headers: { "If-Match": ifMatch },
        query,
      },
      options
    );
  }

  /** `POST .../certificates/{certificateName}/generateVerificationCode`. */
  async certificatesGenerateVerificationCode(
    subscriptionId: string,
    resourceGroupName: string,
    provisioningServiceName: string,
    certificateName: string,
    ifMatch: string,
    query: CertificateQuery = {},
    options: RequestOptions = {}
  ): Promise<VerificationCodeResponse> {
    return this.request<VerificationCodeResponse>(
      {
        method: "POST",
        path: `${CERT}/generateVerificationCode`,
        pathParams: { subscriptionId, resourceGroupName, provisioningServiceName, certificateName },
        headers: { "If-Match": ifMatch },
        query,
      },
      options
    );
  }

  /** `POST .../certificates/{certificateName}/verify` — prove private-key possession. */
  async certificatesVerifyCertificate(
    subscriptionId: string,
    resourceGroupName: string,
    provisioningServiceName: string,
    certificateName: string,
    ifMatch: string,
    body: VerificationCodeRequest,
    query: CertificateQuery = {},
    options: RequestOptions = {}
  ): Promise<CertificateResponse> {
    return this.request<CertificateResponse>(
      {
        method: "POST",
        path: `${CERT}/verify`,
        pathParams: { subscriptionId, resourceGroupName, provisioningServiceName, certificateName },
        headers: { "If-Match": ifMatch },
        query,
        body,
      },
      options
    );
  }

  /** `POST .../provisioningServices/{provisioningServiceName}/listkeys`. */
  async listKeys(
    subscriptionId: string,
    resourceGroupName: string,
    provisioningServiceName: string,
    options: RequestOptions = {}
  ): Promise<SharedAccessSignatureAuthorizationRuleListResult> {
    return this.request<SharedAccessSignatureAuthorizationRuleListResult>(
      {
        method: "POST",
        path: `${SVC}/listkeys`,
        pathParams: { subscriptionId, resourceGroupName, provisioningServiceName },
      },
      options
    );
  }

  /** `POST .../keys/{keyName}/listkeys`. */
  async listKeysForKeyName(
    subscriptionId: string,
    resourceGroupName: string,
    provisioningServiceName: string,
    keyName: string,
    options: RequestOptions = {}
  ): Promise<SharedAccessSignatureAuthorizationRule> {
    return this.request<SharedAccessSignatureAuthorizationRule>(
      {
        method: "POST",
        path: `${SVC}/keys/{keyName}/listkeys`,
        pathParams: { subscriptionId, resourceGroupName, provisioningServiceName, keyName },
      },
      options
    );
  }

  /** `GET .../operationresults/{operationId}` — poll a long running operation. */
  async getOperationResult(
    subscriptionId: string,
    resourceGroupName: string,
    provisioningServiceName: string,
    operationId: string,
    asyncinfo: string,
    options: RequestOptions = {}
  ): Promise<AsyncOperationResult> {
    return this.request<AsyncOperationResult>(
      {
        method: "GET",
        path: `${SVC}/operationresults/{operationId}`,
        pathParams: { subscriptionId, resourceGroupName, provisioningServiceName, operationId },
        query: { asyncinfo },
      },
      options
    );
  }

  /** `GET .../provisioningServices/{provisioningServiceName}/skus`. */
  async listValidSkus(
    subscriptionId: string,
    resourceGroupName: string,
    provisioningServiceName: string,
    options: RequestOptions = {}
  ): Promise<IotDpsSkuDefinitionListResult> {
    return this.request<IotDpsSkuDefinitionListResult>(
      {
        method: "GET",
        path: `${SVC}/skus`,
        pathParams: { subscriptionId, resourceGroupName, provisioningServiceName },
      },
      options
    );
  }

  private async request<T>(spec: RequestSpec, options: RequestOptions): Promise<T> {
    const url = this.buildUrl(fillPath(spec.path, spec.pathParams ?? {}), {
      "api-version": this.apiVersion,
      ...spec.query,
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
        for (const [key, value] of Object.entries(spec.headers ?? {})) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
        }
        let payload: string | undefined;
        if (spec.body !== undefined) {
          payload = JSON.stringify(spec.body);
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method: spec.method,
          headers,
          body: payload,
          signal: controller.signal,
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
        throw new ApiError(`HTTP ${response.status} for ${spec.method} ${spec.path}`, response.status, parsed);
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
    throw new Error(`Request failed: ${spec.method} ${spec.path}`);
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
