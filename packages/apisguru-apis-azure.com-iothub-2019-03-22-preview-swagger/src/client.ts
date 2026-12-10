/**
 * Zero-dependency TypeScript SDK for the Azure IoT Hub management API
 * (`apisguru-apis-azure.com-iothub-2019-03-22-preview-swagger`).
 *
 * Built exclusively on Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Structural JSON value used by free-form payloads. */
export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

/** Free-form JSON object. */
export interface JsonObject {
  readonly [key: string]: JsonValue;
}

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path parameters substituted into an OpenAPI path template. */
export type PathParams = Readonly<Record<string, string>>;

/** 100% of the operations defined in the IoT Hub OpenAPI document. */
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
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Devices/usages",
    operationId: "ResourceProviderCommon_GetSubscriptionQuota",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs",
    operationId: "IotHubResource_ListByResourceGroup",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{iotHubName}/failover",
    operationId: "IotHub_ManualFailover",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{iotHubName}/routing/routes/$testall",
    operationId: "IotHubResource_TestAllRoutes",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{iotHubName}/routing/routes/$testnew",
    operationId: "IotHubResource_TestRoute",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{iotHubName}/routingEndpointsHealth",
    operationId: "IotHubResource_GetEndpointHealth",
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

/** A pageable list envelope as returned by the IoT Hub resource provider. */
export interface ListResult<T> {
  readonly value?: readonly T[];
  readonly nextLink?: string;
}

/** The object that represents the operation. */
export interface OperationDisplay {
  readonly provider?: string;
  readonly resource?: string;
  readonly operation?: string;
  readonly description?: string;
}

/** IoT Hub REST API operation. */
export interface Operation {
  readonly name?: string;
  readonly display?: OperationDisplay;
}

/** Result of the request to list IoT Hub operations. */
export interface OperationListResult {
  readonly value?: readonly Operation[];
  readonly nextLink?: string;
}

/** The common properties of an Azure resource. */
export interface Resource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly location: string;
  readonly tags?: Readonly<Record<string, string>>;
}

/** Information about the SKU of the IoT hub. */
export interface IotHubSkuInfo {
  readonly name: "F1" | "S1" | "S2" | "S3" | "B1" | "B2" | "B3" | (string & {});
  readonly tier?: "Free" | "Standard" | "Basic" | (string & {});
  readonly capacity?: number;
}

/** Public representation of one of the locations where a resource is provisioned. */
export interface IotHubLocationDescription {
  readonly location?: string;
  readonly role?: "primary" | "secondary" | (string & {});
}

/** The shared access policy of an IoT hub. */
export interface SharedAccessSignatureAuthorizationRule {
  readonly keyName: string;
  readonly primaryKey?: string;
  readonly secondaryKey?: string;
  readonly rights: string;
}

/** The properties of an IoT hub. */
export interface IotHubProperties {
  readonly authorizationPolicies?: readonly SharedAccessSignatureAuthorizationRule[];
  readonly eventHubEndpoints?: Readonly<Record<string, JsonObject>>;
  readonly messagingEndpoints?: Readonly<Record<string, JsonObject>>;
  readonly storageEndpoints?: Readonly<Record<string, JsonObject>>;
  readonly cloudToDevice?: JsonObject;
  readonly routing?: JsonObject;
  readonly ipFilterRules?: readonly JsonObject[];
  readonly deviceStreams?: { readonly streamingEndpoints?: readonly string[] };
  readonly locations?: readonly IotHubLocationDescription[];
  readonly hostName?: string;
  readonly provisioningState?: string;
  readonly state?: string;
  readonly comments?: string;
  readonly features?: "None" | "DeviceManagement" | (string & {});
  readonly enableFileUploadNotifications?: boolean;
}

/** The description of the IoT hub. */
export interface IotHubDescription extends Resource {
  readonly etag?: string;
  readonly properties?: IotHubProperties;
  readonly sku: IotHubSkuInfo;
}

/** The JSON-serialized array of IotHubDescription objects with a next link. */
export type IotHubDescriptionListResult = ListResult<IotHubDescription>;

/** The properties indicating whether a given IoT hub name is available. */
export interface IotHubNameAvailabilityInfo {
  readonly nameAvailable?: boolean;
  readonly reason?: "Invalid" | "AlreadyExists" | (string & {});
  readonly message?: string;
}

