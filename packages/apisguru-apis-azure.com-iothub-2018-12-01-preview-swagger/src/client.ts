/**
 * Zero-dependency TypeScript SDK for the Azure IoT Hub Resource Provider
 * (`apisguru-apis-azure.com-iothub-2018-12-01-preview-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const OPERATIONS = "/providers/Microsoft.Devices/operations";
const SUBSCRIPTION_HUBS = "/subscriptions/{subscriptionId}/providers/Microsoft.Devices/IotHubs";
const CHECK_NAME_AVAILABILITY =
  "/subscriptions/{subscriptionId}/providers/Microsoft.Devices/checkNameAvailability";
const USAGES = "/subscriptions/{subscriptionId}/providers/Microsoft.Devices/usages";
const RESOURCE_GROUP_HUBS =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs";
const HUB = `${RESOURCE_GROUP_HUBS}/{resourceName}`;
const NAMED_HUB = `${RESOURCE_GROUP_HUBS}/{iotHubName}`;
const TEST_ALL_ROUTES = `${NAMED_HUB}/routing/routes/$testall`;
const TEST_ROUTE = `${NAMED_HUB}/routing/routes/$testnew`;
const ROUTING_ENDPOINTS_HEALTH = `${NAMED_HUB}/routingEndpointsHealth`;
const HUB_KEYS = `${HUB}/IotHubKeys/{keyName}/listkeys`;
const HUB_STATS = `${HUB}/IotHubStats`;
const CERTIFICATES = `${HUB}/certificates`;
const CERTIFICATE = `${CERTIFICATES}/{certificateName}`;
const CERTIFICATE_VERIFICATION_CODE = `${CERTIFICATE}/generateVerificationCode`;
const CERTIFICATE_VERIFY = `${CERTIFICATE}/verify`;
const CONSUMER_GROUPS = `${HUB}/eventHubEndpoints/{eventHubEndpointName}/ConsumerGroups`;
const CONSUMER_GROUP = `${CONSUMER_GROUPS}/{name}`;
const EXPORT_DEVICES = `${HUB}/exportDevices`;
const IMPORT_DEVICES = `${HUB}/importDevices`;
const JOBS = `${HUB}/jobs`;
const JOB = `${JOBS}/{jobId}`;
const LIST_KEYS = `${HUB}/listkeys`;
const QUOTA_METRICS = `${HUB}/quotaMetrics`;
const SKUS = `${HUB}/skus`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: OPERATIONS, operationId: "Operations_List" },
  { method: "GET", path: SUBSCRIPTION_HUBS, operationId: "IotHubResource_ListBySubscription" },
  { method: "POST", path: CHECK_NAME_AVAILABILITY, operationId: "IotHubResource_CheckNameAvailability" },
  { method: "GET", path: USAGES, operationId: "ResourceProviderCommon_GetSubscriptionQuota" },
  { method: "GET", path: RESOURCE_GROUP_HUBS, operationId: "IotHubResource_ListByResourceGroup" },
  { method: "POST", path: TEST_ALL_ROUTES, operationId: "IotHubResource_TestAllRoutes" },
  { method: "POST", path: TEST_ROUTE, operationId: "IotHubResource_TestRoute" },
  { method: "GET", path: ROUTING_ENDPOINTS_HEALTH, operationId: "IotHubResource_GetEndpointHealth" },
  { method: "DELETE", path: HUB, operationId: "IotHubResource_Delete" },
  { method: "GET", path: HUB, operationId: "IotHubResource_Get" },
  { method: "PATCH", path: HUB, operationId: "IotHubResource_Update" },
  { method: "PUT", path: HUB, operationId: "IotHubResource_CreateOrUpdate" },
  { method: "POST", path: HUB_KEYS, operationId: "IotHubResource_GetKeysForKeyName" },
  { method: "GET", path: HUB_STATS, operationId: "IotHubResource_GetStats" },
  { method: "GET", path: CERTIFICATES, operationId: "Certificates_ListByIotHub" },
  { method: "DELETE", path: CERTIFICATE, operationId: "Certificates_Delete" },
  { method: "GET", path: CERTIFICATE, operationId: "Certificates_Get" },
  { method: "PUT", path: CERTIFICATE, operationId: "Certificates_CreateOrUpdate" },
  { method: "POST", path: CERTIFICATE_VERIFICATION_CODE, operationId: "Certificates_GenerateVerificationCode" },
  { method: "POST", path: CERTIFICATE_VERIFY, operationId: "Certificates_Verify" },
  { method: "GET", path: CONSUMER_GROUPS, operationId: "IotHubResource_ListEventHubConsumerGroups" },
  { method: "DELETE", path: CONSUMER_GROUP, operationId: "IotHubResource_DeleteEventHubConsumerGroup" },
  { method: "GET", path: CONSUMER_GROUP, operationId: "IotHubResource_GetEventHubConsumerGroup" },
  { method: "PUT", path: CONSUMER_GROUP, operationId: "IotHubResource_CreateEventHubConsumerGroup" },
  { method: "POST", path: EXPORT_DEVICES, operationId: "IotHubResource_ExportDevices" },
  { method: "POST", path: IMPORT_DEVICES, operationId: "IotHubResource_ImportDevices" },
  { method: "GET", path: JOBS, operationId: "IotHubResource_ListJobs" },
  { method: "GET", path: JOB, operationId: "IotHubResource_GetJob" },
  { method: "POST", path: LIST_KEYS, operationId: "IotHubResource_ListKeys" },
  { method: "GET", path: QUOTA_METRICS, operationId: "IotHubResource_GetQuotaMetrics" },
  { method: "GET", path: SKUS, operationId: "IotHubResource_GetValidSkus" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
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

/** Azure ARM list envelope. */
export interface ListResult<T> {
  readonly value?: readonly T[];
  readonly nextLink?: string;
}

