/**
 * Zero-dependency TypeScript SDK for the Azure IoT Hub Resource Provider
 * (`apisguru-apis-azure.com-iothub-2017-07-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Every untrusted input (path parameters, headers, request bodies, response
 * payloads and access tokens) passes through an explicit hardening layer:
 * SSRF/origin pinning, path-traversal rejection, prototype-pollution stripping,
 * CRLF/header-injection rejection, payload-size and nesting limits, secret
 * redaction in errors and single-flight token refresh.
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

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** A bearer token, or an async provider invoked at most once per refresh. */
export type TokenProvider = string | (() => string | Promise<string>);

/** A generic JSON object returned by the Azure ARM API. */
export interface JsonObject {
  readonly [key: string]: unknown;
}

/** The error envelope returned by the Azure ARM API. */
export interface ErrorDetails extends JsonObject {
  readonly Code?: string;
  readonly Details?: string;
  readonly HttpStatusCode?: string;
  readonly Message?: string;
}

/** One IoT Hub REST API operation. */
export interface Operation extends JsonObject {
  readonly name?: string;
  readonly display?: {
    readonly provider?: string;
    readonly resource?: string;
    readonly operation?: string;
  };
}

/** Result of the request to list IoT Hub operations. */
export interface OperationListResult extends JsonObject {
  readonly value?: readonly Operation[];
  readonly nextLink?: string;
}

/** The description of an IoT hub. */
export interface IotHubDescription extends JsonObject {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly location?: string;
  readonly etag?: string;
  readonly tags?: Record<string, string>;
  readonly properties?: IotHubProperties;
  readonly resourcegroup?: string;
  readonly subscriptionid?: string;
  readonly sku?: IotHubSkuInfo;
}

/** The properties of an IoT hub. */
export interface IotHubProperties extends JsonObject {
  readonly hostName?: string;
  readonly provisioningState?: string;
  readonly comments?: string;
  readonly features?: string;
  readonly enableFileUploadNotifications?: boolean;
  readonly authorizationPolicies?: readonly SharedAccessSignatureAuthorizationRule[];
  readonly eventHubEndpoints?: Record<string, EventHubProperties>;
  readonly messagingEndpoints?: Record<string, JsonObject>;
  readonly storageEndpoints?: Record<string, JsonObject>;
  readonly ipFilterRules?: readonly IpFilterRule[];
  readonly cloudToDevice?: JsonObject;
  readonly operationsMonitoringProperties?: JsonObject;
  readonly routing?: JsonObject;
}

/** The properties of the provisioned Event Hub-compatible endpoint. */
export interface EventHubProperties extends JsonObject {
  readonly endpoint?: string;
  readonly partitionCount?: number;
  readonly partitionIds?: readonly string[];
  readonly path?: string;
  readonly retentionTimeInDays?: number;
}

/** The IP filter rules for the IoT hub. */
export interface IpFilterRule extends JsonObject {
  readonly filterName?: string;
  readonly action?: string;
  readonly ipMask?: string;
}

/** Information about the SKU of the IoT hub. */
export interface IotHubSkuInfo extends JsonObject {
  readonly name?: string;
  readonly tier?: string;
  readonly capacity?: number;
}

/** The JSON-serialized array of IotHubDescription objects with a next link. */
export interface IotHubDescriptionListResult extends JsonObject {
  readonly value?: readonly IotHubDescription[];
  readonly nextLink?: string;
}

/** The properties indicating whether a given IoT hub name is available. */
export interface IotHubNameAvailabilityInfo extends JsonObject {
  readonly nameAvailable?: boolean;
  readonly reason?: string;
  readonly message?: string;
}

/** Input values for the name availability check. */
export interface OperationInputs extends JsonObject {
  readonly Name: string;
}

/** The properties of an IoT hub shared access policy. */
export interface SharedAccessSignatureAuthorizationRule extends JsonObject {
  readonly keyName?: string;
  readonly primaryKey?: string;
  readonly secondaryKey?: string;
  readonly rights?: string;
}