/** Input values for the name availability check. */
export interface OperationInputs {
  readonly name: string;
}

/** Name of an IoT Hub type. */
export interface Name {
  readonly value?: string;
  readonly localizedValue?: string;
}

/** User subscription quota response entry. */
export interface UserSubscriptionQuota {
  readonly id?: string;
  readonly type?: string;
  readonly unit?: string;
  readonly currentValue?: number;
  readonly limit?: number;
  readonly name?: Name;
}

/** JSON-serialized array of user subscription quota responses. */
export interface UserSubscriptionQuotaListResult {
  readonly value?: readonly UserSubscriptionQuota[];
  readonly nextLink?: string;
}

/** Input for a manual failover request. */
export interface FailoverInput {
  readonly failoverRegion: string;
}

/** Routing message accepted by the route test operations. */
export interface RoutingMessage {
  readonly body?: string;
  readonly appProperties?: Readonly<Record<string, string>>;
  readonly systemProperties?: Readonly<Record<string, string>>;
}

/** Twin reference input parameter. */
export interface RoutingTwin {
  readonly tags?: JsonObject;
  readonly properties?: {
    readonly desired?: JsonObject;
    readonly reported?: JsonObject;
  };
}

/** The properties of a routing rule. */
export interface RouteProperties {
  readonly name: string;
  readonly endpointNames: readonly string[];
  readonly source: string;
  readonly isEnabled: boolean;
  readonly condition?: string;
}

/** A route that matched the tested message. */
export interface MatchedRoute {
  readonly properties?: RouteProperties;
}

/** Result of testing all routes. */
export interface TestAllRoutesResult {
  readonly routes?: readonly MatchedRoute[];
}

/** Input for testing all routes. */
export interface TestAllRoutesInput {
  readonly routingSource?: string;
  readonly message?: RoutingMessage;
  readonly twin?: RoutingTwin;
}

/** Input for testing one route. */
export interface TestRouteInput {
  readonly message?: RoutingMessage;
  readonly route: RouteProperties;
  readonly twin?: RoutingTwin;
}

/** Position where a route error happened. */
export interface RouteErrorPosition {
  readonly line?: number;
  readonly column?: number;
}

/** Range of route errors. */
export interface RouteErrorRange {
  readonly start?: RouteErrorPosition;
  readonly end?: RouteErrorPosition;
}

/** Compilation error raised while evaluating a route. */
export interface RouteCompilationError {
  readonly message?: string;
  readonly severity?: "error" | "warning" | (string & {});
  readonly location?: RouteErrorRange;
}

/** Detailed result of testing a route. */
export interface TestRouteResultDetails {
  readonly compilationErrors?: readonly RouteCompilationError[];
}

/** Result of testing one route. */
export interface TestRouteResult {
  readonly result?: "undefined" | "false" | "true" | (string & {});
  readonly details?: TestRouteResultDetails;
}

/** Health data for a routing endpoint. */
export interface EndpointHealthData {
  readonly endpointId?: string;
  readonly healthStatus?: "unknown" | "healthy" | "unhealthy" | "dead" | (string & {});
}

/** The JSON-serialized array of EndpointHealthData objects with a next link. */
export type EndpointHealthDataListResult = ListResult<EndpointHealthData>;

/** A container holding only the tags for a resource. */
export interface TagsResource {
  readonly tags?: Readonly<Record<string, string>>;
}

/** Identity registry statistics. */
export interface RegistryStatistics {
  readonly totalDeviceCount?: number;
  readonly enabledDeviceCount?: number;
  readonly disabledDeviceCount?: number;
}

/** The X509 certificate. */
export interface CertificateDescription {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly etag?: string;
  readonly properties?: JsonObject;
}

/** The JSON-serialized array of certificate objects. */
export interface CertificateListDescription {
  readonly value?: readonly CertificateDescription[];
}

/** The JSON-serialized X509 certificate payload. */
export interface CertificateBodyDescription {
  readonly certificate?: string;
}

/** The JSON-serialized leaf certificate used for verification. */
export interface CertificateVerificationDescription {
  readonly certificate?: string;
}

/** The X509 certificate including the proof-of-possession nonce. */
export interface CertificateWithNonceDescription {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly etag?: string;
  readonly properties?: JsonObject;
}