/** Metadata of one IoT Hub REST API operation. */
export interface Operation {
  readonly name?: string;
  readonly display?: {
    readonly provider?: string;
    readonly resource?: string;
    readonly operation?: string;
    readonly description?: string;
  };
}

export type OperationListResult = ListResult<Operation>;

/** Information about the SKU of an IoT hub. */
export interface IotHubSkuInfo {
  readonly name?: string;
  readonly tier?: string;
  readonly capacity?: number;
}

/** Properties of an IoT hub. */
export interface IotHubProperties {
  readonly hostName?: string;
  readonly state?: string;
  readonly provisioningState?: string;
  readonly comments?: string;
  readonly features?: string;
  readonly enableFileUploadNotifications?: boolean;
  readonly authorizationPolicies?: readonly SharedAccessSignatureAuthorizationRule[];
  readonly [key: string]: unknown;
}

/** Description of an IoT hub resource. */
export interface IotHubDescription {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly location?: string;
  readonly etag?: string;
  readonly tags?: Record<string, string>;
  readonly sku?: IotHubSkuInfo;
  readonly properties?: IotHubProperties;
  readonly [key: string]: unknown;
}

/** Result of the name availability check. */
export interface IotHubNameAvailabilityInfo {
  readonly nameAvailable?: boolean;
  readonly reason?: string;
  readonly message?: string;
}

/** Input for the name availability check. */
export interface OperationInputs {
  readonly name: string;
}

/** Subscription quota entry. */
export interface UserSubscriptionQuota {
  readonly id?: string;
  readonly type?: string;
  readonly unit?: string;
  readonly currentValue?: number;
  readonly limit?: number;
  readonly name?: { readonly value?: string; readonly localizedValue?: string };
}

export type UserSubscriptionQuotaListResult = ListResult<UserSubscriptionQuota>;

/** X509 certificate metadata. */
export interface CertificateProperties {
  readonly certificate?: string;
  readonly created?: string;
  readonly expiry?: string;
  readonly isVerified?: boolean;
  readonly subject?: string;
  readonly thumbprint?: string;
  readonly updated?: string;
  readonly verificationCode?: string;
}

/** The X509 certificate resource. */
export interface CertificateDescription {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly etag?: string;
  readonly properties?: CertificateProperties;
}

/** JSON-serialized X509 certificate body. */
export interface CertificateBodyDescription {
  readonly certificate?: string;
}

/** Leaf certificate used for proof-of-possession verification. */
export interface CertificateVerificationDescription {
  readonly certificate?: string;
}

export type CertificateListDescription = ListResult<CertificateDescription>;

/** Event Hub-compatible consumer group. */
export interface EventHubConsumerGroupInfo {
  readonly etag?: string;
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: Record<string, string>;
}