/** The list of shared access policies with a next link. */
export interface SharedAccessSignatureAuthorizationRuleListResult extends JsonObject {
  readonly value?: readonly SharedAccessSignatureAuthorizationRule[];
  readonly nextLink?: string;
}

/** Identity registry statistics. */
export interface RegistryStatistics extends JsonObject {
  readonly totalDeviceCount?: number;
  readonly enabledDeviceCount?: number;
  readonly disabledDeviceCount?: number;
}

/** The X509 Certificate. */
export interface CertificateDescription extends JsonObject {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly etag?: string;
  readonly properties?: CertificateProperties;
}

/** The description of an X509 CA Certificate. */
export interface CertificateProperties extends JsonObject {
  readonly subject?: string;
  readonly expiry?: string;
  readonly thumbprint?: string;
  readonly isVerified?: boolean;
  readonly created?: string;
  readonly updated?: string;
}

/** The X509 Certificate including the challenge nonce. */
export interface CertificateWithNonceDescription extends JsonObject {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly etag?: string;
  readonly properties?: CertificateProperties & { readonly verificationCode?: string };
}

/** The JSON-serialized array of Certificate objects. */
export interface CertificateListDescription extends JsonObject {
  readonly value?: readonly CertificateDescription[];
}

/** The JSON-serialized X509 Certificate body. */
export interface CertificateBodyDescription extends JsonObject {
  readonly certificate?: string;
}

/** The JSON-serialized leaf certificate used for verification. */
export interface CertificateVerificationDescription extends JsonObject {
  readonly certificate?: string;
}

/** The JSON-serialized array of consumer group names with a next link. */
export interface EventHubConsumerGroupsListResult extends JsonObject {
  readonly value?: readonly string[];
  readonly nextLink?: string;
}

/** The properties of the EventHubConsumerGroupInfo object. */
export interface EventHubConsumerGroupInfo extends JsonObject {
  readonly id?: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
}

/** Use to provide parameters when requesting an export of all devices. */
export interface ExportDevicesRequest extends JsonObject {
  readonly ExportBlobContainerUri: string;
  readonly ExcludeKeys: boolean;
}

/** Use to provide parameters when requesting an import of all devices. */
export interface ImportDevicesRequest extends JsonObject {
  readonly InputBlobContainerUri: string;
  readonly OutputBlobContainerUri: string;
}

/** The properties of the Job Response object. */
export interface JobResponse extends JsonObject {
  readonly jobId?: string;
  readonly status?: string;
  readonly startTimeUtc?: string;
  readonly endTimeUtc?: string;
  readonly type?: string;
  readonly statusMessage?: string;
  readonly parentJobId?: string;
  readonly failureReason?: string;
}

/** The JSON-serialized array of JobResponse objects with a next link. */
export interface JobResponseListResult extends JsonObject {
  readonly value?: readonly JobResponse[];
  readonly nextLink?: string;
}

/** Quota metrics properties. */
export interface IotHubQuotaMetricInfo extends JsonObject {
  readonly Name?: string;
  readonly CurrentValue?: number;
  readonly MaxValue?: number;
}

/** The JSON-serialized array of IotHubQuotaMetricInfo objects with a next link. */
export interface IotHubQuotaMetricInfoListResult extends JsonObject {
  readonly value?: readonly IotHubQuotaMetricInfo[];
  readonly nextLink?: string;
}

/** IoT Hub capacity information. */
export interface IotHubCapacity extends JsonObject {
  readonly minimum?: number;
  readonly maximum?: number;
  readonly default?: number;
  readonly scaleType?: string;
}

/** SKU properties. */
export interface IotHubSkuDescription extends JsonObject {
  readonly resourceType?: string;
  readonly sku?: IotHubSkuInfo;
  readonly capacity?: IotHubCapacity;
}

/** The JSON-serialized array of IotHubSkuDescription objects with a next link. */
export interface IotHubSkuDescriptionListResult extends JsonObject {
  readonly value?: readonly IotHubSkuDescription[];
  readonly nextLink?: string;
}