/** The properties of an Event Hub consumer group. */
export interface EventHubConsumerGroupInfo {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly etag?: string;
  readonly properties?: Readonly<Record<string, string>>;
}

/** The JSON-serialized array of consumer group objects with a next link. */
export type EventHubConsumerGroupsListResult = ListResult<EventHubConsumerGroupInfo>;

/** Parameters for exporting device identities. */
export interface ExportDevicesRequest {
  readonly exportBlobContainerUri: string;
  readonly excludeKeys: boolean;
}

/** Parameters for importing device identities. */
export interface ImportDevicesRequest {
  readonly inputBlobContainerUri: string;
  readonly outputBlobContainerUri: string;
}

/** The properties of a job response. */
export interface JobResponse {
  readonly jobId?: string;
  readonly startTimeUtc?: string;
  readonly endTimeUtc?: string;
  readonly type?: string;
  readonly status?: string;
  readonly failureReason?: string;
  readonly statusMessage?: string;
  readonly parentJobId?: string;
}

/** The JSON-serialized array of job responses with a next link. */
export type JobResponseListResult = ListResult<JobResponse>;

/** The list of shared access policies with a next link. */
export type SharedAccessSignatureAuthorizationRuleListResult =
  ListResult<SharedAccessSignatureAuthorizationRule>;

/** Quota metric properties. */
export interface IotHubQuotaMetricInfo {
  readonly name?: string;
  readonly currentValue?: number;
  readonly maxValue?: number;
}

/** The JSON-serialized array of quota metric objects with a next link. */
export type IotHubQuotaMetricInfoListResult = ListResult<IotHubQuotaMetricInfo>;

/** IoT Hub capacity information. */
export interface IotHubCapacity {
  readonly minimum?: number;
  readonly maximum?: number;
  readonly default?: number;
  readonly scaleType?: "Automatic" | "Manual" | "None" | (string & {});
}

/** SKU properties. */
export interface IotHubSkuDescription {
  readonly resourceType?: string;
  readonly sku: IotHubSkuInfo;
  readonly capacity: IotHubCapacity;
}

/** The JSON-serialized array of SKU descriptions with a next link. */
export type IotHubSkuDescriptionListResult = ListResult<IotHubSkuDescription>;

/** Constructor options for {@link IotHubClient}. */
export interface ClientOptions {
  /** API root, defaults to `https://management.azure.com`. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2019-03-22-preview`. */
  apiVersion?: string;
  /** OAuth2 bearer token sent as `Authorization: Bearer <token>`. */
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
  readonly signal?: AbortSignal;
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

/** Error thrown when every attempt exceeded the configured per-attempt timeout. */
export class TimeoutError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "TimeoutError";
  }
}

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2019-03-22-preview";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

interface RawResult {
  readonly status: number;
  readonly headers: Headers;
  readonly data: unknown;
}

interface SendOptions {
  readonly query?: Record<string, QueryValue>;
  readonly body?: unknown;
  readonly headers?: Record<string, string | undefined>;
  readonly signal?: AbortSignal;
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function abortReason(signal: AbortSignal): unknown {
  return signal.reason ?? new Error("The operation was aborted");
}

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(abortReason(signal));
      return;
    }
    let timer: ReturnType<typeof setTimeout> | undefined;
    const onAbort = (): void => {
      if (timer !== undefined) {
        clearTimeout(timer);
      }
      reject(abortReason(signal as AbortSignal));
    };
    timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

function encodeSegment(key: string, value: string): string {
  if (value === "." || value === "..") {
    throw new Error("Path traversal segment rejected");
  }
  const encoded = encodeURIComponent(value);
  if (encoded.length === 0) {
    throw new Error(`Missing path parameter: ${key}`);
  }
  return encoded;
}