export type EventHubConsumerGroupsListResult = ListResult<EventHubConsumerGroupInfo>;

/** Long running job response. */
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

export type JobResponseListResult = ListResult<JobResponse>;

/** Identity registry statistics. */
export interface RegistryStatistics {
  readonly totalDeviceCount?: number;
  readonly enabledDeviceCount?: number;
  readonly disabledDeviceCount?: number;
}

/** Shared access policy of an IoT hub. */
export interface SharedAccessSignatureAuthorizationRule {
  readonly keyName?: string;
  readonly primaryKey?: string;
  readonly secondaryKey?: string;
  readonly rights?: string;
}

export type SharedAccessSignatureAuthorizationRuleListResult =
  ListResult<SharedAccessSignatureAuthorizationRule>;

/** Quota metric of an IoT hub. */
export interface IotHubQuotaMetricInfo {
  readonly name?: string;
  readonly currentValue?: number;
  readonly maxValue?: number;
}

export type IotHubQuotaMetricInfoListResult = ListResult<IotHubQuotaMetricInfo>;

/** Capacity information of an IoT hub SKU. */
export interface IotHubCapacity {
  readonly minimum?: number;
  readonly maximum?: number;
  readonly default?: number;
  readonly scaleType?: string;
}

/** Valid SKU description for an IoT hub. */
export interface IotHubSkuDescription {
  readonly resourceType?: string;
  readonly sku?: IotHubSkuInfo;
  readonly capacity?: IotHubCapacity;
}

export type IotHubSkuDescriptionListResult = ListResult<IotHubSkuDescription>;

/** Health data for a routing endpoint. */
export interface EndpointHealthData {
  readonly endpointId?: string;
  readonly healthStatus?: string;
}

export type EndpointHealthDataListResult = ListResult<EndpointHealthData>;

/** Message used when testing routes. */
export interface RoutingMessage {
  readonly body?: string;
  readonly appProperties?: Record<string, string>;
  readonly systemProperties?: Record<string, string>;
}

/** Twin reference used when testing routes. */
export interface RoutingTwin {
  readonly tags?: Record<string, unknown>;
  readonly properties?: Record<string, unknown>;
}

/** Routing rule properties. */
export interface RouteProperties {
  readonly name: string;
  readonly source: string;
  readonly endpointNames: readonly string[];
  readonly isEnabled: boolean;
  readonly condition?: string;
}

/** Input for testing all routes. */
export interface TestAllRoutesInput {
  readonly routingSource?: string;
  readonly message?: RoutingMessage;
  readonly twin?: RoutingTwin;
}

/** A route matched by the test-all operation. */
export interface MatchedRoute {
  readonly properties?: RouteProperties;
}

/** Result of testing all routes. */
export interface TestAllRoutesResult {
  readonly routes?: readonly MatchedRoute[];
}

/** Input for testing a single route. */
export interface TestRouteInput {
  readonly message?: RoutingMessage;
  readonly twin?: RoutingTwin;
  readonly route: RouteProperties;
}

/** Position of a route compilation error. */
export interface RouteErrorPosition {
  readonly line?: number;
  readonly column?: number;
}

/** Range of a route compilation error. */
export interface RouteErrorRange {
  readonly start?: RouteErrorPosition;
  readonly end?: RouteErrorPosition;
}

/** Compilation error raised while evaluating a route. */
export interface RouteCompilationError {
  readonly message?: string;
  readonly severity?: string;
  readonly location?: RouteErrorRange;
}

/** Detailed result of testing one route. */
export interface TestRouteResultDetails {
  readonly compilationErrors?: readonly RouteCompilationError[];
}

/** Result of testing one route. */
export interface TestRouteResult {
  readonly result?: string;
  readonly details?: TestRouteResultDetails;
}

/** Container holding only the tags of a resource. */
export interface TagsResource {
  readonly tags?: Record<string, string>;
}

/** Parameters for exporting all devices of an IoT hub. */
export interface ExportDevicesRequest {
  readonly exportBlobContainerUri: string;
  readonly excludeKeys: boolean;
}

/** Parameters for importing devices into an IoT hub. */
export interface ImportDevicesRequest {
  readonly inputBlobContainerUri: string;
  readonly outputBlobContainerUri: string;
}