/** Constructor options for {@link IotHubClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter (defaults to `2017-07-01`). */
  apiVersion?: string;
  /** Bearer token, or a provider invoked at most once per concurrent refresh. */
  accessToken?: TokenProvider;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Maximum accepted response body size in bytes (default 8388608). */
  maxResponseBytes?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Parameters shared by every call (the required `api-version` query). */
export interface ApiVersionParams {
  apiVersion?: string;
}

/** Parameters addressing a subscription. */
export interface SubscriptionParams extends ApiVersionParams {
  subscriptionId: string;
}

/** Parameters addressing a resource group inside a subscription. */
export interface ResourceGroupParams extends SubscriptionParams {
  resourceGroupName: string;
}

/** Parameters addressing one IoT hub. */
export interface HubParams extends ResourceGroupParams {
  resourceName: string;
}

/** Parameters addressing one certificate of an IoT hub. */
export interface CertificateParams extends HubParams {
  certificateName: string;
}

/** Parameters addressing one consumer group of an Event Hub-compatible endpoint. */
export interface ConsumerGroupParams extends HubParams {
  eventHubEndpointName: string;
  name: string;
}

/** Parameters addressing one shared access policy key of an IoT hub. */
export interface KeyParams extends HubParams {
  keyName: string;
}

/** Parameters addressing one job of an IoT hub. */
export interface JobParams extends HubParams {
  jobId: string;
}

/** Extra header options for certificate and hub mutations. */
export interface ETagOptions {
  /** ETag sent as `If-Match`. */
  ifMatch?: string;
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
const DEFAULT_API_VERSION = "2017-07-01";
const DEFAULT_MAX_RESPONSE_BYTES = 8_388_608;
const MAX_JSON_DEPTH = 64;
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const POLLUTION_KEYS = new Set<string>(["__proto__", "constructor", "prototype"]);
const HEADER_NAME = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;

const HUB_PATH = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}";
const CERT_PATH = `${HUB_PATH}/certificates/{certificateName}`;
const CONSUMER_GROUP_PATH = `${HUB_PATH}/eventHubEndpoints/{eventHubEndpointName}/ConsumerGroups/{name}`;