function fillPath(template: string, params: PathParams): string {
  return template.replace(/\{([^}]+)\}/g, (_match, rawKey: string) => {
    const key = rawKey.trim();
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeSegment(key, value);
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
 * Typed client for the Azure IoT Hub management API.
 *
 * @example
 * const client = new IotHubClient({ token: process.env.AZURE_TOKEN });
 * const hubs = await client.listBySubscription("00000000-0000-0000-0000-000000000000");
 */
export class IotHubClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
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

  /** `GET /providers/Microsoft.Devices/operations` - list every IoT Hub REST operation. */
  async listOperations(options: RequestOptions = {}): Promise<OperationListResult> {
    return this.call<OperationListResult>(
      "GET",
      "/providers/Microsoft.Devices/operations",
      {},
      { signal: options.signal }
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Devices/IotHubs`. */
  async listBySubscription(
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<IotHubDescriptionListResult> {
    return this.call<IotHubDescriptionListResult>(
      "GET",
      "/subscriptions/{subscriptionId}/providers/Microsoft.Devices/IotHubs",
      { subscriptionId },
      { signal: options.signal }
    );
  }

  /** `POST /subscriptions/{subscriptionId}/providers/Microsoft.Devices/checkNameAvailability`. */
  async checkNameAvailability(
    subscriptionId: string,
    body: OperationInputs,
    options: RequestOptions = {}
  ): Promise<IotHubNameAvailabilityInfo> {
    return this.call<IotHubNameAvailabilityInfo>(
      "POST",
      "/subscriptions/{subscriptionId}/providers/Microsoft.Devices/checkNameAvailability",
      { subscriptionId },
      { body, signal: options.signal }
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Devices/usages`. */
  async getSubscriptionQuota(
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<UserSubscriptionQuotaListResult> {
    return this.call<UserSubscriptionQuotaListResult>(
      "GET",
      "/subscriptions/{subscriptionId}/providers/Microsoft.Devices/usages",
      { subscriptionId },
      { signal: options.signal }
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs`. */
  async listByResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<IotHubDescriptionListResult> {
    return this.call<IotHubDescriptionListResult>(
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs",
      { subscriptionId, resourceGroupName },
      { signal: options.signal }
    );
  }

  /** `POST .../IotHubs/{iotHubName}/failover` - manual fail over of a hub. */
  async manualFailover(
    subscriptionId: string,
    resourceGroupName: string,
    iotHubName: string,
    body: FailoverInput,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.callRaw(
      "POST",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{iotHubName}/failover",
      { subscriptionId, resourceGroupName, iotHubName },
      { body, signal: options.signal }
    );
  }

  /** `POST .../IotHubs/{iotHubName}/routing/routes/$testall`. */
  async testAllRoutes(
    subscriptionId: string,
    resourceGroupName: string,
    iotHubName: string,
    body: TestAllRoutesInput,
    options: RequestOptions = {}
  ): Promise<TestAllRoutesResult> {
    return this.call<TestAllRoutesResult>(
      "POST",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{iotHubName}/routing/routes/$testall",
      { subscriptionId, resourceGroupName, iotHubName },
      { body, signal: options.signal }
    );
  }

  /** `POST .../IotHubs/{iotHubName}/routing/routes/$testnew`. */
  async testRoute(
    subscriptionId: string,
    resourceGroupName: string,
    iotHubName: string,
    body: TestRouteInput,
    options: RequestOptions = {}
  ): Promise<TestRouteResult> {
    return this.call<TestRouteResult>(
      "POST",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{iotHubName}/routing/routes/$testnew",
      { subscriptionId, resourceGroupName, iotHubName },
      { body, signal: options.signal }
    );
  }

  /** `GET .../IotHubs/{iotHubName}/routingEndpointsHealth`. */
  async getEndpointHealth(
    subscriptionId: string,
    resourceGroupName: string,
    iotHubName: string,
    options: RequestOptions = {}
  ): Promise<EndpointHealthDataListResult> {
    return this.call<EndpointHealthDataListResult>(
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{iotHubName}/routingEndpointsHealth",
      { subscriptionId, resourceGroupName, iotHubName },
      { signal: options.signal }
    );
  }

  /** `DELETE .../IotHubs/{resourceName}` - delete an IoT hub. */
  async deleteIotHub(
    subscriptionId: string,
    resourceGroupName: string,
    resourceName: string,
    options: RequestOptions = {}
  ): Promise<IotHubDescription> {
    return this.call<IotHubDescription>(
      "DELETE",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}",
      { subscriptionId, resourceGroupName, resourceName },
      { signal: options.signal }
    );
  }

  /** `GET .../IotHubs/{resourceName}` - non-security metadata of an IoT hub. */
  async getIotHub(
    subscriptionId: string,
    resourceGroupName: string,
    resourceName: string,
    options: RequestOptions = {}
  ): Promise<IotHubDescription> {
    return this.call<IotHubDescription>(
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}",
      { subscriptionId, resourceGroupName, resourceName },
      { signal: options.signal }
    );
  }

  /** `PATCH .../IotHubs/{resourceName}` - update the tags of an IoT hub. */
  async updateIotHub(
    subscriptionId: string,
    resourceGroupName: string,
    resourceName: string,
    body: TagsResource,
    options: RequestOptions = {}
  ): Promise<IotHubDescription> {
    return this.call<IotHubDescription>(
      "PATCH",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}",
      { subscriptionId, resourceGroupName, resourceName },
      { body, signal: options.signal }
    );
  }

  /** `PUT .../IotHubs/{resourceName}` - create or update an IoT hub. */
  async createOrUpdateIotHub(
    subscriptionId: string,
    resourceGroupName: string,
    resourceName: string,
    body: IotHubDescription,
    ifMatch?: string,
    options: RequestOptions = {}
  ): Promise<IotHubDescription> {
    return this.call<IotHubDescription>(
      "PUT",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}",
      { subscriptionId, resourceGroupName, resourceName },
      { body, headers: { "If-Match": ifMatch }, signal: options.signal }
    );
  }

  /** `POST .../IotHubs/{resourceName}/IotHubKeys/{keyName}/listkeys`. */
  async getKeysForKeyName(
    subscriptionId: string,
    resourceGroupName: string,
    resourceName: string,
    keyName: string,
    options: RequestOptions = {}
  ): Promise<SharedAccessSignatureAuthorizationRule> {
    return this.call<SharedAccessSignatureAuthorizationRule>(
      "POST",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/IotHubKeys/{keyName}/listkeys",
      { subscriptionId, resourceGroupName, resourceName, keyName },
      { signal: options.signal }
    );
  }

  /** `GET .../IotHubs/{resourceName}/IotHubStats`. */
  async getStats(
    subscriptionId: string,
    resourceGroupName: string,
    resourceName: string,
    options: RequestOptions = {}
  ): Promise<RegistryStatistics> {
    return this.call<RegistryStatistics>(
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/IotHubStats",
      { subscriptionId, resourceGroupName, resourceName },
      { signal: options.signal }
    );
  }

  /** `GET .../IotHubs/{resourceName}/certificates`. */
  async listCertificates(
    subscriptionId: string,
    resourceGroupName: string,
    resourceName: string,
    options: RequestOptions = {}
  ): Promise<CertificateListDescription> {
    return this.call<CertificateListDescription>(
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/certificates",
      { subscriptionId, resourceGroupName, resourceName },
      { signal: options.signal }
    );
  }

  /** `DELETE .../IotHubs/{resourceName}/certificates/{certificateName}`. */
  async deleteCertificate(
    subscriptionId: string,
    resourceGroupName: string,
    resourceName: string,
    certificateName: string,
    ifMatch: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.callRaw(
      "DELETE",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/certificates/{certificateName}",
      { subscriptionId, resourceGroupName, resourceName, certificateName },
      { headers: { "If-Match": ifMatch }, signal: options.signal }
    );
  }

  /** `GET .../IotHubs/{resourceName}/certificates/{certificateName}`. */
  async getCertificate(
    subscriptionId: string,
    resourceGroupName: string,
    resourceName: string,
    certificateName: string,
    options: RequestOptions = {}
  ): Promise<CertificateDescription> {
    return this.call<CertificateDescription>(
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/certificates/{certificateName}",
      { subscriptionId, resourceGroupName, resourceName, certificateName },
      { signal: options.signal }
    );
  }

  /** `PUT .../IotHubs/{resourceName}/certificates/{certificateName}`. */
  async createOrUpdateCertificate(
    subscriptionId: string,
    resourceGroupName: string,
    resourceName: string,
    certificateName: string,
    body: CertificateBodyDescription,
    ifMatch?: string,
    options: RequestOptions = {}
  ): Promise<CertificateDescription> {
    return this.call<CertificateDescription>(
      "PUT",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/certificates/{certificateName}",
      { subscriptionId, resourceGroupName, resourceName, certificateName },
      { body, headers: { "If-Match": ifMatch }, signal: options.signal }
    );
  }

  /** `POST .../certificates/{certificateName}/generateVerificationCode`. */
  async generateVerificationCode(
    subscriptionId: string,
    resourceGroupName: string,
    resourceName: string,
    certificateName: string,
    ifMatch: string,
    options: RequestOptions = {}
  ): Promise<CertificateWithNonceDescription> {
    return this.call<CertificateWithNonceDescription>(
      "POST",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/certificates/{certificateName}/generateVerificationCode",
      { subscriptionId, resourceGroupName, resourceName, certificateName },
      { headers: { "If-Match": ifMatch }, signal: options.signal }
    );
  }

  /** `POST .../certificates/{certificateName}/verify`. */
  async verifyCertificate(
    subscriptionId: string,
    resourceGroupName: string,
    resourceName: string,
    certificateName: string,
    body: CertificateVerificationDescription,
    ifMatch: string,
    options: RequestOptions = {}
  ): Promise<CertificateDescription> {
    return this.call<CertificateDescription>(
      "POST",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/certificates/{certificateName}/verify",
      { subscriptionId, resourceGroupName, resourceName, certificateName },
      { body, headers: { "If-Match": ifMatch }, signal: options.signal }
    );
  }

  /** `GET .../eventHubEndpoints/{eventHubEndpointName}/ConsumerGroups`. */
  async listEventHubConsumerGroups(
    subscriptionId: string,
    resourceGroupName: string,
    resourceName: string,
    eventHubEndpointName: string,
    options: RequestOptions = {}
  ): Promise<EventHubConsumerGroupsListResult> {
    return this.call<EventHubConsumerGroupsListResult>(
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/eventHubEndpoints/{eventHubEndpointName}/ConsumerGroups",
      { subscriptionId, resourceGroupName, resourceName, eventHubEndpointName },
      { signal: options.signal }
    );
  }

  /** `DELETE .../ConsumerGroups/{name}`. */
  async deleteEventHubConsumerGroup(
    subscriptionId: string,
    resourceGroupName: string,
    resourceName: string,
    eventHubEndpointName: string,
    name: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.callRaw(
      "DELETE",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/eventHubEndpoints/{eventHubEndpointName}/ConsumerGroups/{name}",
      { subscriptionId, resourceGroupName, resourceName, eventHubEndpointName, name },
      { signal: options.signal }
    );
  }

  /** `GET .../ConsumerGroups/{name}`. */
  async getEventHubConsumerGroup(
    subscriptionId: string,
    resourceGroupName: string,
    resourceName: string,
    eventHubEndpointName: string,
    name: string,
    options: RequestOptions = {}
  ): Promise<EventHubConsumerGroupInfo> {
    return this.call<EventHubConsumerGroupInfo>(
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/eventHubEndpoints/{eventHubEndpointName}/ConsumerGroups/{name}",
      { subscriptionId, resourceGroupName, resourceName, eventHubEndpointName, name },
      { signal: options.signal }
    );
  }

  /** `PUT .../ConsumerGroups/{name}`. */
  async createEventHubConsumerGroup(
    subscriptionId: string,
    resourceGroupName: string,
    resourceName: string,
    eventHubEndpointName: string,
    name: string,
    options: RequestOptions = {}
  ): Promise<EventHubConsumerGroupInfo> {
    return this.call<EventHubConsumerGroupInfo>(
      "PUT",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/eventHubEndpoints/{eventHubEndpointName}/ConsumerGroups/{name}",
      { subscriptionId, resourceGroupName, resourceName, eventHubEndpointName, name },
      { signal: options.signal }
    );
  }

  /** `POST .../IotHubs/{resourceName}/exportDevices`. */
  async exportDevices(
    subscriptionId: string,
    resourceGroupName: string,
    resourceName: string,
    body: ExportDevicesRequest,
    options: RequestOptions = {}
  ): Promise<JobResponse> {
    return this.call<JobResponse>(
      "POST",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/exportDevices",
      { subscriptionId, resourceGroupName, resourceName },
      { body, signal: options.signal }
    );
  }

  /** `POST .../IotHubs/{resourceName}/importDevices`. */
  async importDevices(
    subscriptionId: string,
    resourceGroupName: string,
    resourceName: string,
    body: ImportDevicesRequest,
    options: RequestOptions = {}
  ): Promise<JobResponse> {
    return this.call<JobResponse>(
      "POST",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/importDevices",
      { subscriptionId, resourceGroupName, resourceName },
      { body, signal: options.signal }
    );
  }

  /** `GET .../IotHubs/{resourceName}/jobs`. */
  async listJobs(
    subscriptionId: string,
    resourceGroupName: string,
    resourceName: string,
    options: RequestOptions = {}
  ): Promise<JobResponseListResult> {
    return this.call<JobResponseListResult>(
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/jobs",
      { subscriptionId, resourceGroupName, resourceName },
      { signal: options.signal }
    );
  }

  /** `GET .../IotHubs/{resourceName}/jobs/{jobId}`. */
  async getJob(
    subscriptionId: string,
    resourceGroupName: string,
    resourceName: string,
    jobId: string,
    options: RequestOptions = {}
  ): Promise<JobResponse> {
    return this.call<JobResponse>(
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/jobs/{jobId}",
      { subscriptionId, resourceGroupName, resourceName, jobId },
      { signal: options.signal }
    );
  }

  /** `POST .../IotHubs/{resourceName}/listkeys`. */
  async listKeys(
    subscriptionId: string,
    resourceGroupName: string,
    resourceName: string,
    options: RequestOptions = {}
  ): Promise<SharedAccessSignatureAuthorizationRuleListResult> {
    return this.call<SharedAccessSignatureAuthorizationRuleListResult>(
      "POST",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/listkeys",
      { subscriptionId, resourceGroupName, resourceName },
      { signal: options.signal }
    );
  }

  /** `GET .../IotHubs/{resourceName}/quotaMetrics`. */
  async getQuotaMetrics(
    subscriptionId: string,
    resourceGroupName: string,
    resourceName: string,
    options: RequestOptions = {}
  ): Promise<IotHubQuotaMetricInfoListResult> {
    return this.call<IotHubQuotaMetricInfoListResult>(
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/quotaMetrics",
      { subscriptionId, resourceGroupName, resourceName },
      { signal: options.signal }
    );
  }

  /** `GET .../IotHubs/{resourceName}/skus`. */
  async getValidSkus(
    subscriptionId: string,
    resourceGroupName: string,
    resourceName: string,
    options: RequestOptions = {}
  ): Promise<IotHubSkuDescriptionListResult> {
    return this.call<IotHubSkuDescriptionListResult>(
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}/skus",
      { subscriptionId, resourceGroupName, resourceName },
      { signal: options.signal }
    );
  }

  private async call<T>(
    method: string,
    template: string,
    params: PathParams,
    options: SendOptions
  ): Promise<T> {
    const result = await this.callRaw(method, template, params, options);
    return result.data as T;
  }

  private async callRaw(
    method: string,
    template: string,
    params: PathParams,
    options: SendOptions
  ): Promise<RawResult> {
    const path = fillPath(template, params);
    const url = this.buildUrl(path, { ...options.query, "api-version": this.apiVersion });
    const bodyText = options.body === undefined ? undefined : JSON.stringify(options.body);
    let lastError: unknown = null;
    let timedOut = false;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      if (options.signal?.aborted) {
        throw abortReason(options.signal);
      }
      const controller = new AbortController();
      let timedOutThisAttempt = false;
      const timer = setTimeout(() => {
        timedOutThisAttempt = true;
        controller.abort(new TimeoutError(`Request timed out after ${this.timeoutMs}ms`));
      }, this.timeoutMs);
      const forwardAbort = (): void => controller.abort(abortReason(options.signal as AbortSignal));
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (bodyText !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
        }
        for (const [key, value] of Object.entries(options.headers ?? {})) {
          if (value !== undefined) {
            headers.set(key, sanitizeHeaderValue(value));
          }
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: bodyText,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return { status: response.status, headers: response.headers, data: parsed };
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt), options.signal);
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (options.signal?.aborted) {
          throw abortReason(options.signal);
        }
        lastError = error;
        timedOut = timedOutThisAttempt;
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1), options.signal);
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (timedOut) {
      throw new TimeoutError(`Request timed out after ${this.timeoutMs}ms: ${method} ${path}`);
    }
    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${method} ${path}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const header = response.headers.get("Retry-After");
    const retryAfter = header === null ? 0 : Number(header);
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