/** Error payload returned by ARM. */
export interface ErrorDetails {
  readonly code?: string;
  readonly httpStatusCode?: string;
  readonly message?: string;
  readonly details?: string;
}

/** Subscription-wide scope. */
export interface SubscriptionScope {
  readonly subscriptionId: string;
  readonly apiVersion?: string;
}

/** Resource-group scope. */
export interface ResourceGroupScope extends SubscriptionScope {
  readonly resourceGroupName: string;
}

/** IoT hub scope addressed by `resourceName`. */
export interface HubScope extends ResourceGroupScope {
  readonly resourceName: string;
}

/** IoT hub scope addressed by `iotHubName`. */
export interface IotHubScope extends ResourceGroupScope {
  readonly iotHubName: string;
}

/** Job scope. */
export interface JobScope extends HubScope {
  readonly jobId: string;
}

/** Consumer group scope. */
export interface ConsumerGroupScope extends HubScope {
  readonly eventHubEndpointName: string;
  readonly name: string;
}

/** Certificate scope. */
export interface CertificateScope extends HubScope {
  readonly certificateName: string;
  /** ETag sent as `If-Match` when the operation requires it. */
  readonly ifMatch?: string;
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
const DEFAULT_API_VERSION = "2018-12-01-preview";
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

/** Azure ARM list envelope of IoT hub descriptions. */
export type IotHubDescriptionListResult = ListResult<IotHubDescription>;

/**
 * Typed client for the Azure IoT Hub Resource Provider.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const hubs = await client.iotHubResourceListBySubscription({ subscriptionId: "sub" });
 */
export class OrchidClient {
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

  private version(scope: { apiVersion?: string }): string {
    return scope.apiVersion ?? this.apiVersion;
  }

  private subscriptionBase(subscriptionId: string): string {
    return `/subscriptions/${encodeSegment(subscriptionId, "subscriptionId")}`;
  }

  private groupBase(scope: ResourceGroupScope): string {
    return `${this.subscriptionBase(scope.subscriptionId)}/resourceGroups/${encodeSegment(
      scope.resourceGroupName,
      "resourceGroupName"
    )}`;
  }

  private hubBase(scope: HubScope): string {
    return `${this.groupBase(scope)}/providers/Microsoft.Devices/IotHubs/${encodeSegment(
      scope.resourceName,
      "resourceName"
    )}`;
  }

  private namedHubBase(scope: IotHubScope): string {
    return `${this.groupBase(scope)}/providers/Microsoft.Devices/IotHubs/${encodeSegment(
      scope.iotHubName,
      "iotHubName"
    )}`;
  }