/** Reject CRLF, NUL and other control characters used for header injection. */
function sanitizeHeaderValue(value: string): string {
  if (/[\r\n\u0000]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/** Reject header names that could smuggle a second header. */
function sanitizeHeaderName(name: string): string {
  if (!HEADER_NAME.test(name)) {
    throw new Error("Invalid header name");
  }
  return name;
}

/**
 * Validate one OpenAPI path parameter and percent-encode it.
 * Blocks `..`, encoded dots/slashes, raw separators and control characters.
 */
function encodePathSegment(name: string, value: string): string {
  if (value.length === 0) {
    throw new Error(`Missing required path parameter: ${name}`);
  }
  if (/[\u0000-\u001f\u007f]/.test(value)) {
    throw new Error(`Invalid control character in path parameter: ${name}`);
  }
  const lowered = value.toLowerCase();
  if (/[/\\]/.test(value) || lowered.includes("..") || lowered.includes("%2e") || lowered.includes("%2f") || lowered.includes("%5c")) {
    throw new Error(`Path traversal blocked in path parameter: ${name}`);
  }
  return encodeURIComponent(value);
}

/**
 * Recursively rebuild JSON values while dropping `__proto__`, `constructor`
 * and `prototype` keys, so hostile payloads can never reach a prototype.
 * Also enforces a maximum nesting depth against stack-exhaustion payloads.
 */
function sanitizeJson(value: unknown, depth = 0): unknown {
  if (depth > MAX_JSON_DEPTH) {
    throw new Error("JSON nesting depth exceeded");
  }
  if (Array.isArray(value)) {
    return value.map((entry) => sanitizeJson(entry, depth + 1));
  }
  if (value !== null && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(value)) {
      if (POLLUTION_KEYS.has(key)) {
        continue;
      }
      out[key] = sanitizeJson(entry, depth + 1);
    }
    return out;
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
    return sanitizeJson(JSON.parse(text));
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

/**
 * Typed client for the Azure IoT Hub Resource Provider.
 *
 * @example
 * const client = new IotHubClient({ accessToken: token });
 * const hubs = await client.listBySubscription({ subscriptionId: "sub" });
 */
export class IotHubClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly accessToken: TokenProvider | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly maxResponseBytes: number;
  private readonly fetchFn: FetchLike;
  private tokenValue: string | undefined;
  private tokenPending: Promise<string> | null = null;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.maxResponseBytes = options.maxResponseBytes ?? DEFAULT_MAX_RESPONSE_BYTES;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    if (/^[A-Za-z][A-Za-z0-9+.-]*:/.test(path) || path.startsWith("//") || path.includes("\\")) {
      throw new Error("Absolute URL is not allowed in request path (SSRF blocked)");
    }
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const baseUrl = new URL(base);
    if (baseUrl.username.length > 0 || baseUrl.password.length > 0) {
      throw new Error("Credentials are not allowed in the base URL");
    }
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== baseUrl.origin || url.hostname !== baseUrl.hostname) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Expand `{name}` placeholders of an OpenAPI path template. */
  expandPath(template: string, params: Readonly<Record<string, string>>): string {
    return template.replace(/\{([A-Za-z0-9_]+)\}/g, (_match, key: string) => {
      const value = params[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return encodePathSegment(key, value);
    });
  }

  /** `GET /providers/Microsoft.Devices/operations` — list the IoT Hub REST API operations. */
  operationsList(params: ApiVersionParams = {}, options: RequestOptions = {}): Promise<OperationListResult> {
    return this.call<OperationListResult>("GET", "/providers/Microsoft.Devices/operations", {}, this.versionQuery(params), undefined, {}, options);
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Devices/IotHubs` — all hubs in a subscription. */
  listBySubscription(params: SubscriptionParams, options: RequestOptions = {}): Promise<IotHubDescriptionListResult> {
    return this.call<IotHubDescriptionListResult>(
      "GET",
      "/subscriptions/{subscriptionId}/providers/Microsoft.Devices/IotHubs",
      { subscriptionId: params.subscriptionId },
      this.versionQuery(params),
      undefined,
      {},
      options
    );
  }

  /** `POST /subscriptions/{subscriptionId}/providers/Microsoft.Devices/checkNameAvailability`. */
  checkNameAvailability(
    params: SubscriptionParams & { body: OperationInputs },
    options: RequestOptions = {}
  ): Promise<IotHubNameAvailabilityInfo> {
    return this.call<IotHubNameAvailabilityInfo>(
      "POST",
      "/subscriptions/{subscriptionId}/providers/Microsoft.Devices/checkNameAvailability",
      { subscriptionId: params.subscriptionId },
      this.versionQuery(params),
      params.body,
      {},
      options
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs` — hubs in a resource group. */
  listByResourceGroup(params: ResourceGroupParams, options: RequestOptions = {}): Promise<IotHubDescriptionListResult> {
    return this.call<IotHubDescriptionListResult>(
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs",
      { subscriptionId: params.subscriptionId, resourceGroupName: params.resourceGroupName },
      this.versionQuery(params),
      undefined,
      {},
      options
    );
  }

  /** `DELETE .../IotHubs/{resourceName}` — delete an IoT hub (long running operation). */
  delete(params: HubParams, options: RequestOptions = {}): Promise<IotHubDescription | undefined> {
    return this.call<IotHubDescription | undefined>("DELETE", HUB_PATH, this.hubPath(params), this.versionQuery(params), undefined, {}, options);
  }

  /** `GET .../IotHubs/{resourceName}` — non-security metadata of an IoT hub. */
  get(params: HubParams, options: RequestOptions = {}): Promise<IotHubDescription> {
    return this.call<IotHubDescription>("GET", HUB_PATH, this.hubPath(params), this.versionQuery(params), undefined, {}, options);
  }

  /** `PUT .../IotHubs/{resourceName}` — create or update an IoT hub (long running operation). */
  createOrUpdate(
    params: HubParams & { body: IotHubDescription } & ETagOptions,
    options: RequestOptions = {}
  ): Promise<IotHubDescription> {
    return this.call<IotHubDescription>(
      "PUT",
      HUB_PATH,
      this.hubPath(params),
      this.versionQuery(params),
      params.body,
      this.ifMatch(params),
      options
    );
  }

  /** `POST .../IotHubs/{resourceName}/IotHubKeys/{keyName}/listkeys` — one shared access policy. */
  getKeysForKeyName(params: KeyParams, options: RequestOptions = {}): Promise<SharedAccessSignatureAuthorizationRule> {
    return this.call<SharedAccessSignatureAuthorizationRule>(
      "POST",
      `${HUB_PATH}/IotHubKeys/{keyName}/listkeys`,
      { ...this.hubPath(params), keyName: params.keyName },
      this.versionQuery(params),
      undefined,
      {},
      options
    );
  }

  /** `GET .../IotHubs/{resourceName}/IotHubStats` — identity registry statistics. */
  getStats(params: HubParams, options: RequestOptions = {}): Promise<RegistryStatistics> {
    return this.call<RegistryStatistics>(
      "GET",
      `${HUB_PATH}/IotHubStats`,
      this.hubPath(params),
      this.versionQuery(params),
      undefined,
      {},
      options
    );
  }

  /** `GET .../IotHubs/{resourceName}/certificates` — list the certificates. */
  listCertificates(params: HubParams, options: RequestOptions = {}): Promise<CertificateListDescription> {
    return this.call<CertificateListDescription>(
      "GET",
      `${HUB_PATH}/certificates`,
      this.hubPath(params),
      this.versionQuery(params),
      undefined,
      {},
      options
    );
  }

  /** `DELETE .../certificates/{certificateName}` — delete an X509 certificate. */
  deleteCertificate(params: CertificateParams & ETagOptions, options: RequestOptions = {}): Promise<void> {
    return this.call<void>("DELETE", CERT_PATH, this.certificatePath(params), this.versionQuery(params), undefined, this.ifMatch(params), options);
  }

  /** `GET .../certificates/{certificateName}` — get a certificate. */
  getCertificate(params: CertificateParams, options: RequestOptions = {}): Promise<CertificateDescription> {
    return this.call<CertificateDescription>(
      "GET",
      CERT_PATH,
      this.certificatePath(params),
      this.versionQuery(params),
      undefined,
      {},
      options
    );
  }

  /** `PUT .../certificates/{certificateName}` — add or replace a certificate. */
  createOrUpdateCertificate(
    params: CertificateParams & { body: CertificateBodyDescription } & ETagOptions,
    options: RequestOptions = {}
  ): Promise<CertificateDescription> {
    return this.call<CertificateDescription>(
      "PUT",
      CERT_PATH,
      this.certificatePath(params),
      this.versionQuery(params),
      params.body,
      this.ifMatch(params),
      options
    );
  }

  /** `POST .../certificates/{certificateName}/generateVerificationCode` — proof-of-possession nonce. */
  generateVerificationCode(
    params: CertificateParams & ETagOptions,
    options: RequestOptions = {}
  ): Promise<CertificateWithNonceDescription> {
    return this.call<CertificateWithNonceDescription>(
      "POST",
      `${CERT_PATH}/generateVerificationCode`,
      this.certificatePath(params),
      this.versionQuery(params),
      undefined,
      this.ifMatch(params),
      options
    );
  }

  /** `POST .../certificates/{certificateName}/verify` — verify private key possession. */
  verifyCertificate(
    params: CertificateParams & ETagOptions & { body: CertificateVerificationDescription },
    options: RequestOptions = {}
  ): Promise<CertificateDescription> {
    return this.call<CertificateDescription>(
      "POST",
      `${CERT_PATH}/verify`,
      this.certificatePath(params),
      this.versionQuery(params),
      params.body,
      this.ifMatch(params),
      options
    );
  }

  /** `GET .../eventHubEndpoints/{eventHubEndpointName}/ConsumerGroups` — list consumer groups. */
  listEventHubConsumerGroups(
    params: HubParams & { eventHubEndpointName: string },
    options: RequestOptions = {}
  ): Promise<EventHubConsumerGroupsListResult> {
    return this.call<EventHubConsumerGroupsListResult>(
      "GET",
      `${HUB_PATH}/eventHubEndpoints/{eventHubEndpointName}/ConsumerGroups`,
      { ...this.hubPath(params), eventHubEndpointName: params.eventHubEndpointName },
      this.versionQuery(params),
      undefined,
      {},
      options
    );
  }

  /** `DELETE .../ConsumerGroups/{name}` — delete a consumer group. */
  deleteEventHubConsumerGroup(params: ConsumerGroupParams, options: RequestOptions = {}): Promise<void> {
    return this.call<void>(
      "DELETE",
      CONSUMER_GROUP_PATH,
      this.consumerGroupPath(params),
      this.versionQuery(params),
      undefined,
      {},
      options
    );
  }

  /** `GET .../ConsumerGroups/{name}` — get a consumer group. */
  getEventHubConsumerGroup(params: ConsumerGroupParams, options: RequestOptions = {}): Promise<EventHubConsumerGroupInfo> {
    return this.call<EventHubConsumerGroupInfo>(
      "GET",
      CONSUMER_GROUP_PATH,
      this.consumerGroupPath(params),
      this.versionQuery(params),
      undefined,
      {},
      options
    );
  }

  /** `PUT .../ConsumerGroups/{name}` — add a consumer group. */
  createEventHubConsumerGroup(params: ConsumerGroupParams, options: RequestOptions = {}): Promise<EventHubConsumerGroupInfo> {
    return this.call<EventHubConsumerGroupInfo>(
      "PUT",
      CONSUMER_GROUP_PATH,
      this.consumerGroupPath(params),
      this.versionQuery(params),
      undefined,
      {},
      options
    );
  }

  /** `POST .../IotHubs/{resourceName}/exportDevices` — export device identities to a blob container. */
  exportDevices(params: HubParams & { body: ExportDevicesRequest }, options: RequestOptions = {}): Promise<JobResponse> {
    return this.call<JobResponse>(
      "POST",
      `${HUB_PATH}/exportDevices`,
      this.hubPath(params),
      this.versionQuery(params),
      params.body,
      {},
      options
    );
  }

  /** `POST .../IotHubs/{resourceName}/importDevices` — import, update or delete device identities from a blob. */
  importDevices(params: HubParams & { body: ImportDevicesRequest }, options: RequestOptions = {}): Promise<JobResponse> {
    return this.call<JobResponse>(
      "POST",
      `${HUB_PATH}/importDevices`,
      this.hubPath(params),
      this.versionQuery(params),
      params.body,
      {},
      options
    );
  }

  /** `GET .../IotHubs/{resourceName}/jobs` — list all jobs in an IoT hub. */
  listJobs(params: HubParams, options: RequestOptions = {}): Promise<JobResponseListResult> {
    return this.call<JobResponseListResult>(
      "GET",
      `${HUB_PATH}/jobs`,
      this.hubPath(params),
      this.versionQuery(params),
      undefined,
      {},
      options
    );
  }

  /** `GET .../IotHubs/{resourceName}/jobs/{jobId}` — details of one job. */
  getJob(params: JobParams, options: RequestOptions = {}): Promise<JobResponse> {
    return this.call<JobResponse>(
      "GET",
      `${HUB_PATH}/jobs/{jobId}`,
      { ...this.hubPath(params), jobId: params.jobId },
      this.versionQuery(params),
      undefined,
      {},
      options
    );
  }

  /** `POST .../IotHubs/{resourceName}/listkeys` — security metadata of an IoT hub. */
  listKeys(params: HubParams, options: RequestOptions = {}): Promise<SharedAccessSignatureAuthorizationRuleListResult> {
    return this.call<SharedAccessSignatureAuthorizationRuleListResult>(
      "POST",
      `${HUB_PATH}/listkeys`,
      this.hubPath(params),
      this.versionQuery(params),
      undefined,
      {},
      options
    );
  }

  /** `GET .../IotHubs/{resourceName}/quotaMetrics` — quota metrics of an IoT hub. */
  getQuotaMetrics(params: HubParams, options: RequestOptions = {}): Promise<IotHubQuotaMetricInfoListResult> {
    return this.call<IotHubQuotaMetricInfoListResult>(
      "GET",
      `${HUB_PATH}/quotaMetrics`,
      this.hubPath(params),
      this.versionQuery(params),
      undefined,
      {},
      options
    );
  }

  /** `GET .../IotHubs/{resourceName}/skus` — valid SKUs of an IoT hub. */
  getValidSkus(params: HubParams, options: RequestOptions = {}): Promise<IotHubSkuDescriptionListResult> {
    return this.call<IotHubSkuDescriptionListResult>(
      "GET",
      `${HUB_PATH}/skus`,
      this.hubPath(params),
      this.versionQuery(params),
      undefined,
      {},
      options
    );
  }

  private versionQuery(params: ApiVersionParams): Record<string, QueryValue> {
    return { "api-version": params.apiVersion ?? this.apiVersion };
  }

  private hubPath(params: HubParams): Record<string, string> {
    return {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      resourceName: params.resourceName,
    };
  }

  private certificatePath(params: CertificateParams): Record<string, string> {
    return { ...this.hubPath(params), certificateName: params.certificateName };
  }

  private consumerGroupPath(params: ConsumerGroupParams): Record<string, string> {
    return { ...this.hubPath(params), eventHubEndpointName: params.eventHubEndpointName, name: params.name };
  }

  private ifMatch(params: ETagOptions): Record<string, string> {
    return params.ifMatch === undefined ? {} : { "If-Match": params.ifMatch };
  }

  /**
   * Resolve the bearer token. Async providers are single-flight: concurrent
   * requests share one refresh instead of racing for a new token.
   */
  private async resolveToken(): Promise<string | undefined> {
    const source = this.accessToken;
    if (source === undefined) {
      return undefined;
    }
    if (typeof source === "string") {
      return source;
    }
    if (this.tokenValue !== undefined) {
      return this.tokenValue;
    }
    if (this.tokenPending === null) {
      this.tokenPending = Promise.resolve()
        .then(() => source())
        .then((token) => {
          this.tokenValue = token;
          return token;
        })
        .finally(() => {
          this.tokenPending = null;
        });
    }
    return this.tokenPending;
  }

  /** Drop the cached token so the next request refreshes it once. */
  private invalidateToken(): void {
    this.tokenValue = undefined;
    this.tokenPending = null;
  }

  /** Remove any known bearer token from an error message. */
  private redact(message: string): string {
    const secret = this.tokenValue;
    if (secret === undefined || secret.length < 4) {
      return message;
    }
    return message.split(secret).join("[REDACTED]");
  }

  private async call<T>(
    method: string,
    template: string,
    pathParams: Readonly<Record<string, string>>,
    query: Record<string, QueryValue>,
    body: unknown,
    extraHeaders: Readonly<Record<string, string>>,
    options: RequestOptions
  ): Promise<T> {
    const path = this.expandPath(template, pathParams);
    const url = this.buildUrl(path, query);
    const payload = body === undefined ? undefined : JSON.stringify(sanitizeJson(body));
    let lastError: unknown = null;
    let authRetried = false;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(sanitizeHeaderName(key), sanitizeHeaderValue(value));
        }
        for (const [key, value] of Object.entries(extraHeaders)) {
          headers.set(sanitizeHeaderName(key), sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        const token = await this.resolveToken();
        if (token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(token)}`);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = payload;
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        if (text.length > this.maxResponseBytes) {
          throw new ApiError(this.redact("Response exceeded the maximum allowed size"), response.status, undefined);
        }
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (response.status === 401 && typeof this.accessToken === "function" && !authRetried && attempt < this.maxRetries) {
          authRetried = true;
          this.invalidateToken();
          continue;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(this.redact(`HTTP ${response.status} for ${method} ${path}`), response.status, parsed);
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

/** Convenience factory mirroring `new IotHubClient(options)`. */
export function createClient(options: ClientOptions = {}): IotHubClient {
  return new IotHubClient(options);
}