  /** `GET /providers/Microsoft.Devices/operations` — list available IoT Hub operations. */
  async operationsList(
    params: { apiVersion?: string } = {},
    options: RequestOptions = {}
  ): Promise<OperationListResult> {
    return this.request<OperationListResult>(
      "GET",
      OPERATIONS,
      { "api-version": this.version(params) },
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Devices/IotHubs` */
  async iotHubResourceListBySubscription(
    params: SubscriptionScope,
    options: RequestOptions = {}
  ): Promise<IotHubDescriptionListResult> {
    return this.request<IotHubDescriptionListResult>(
      "GET",
      `${this.subscriptionBase(params.subscriptionId)}/providers/Microsoft.Devices/IotHubs`,
      { "api-version": this.version(params) },
      undefined,
      options
    );
  }

  /** `POST /subscriptions/{subscriptionId}/providers/Microsoft.Devices/checkNameAvailability` */
  async iotHubResourceCheckNameAvailability(
    params: SubscriptionScope & { body: OperationInputs },
    options: RequestOptions = {}
  ): Promise<IotHubNameAvailabilityInfo> {
    return this.request<IotHubNameAvailabilityInfo>(
      "POST",
      `${this.subscriptionBase(params.subscriptionId)}/providers/Microsoft.Devices/checkNameAvailability`,
      { "api-version": this.version(params) },
      params.body,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Devices/usages` */
  async resourceProviderCommonGetSubscriptionQuota(
    params: SubscriptionScope,
    options: RequestOptions = {}
  ): Promise<UserSubscriptionQuotaListResult> {
    return this.request<UserSubscriptionQuotaListResult>(
      "GET",
      `${this.subscriptionBase(params.subscriptionId)}/providers/Microsoft.Devices/usages`,
      { "api-version": this.version(params) },
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs` */
  async iotHubResourceListByResourceGroup(
    params: ResourceGroupScope,
    options: RequestOptions = {}
  ): Promise<IotHubDescriptionListResult> {
    return this.request<IotHubDescriptionListResult>(
      "GET",
      `${this.groupBase(params)}/providers/Microsoft.Devices/IotHubs`,
      { "api-version": this.version(params) },
      undefined,
      options
    );
  }

  /** `POST .../IotHubs/{iotHubName}/routing/routes/$testall` */
  async iotHubResourceTestAllRoutes(
    params: IotHubScope & { body: TestAllRoutesInput },
    options: RequestOptions = {}
  ): Promise<TestAllRoutesResult> {
    return this.request<TestAllRoutesResult>(
      "POST",
      `${this.namedHubBase(params)}/routing/routes/$testall`,
      { "api-version": this.version(params) },
      params.body,
      options
    );
  }

  /** `POST .../IotHubs/{iotHubName}/routing/routes/$testnew` */
  async iotHubResourceTestRoute(
    params: IotHubScope & { body: TestRouteInput },
    options: RequestOptions = {}
  ): Promise<TestRouteResult> {
    return this.request<TestRouteResult>(
      "POST",
      `${this.namedHubBase(params)}/routing/routes/$testnew`,
      { "api-version": this.version(params) },
      params.body,
      options
    );
  }

  /** `GET .../IotHubs/{iotHubName}/routingEndpointsHealth` */
  async iotHubResourceGetEndpointHealth(
    params: IotHubScope,
    options: RequestOptions = {}
  ): Promise<EndpointHealthDataListResult> {
    return this.request<EndpointHealthDataListResult>(
      "GET",
      `${this.namedHubBase(params)}/routingEndpointsHealth`,
      { "api-version": this.version(params) },
      undefined,
      options
    );
  }

  /** `DELETE .../IotHubs/{resourceName}` */
  async iotHubResourceDelete(
    params: HubScope,
    options: RequestOptions = {}
  ): Promise<IotHubDescription | undefined> {
    return this.request<IotHubDescription | undefined>(
      "DELETE",
      this.hubBase(params),
      { "api-version": this.version(params) },
      undefined,
      options
    );
  }

  /** `GET .../IotHubs/{resourceName}` */
  async iotHubResourceGet(params: HubScope, options: RequestOptions = {}): Promise<IotHubDescription> {
    return this.request<IotHubDescription>(
      "GET",
      this.hubBase(params),
      { "api-version": this.version(params) },
      undefined,
      options
    );
  }

  /** `PATCH .../IotHubs/{resourceName}` */
  async iotHubResourceUpdate(
    params: HubScope & { body: TagsResource },
    options: RequestOptions = {}
  ): Promise<IotHubDescription> {
    return this.request<IotHubDescription>(
      "PATCH",
      this.hubBase(params),
      { "api-version": this.version(params) },
      params.body,
      options
    );
  }

  /** `PUT .../IotHubs/{resourceName}` */
  async iotHubResourceCreateOrUpdate(
    params: HubScope & { body: IotHubDescription; ifMatch?: string },
    options: RequestOptions = {}
  ): Promise<IotHubDescription> {
    const extra: Record<string, string> = {};
    if (params.ifMatch !== undefined) {
      extra["If-Match"] = params.ifMatch;
    }
    return this.request<IotHubDescription>(
      "PUT",
      this.hubBase(params),
      { "api-version": this.version(params) },
      params.body,
      options,
      extra
    );
  }

  /** `POST .../IotHubs/{resourceName}/IotHubKeys/{keyName}/listkeys` */
  async iotHubResourceGetKeysForKeyName(
    params: HubScope & { keyName: string },
    options: RequestOptions = {}
  ): Promise<SharedAccessSignatureAuthorizationRule> {
    return this.request<SharedAccessSignatureAuthorizationRule>(
      "POST",
      `${this.hubBase(params)}/IotHubKeys/${encodeSegment(params.keyName, "keyName")}/listkeys`,
      { "api-version": this.version(params) },
      undefined,
      options
    );
  }

  /** `GET .../IotHubs/{resourceName}/IotHubStats` */
  async iotHubResourceGetStats(params: HubScope, options: RequestOptions = {}): Promise<RegistryStatistics> {
    return this.request<RegistryStatistics>(
      "GET",
      `${this.hubBase(params)}/IotHubStats`,
      { "api-version": this.version(params) },
      undefined,
      options
    );
  }

  /** `GET .../IotHubs/{resourceName}/certificates` */
  async certificatesListByIotHub(
    params: HubScope,
    options: RequestOptions = {}
  ): Promise<CertificateListDescription> {
    return this.request<CertificateListDescription>(
      "GET",
      `${this.hubBase(params)}/certificates`,
      { "api-version": this.version(params) },
      undefined,
      options
    );
  }

  /** `DELETE .../IotHubs/{resourceName}/certificates/{certificateName}` */
  async certificatesDelete(params: CertificateScope, options: RequestOptions = {}): Promise<void> {
    const extra: Record<string, string> = {};
    if (params.ifMatch !== undefined) {
      extra["If-Match"] = params.ifMatch;
    }
    await this.request<unknown>(
      "DELETE",
      this.certificateBase(params),
      { "api-version": this.version(params) },
      undefined,
      options,
      extra
    );
  }

  /** `GET .../IotHubs/{resourceName}/certificates/{certificateName}` */
  async certificatesGet(
    params: CertificateScope,
    options: RequestOptions = {}
  ): Promise<CertificateDescription> {
    return this.request<CertificateDescription>(
      "GET",
      this.certificateBase(params),
      { "api-version": this.version(params) },
      undefined,
      options
    );
  }

  /** `PUT .../IotHubs/{resourceName}/certificates/{certificateName}` */
  async certificatesCreateOrUpdate(
    params: CertificateScope & { body: CertificateBodyDescription },
    options: RequestOptions = {}
  ): Promise<CertificateDescription> {
    const extra: Record<string, string> = {};
    if (params.ifMatch !== undefined) {
      extra["If-Match"] = params.ifMatch;
    }
    return this.request<CertificateDescription>(
      "PUT",
      this.certificateBase(params),
      { "api-version": this.version(params) },
      params.body,
      options,
      extra
    );
  }

  /** `POST .../certificates/{certificateName}/generateVerificationCode` */
  async certificatesGenerateVerificationCode(
    params: CertificateScope,
    options: RequestOptions = {}
  ): Promise<CertificateDescription> {
    const extra: Record<string, string> = {};
    if (params.ifMatch !== undefined) {
      extra["If-Match"] = params.ifMatch;
    }
    return this.request<CertificateDescription>(
      "POST",
      `${this.certificateBase(params)}/generateVerificationCode`,
      { "api-version": this.version(params) },
      undefined,
      options,
      extra
    );
  }

  /** `POST .../certificates/{certificateName}/verify` */
  async certificatesVerify(
    params: CertificateScope & { body: CertificateVerificationDescription },
    options: RequestOptions = {}
  ): Promise<CertificateDescription> {
    const extra: Record<string, string> = {};
    if (params.ifMatch !== undefined) {
      extra["If-Match"] = params.ifMatch;
    }
    return this.request<CertificateDescription>(
      "POST",
      `${this.certificateBase(params)}/verify`,
      { "api-version": this.version(params) },
      params.body,
      options,
      extra
    );
  }

  private certificateBase(params: CertificateScope): string {
    return `${this.hubBase(params)}/certificates/${encodeSegment(params.certificateName, "certificateName")}`;
  }

  private consumerGroupBase(params: ConsumerGroupScope): string {
    return `${this.hubBase(params)}/eventHubEndpoints/${encodeSegment(
      params.eventHubEndpointName,
      "eventHubEndpointName"
    )}/ConsumerGroups/${encodeSegment(params.name, "name")}`;
  }

  /** `GET .../eventHubEndpoints/{eventHubEndpointName}/ConsumerGroups` */
  async iotHubResourceListEventHubConsumerGroups(
    params: HubScope & { eventHubEndpointName: string },
    options: RequestOptions = {}
  ): Promise<EventHubConsumerGroupsListResult> {
    return this.request<EventHubConsumerGroupsListResult>(
      "GET",
      `${this.hubBase(params)}/eventHubEndpoints/${encodeSegment(
        params.eventHubEndpointName,
        "eventHubEndpointName"
      )}/ConsumerGroups`,
      { "api-version": this.version(params) },
      undefined,
      options
    );
  }

  /** `DELETE .../ConsumerGroups/{name}` */
  async iotHubResourceDeleteEventHubConsumerGroup(
    params: ConsumerGroupScope,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      this.consumerGroupBase(params),
      { "api-version": this.version(params) },
      undefined,
      options
    );
  }

  /** `GET .../ConsumerGroups/{name}` */
  async iotHubResourceGetEventHubConsumerGroup(
    params: ConsumerGroupScope,
    options: RequestOptions = {}
  ): Promise<EventHubConsumerGroupInfo> {
    return this.request<EventHubConsumerGroupInfo>(
      "GET",
      this.consumerGroupBase(params),
      { "api-version": this.version(params) },
      undefined,
      options
    );
  }

  /** `PUT .../ConsumerGroups/{name}` */
  async iotHubResourceCreateEventHubConsumerGroup(
    params: ConsumerGroupScope,
    options: RequestOptions = {}
  ): Promise<EventHubConsumerGroupInfo> {
    return this.request<EventHubConsumerGroupInfo>(
      "PUT",
      this.consumerGroupBase(params),
      { "api-version": this.version(params) },
      undefined,
      options
    );
  }

  /** `POST .../IotHubs/{resourceName}/exportDevices` */
  async iotHubResourceExportDevices(
    params: HubScope & { body: ExportDevicesRequest },
    options: RequestOptions = {}
  ): Promise<JobResponse> {
    return this.request<JobResponse>(
      "POST",
      `${this.hubBase(params)}/exportDevices`,
      { "api-version": this.version(params) },
      params.body,
      options
    );
  }

  /** `POST .../IotHubs/{resourceName}/importDevices` */
  async iotHubResourceImportDevices(
    params: HubScope & { body: ImportDevicesRequest },
    options: RequestOptions = {}
  ): Promise<JobResponse> {
    return this.request<JobResponse>(
      "POST",
      `${this.hubBase(params)}/importDevices`,
      { "api-version": this.version(params) },
      params.body,
      options
    );
  }

  /** `GET .../IotHubs/{resourceName}/jobs` */
  async iotHubResourceListJobs(
    params: HubScope,
    options: RequestOptions = {}
  ): Promise<JobResponseListResult> {
    return this.request<JobResponseListResult>(
      "GET",
      `${this.hubBase(params)}/jobs`,
      { "api-version": this.version(params) },
      undefined,
      options
    );
  }

  /** `GET .../IotHubs/{resourceName}/jobs/{jobId}` */
  async iotHubResourceGetJob(params: JobScope, options: RequestOptions = {}): Promise<JobResponse> {
    return this.request<JobResponse>(
      "GET",
      `${this.hubBase(params)}/jobs/${encodeSegment(params.jobId, "jobId")}`,
      { "api-version": this.version(params) },
      undefined,
      options
    );
  }

  /** `POST .../IotHubs/{resourceName}/listkeys` */
  async iotHubResourceListKeys(
    params: HubScope,
    options: RequestOptions = {}
  ): Promise<SharedAccessSignatureAuthorizationRuleListResult> {
    return this.request<SharedAccessSignatureAuthorizationRuleListResult>(
      "POST",
      `${this.hubBase(params)}/listkeys`,
      { "api-version": this.version(params) },
      undefined,
      options
    );
  }

  /** `GET .../IotHubs/{resourceName}/quotaMetrics` */
  async iotHubResourceGetQuotaMetrics(
    params: HubScope,
    options: RequestOptions = {}
  ): Promise<IotHubQuotaMetricInfoListResult> {
    return this.request<IotHubQuotaMetricInfoListResult>(
      "GET",
      `${this.hubBase(params)}/quotaMetrics`,
      { "api-version": this.version(params) },
      undefined,
      options
    );
  }

  /** `GET .../IotHubs/{resourceName}/skus` */
  async iotHubResourceGetValidSkus(
    params: HubScope,
    options: RequestOptions = {}
  ): Promise<IotHubSkuDescriptionListResult> {
    return this.request<IotHubSkuDescriptionListResult>(
      "GET",
      `${this.hubBase(params)}/skus`,
      { "api-version": this.version(params) },
      undefined,
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions,
    extraHeaders: Record<string, string> = {}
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
        for (const [key, value] of Object.entries(extraHeaders)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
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

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
