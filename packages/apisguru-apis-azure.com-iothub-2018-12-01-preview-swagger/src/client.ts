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

const RP = "/providers/Microsoft.Devices";
const SUB = "/subscriptions/{subscriptionId}";
const GROUP = `${SUB}/resourceGroups/{resourceGroupName}${RP}`;
const HUB = `${GROUP}/IotHubs/{resourceName}`;
const NAMED = `${GROUP}/IotHubs/{iotHubName}`;
const CERT = `${HUB}/certificates/{certificateName}`;
const CONSUMER = `${HUB}/eventHubEndpoints/{eventHubEndpointName}/ConsumerGroups/{name}`;

const ROUTES: readonly (readonly [string, string, string])[] = [
  ["GET", `${RP}/operations`, "Operations_List"],
  ["GET", `${SUB}${RP}/IotHubs`, "IotHubResource_ListBySubscription"],
  ["POST", `${SUB}${RP}/checkNameAvailability`, "IotHubResource_CheckNameAvailability"],
  ["GET", `${SUB}${RP}/usages`, "ResourceProviderCommon_GetSubscriptionQuota"],
  ["GET", `${GROUP}/IotHubs`, "IotHubResource_ListByResourceGroup"],
  ["POST", `${NAMED}/routing/routes/$testall`, "IotHubResource_TestAllRoutes"],
  ["POST", `${NAMED}/routing/routes/$testnew`, "IotHubResource_TestRoute"],
  ["GET", `${NAMED}/routingEndpointsHealth`, "IotHubResource_GetEndpointHealth"],
  ["DELETE", HUB, "IotHubResource_Delete"],
  ["GET", HUB, "IotHubResource_Get"],
  ["PATCH", HUB, "IotHubResource_Update"],
  ["PUT", HUB, "IotHubResource_CreateOrUpdate"],
  ["POST", `${HUB}/IotHubKeys/{keyName}/listkeys`, "IotHubResource_GetKeysForKeyName"],
  ["GET", `${HUB}/IotHubStats`, "IotHubResource_GetStats"],
  ["GET", `${HUB}/certificates`, "Certificates_ListByIotHub"],
  ["DELETE", CERT, "Certificates_Delete"],
  ["GET", CERT, "Certificates_Get"],
  ["PUT", CERT, "Certificates_CreateOrUpdate"],
  ["POST", `${CERT}/generateVerificationCode`, "Certificates_GenerateVerificationCode"],
  ["POST", `${CERT}/verify`, "Certificates_Verify"],
  ["GET", `${HUB}/eventHubEndpoints/{eventHubEndpointName}/ConsumerGroups`, "IotHubResource_ListEventHubConsumerGroups"],
  ["DELETE", CONSUMER, "IotHubResource_DeleteEventHubConsumerGroup"],
  ["GET", CONSUMER, "IotHubResource_GetEventHubConsumerGroup"],
  ["PUT", CONSUMER, "IotHubResource_CreateEventHubConsumerGroup"],
  ["POST", `${HUB}/exportDevices`, "IotHubResource_ExportDevices"],
  ["POST", `${HUB}/importDevices`, "IotHubResource_ImportDevices"],
  ["GET", `${HUB}/jobs`, "IotHubResource_ListJobs"],
  ["GET", `${HUB}/jobs/{jobId}`, "IotHubResource_GetJob"],
  ["POST", `${HUB}/listkeys`, "IotHubResource_ListKeys"],
  ["GET", `${HUB}/quotaMetrics`, "IotHubResource_GetQuotaMetrics"],
  ["GET", `${HUB}/skus`, "IotHubResource_GetValidSkus"],
];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.map(
  ([method, path, operationId]) => ({ method, path, operationId })
);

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

/** Azure ARM list envelope of IoT hub descriptions. */
export type IotHubDescriptionListResult = ListResult<IotHubDescription>;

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

const RETRYABLE = [429, 502, 503, 504];

/** Upper bound for a Retry-After driven backoff, so a hostile header cannot stall a caller. */
const MAX_RETRY_AFTER_MS = 2_000;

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

/** Error reason carried by an aborted signal, or a generic abort error. */
function abortError(signal: AbortSignal): Error {
  return signal.reason instanceof Error ? signal.reason : new Error("Request aborted");
}

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    const onAbort = (): void => {
      clearTimeout(timer);
      reject(abortError(signal as AbortSignal));
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    if (signal !== undefined) {
      if (signal.aborted) {
        clearTimeout(timer);
        reject(abortError(signal));
        return;
      }
      signal.addEventListener("abort", onAbort, { once: true });
    }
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

/** Scope carrying an optional per-call API version override. */
interface VersionScope {
  readonly apiVersion?: string;
}

const subBase = (s: SubscriptionScope): string =>
  `/subscriptions/${encodeSegment(s.subscriptionId, "subscriptionId")}`;

const groupBase = (s: ResourceGroupScope): string =>
  `${subBase(s)}/resourceGroups/${encodeSegment(s.resourceGroupName, "resourceGroupName")}`;

const hubBase = (s: HubScope): string =>
  `${groupBase(s)}/providers/Microsoft.Devices/IotHubs/${encodeSegment(s.resourceName, "resourceName")}`;

const namedHubBase = (s: IotHubScope): string =>
  `${groupBase(s)}/providers/Microsoft.Devices/IotHubs/${encodeSegment(s.iotHubName, "iotHubName")}`;

const certificateBase = (s: CertificateScope): string =>
  `${hubBase(s)}/certificates/${encodeSegment(s.certificateName, "certificateName")}`;

const consumerGroupBase = (s: ConsumerGroupScope): string =>
  `${hubBase(s)}/eventHubEndpoints/${encodeSegment(
    s.eventHubEndpointName,
    "eventHubEndpointName"
  )}/ConsumerGroups/${encodeSegment(s.name, "name")}`;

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
    this.baseUrl = options.baseUrl ?? "https://management.azure.com";
    this.apiVersion = options.apiVersion ?? "2018-12-01-preview";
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
    const url = new URL(`${base}${path.startsWith("/") ? path : `/${path}`}`);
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

  private async request<T>(
    method: string,
    path: string,
    scope: VersionScope,
    body: unknown,
    options: RequestOptions,
    ifMatch?: string
  ): Promise<T> {
    const url = this.buildUrl(path, { "api-version": scope.apiVersion ?? this.apiVersion });
    const callerSignal = options.signal;
    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      if (callerSignal !== undefined && callerSignal.aborted) {
        throw abortError(callerSignal);
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forward = (): void => controller.abort();
      callerSignal?.addEventListener("abort", forward, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        if (ifMatch !== undefined) {
          headers.set("If-Match", sanitizeHeaderValue(ifMatch));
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
        const parsed = parseBody(await response.text(), response.ok);
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE.includes(response.status) && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const backoff =
            Number.isFinite(retryAfter) && retryAfter > 0
              ? Math.min(retryAfter * 1000, MAX_RETRY_AFTER_MS)
              : this.baseDelayMs * (attempt + 1);
          await sleep(backoff, callerSignal);
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (callerSignal !== undefined && callerSignal.aborted) {
          throw abortError(callerSignal);
        }
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1), callerSignal);
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        callerSignal?.removeEventListener("abort", forward);
      }
    }
    throw new Error(`Request failed: ${method} ${path}`);
  }

  /** `GET /providers/Microsoft.Devices/operations` */
  operationsList(
    params: { apiVersion?: string } = {},
    options: RequestOptions = {}
  ): Promise<OperationListResult> {
    return this.request("GET", `${RP}/operations`, params, undefined, options);
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Devices/IotHubs` */
  iotHubResourceListBySubscription(
    params: SubscriptionScope,
    options: RequestOptions = {}
  ): Promise<IotHubDescriptionListResult> {
    return this.request("GET", `${subBase(params)}${RP}/IotHubs`, params, undefined, options);
  }

  /** `POST /subscriptions/{subscriptionId}/providers/Microsoft.Devices/checkNameAvailability` */
  iotHubResourceCheckNameAvailability(
    params: SubscriptionScope & { body: OperationInputs },
    options: RequestOptions = {}
  ): Promise<IotHubNameAvailabilityInfo> {
    return this.request(
      "POST",
      `${subBase(params)}${RP}/checkNameAvailability`,
      params,
      params.body,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Devices/usages` */
  resourceProviderCommonGetSubscriptionQuota(
    params: SubscriptionScope,
    options: RequestOptions = {}
  ): Promise<UserSubscriptionQuotaListResult> {
    return this.request("GET", `${subBase(params)}${RP}/usages`, params, undefined, options);
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs` */
  iotHubResourceListByResourceGroup(
    params: ResourceGroupScope,
    options: RequestOptions = {}
  ): Promise<IotHubDescriptionListResult> {
    return this.request("GET", `${groupBase(params)}/IotHubs`, params, undefined, options);
  }

  /** `POST .../IotHubs/{iotHubName}/routing/routes/$testall` */
  iotHubResourceTestAllRoutes(
    params: IotHubScope & { body: TestAllRoutesInput },
    options: RequestOptions = {}
  ): Promise<TestAllRoutesResult> {
    return this.request(
      "POST",
      `${namedHubBase(params)}/routing/routes/$testall`,
      params,
      params.body,
      options
    );
  }

  /** `POST .../IotHubs/{iotHubName}/routing/routes/$testnew` */
  iotHubResourceTestRoute(
    params: IotHubScope & { body: TestRouteInput },
    options: RequestOptions = {}
  ): Promise<TestRouteResult> {
    return this.request(
      "POST",
      `${namedHubBase(params)}/routing/routes/$testnew`,
      params,
      params.body,
      options
    );
  }

  /** `GET .../IotHubs/{iotHubName}/routingEndpointsHealth` */
  iotHubResourceGetEndpointHealth(
    params: IotHubScope,
    options: RequestOptions = {}
  ): Promise<EndpointHealthDataListResult> {
    return this.request(
      "GET",
      `${namedHubBase(params)}/routingEndpointsHealth`,
      params,
      undefined,
      options
    );
  }

  /** `DELETE .../IotHubs/{resourceName}` */
  iotHubResourceDelete(
    params: HubScope,
    options: RequestOptions = {}
  ): Promise<IotHubDescription | undefined> {
    return this.request("DELETE", hubBase(params), params, undefined, options);
  }

  /** `GET .../IotHubs/{resourceName}` */
  iotHubResourceGet(params: HubScope, options: RequestOptions = {}): Promise<IotHubDescription> {
    return this.request("GET", hubBase(params), params, undefined, options);
  }

  /** `PATCH .../IotHubs/{resourceName}` */
  iotHubResourceUpdate(
    params: HubScope & { body: TagsResource },
    options: RequestOptions = {}
  ): Promise<IotHubDescription> {
    return this.request("PATCH", hubBase(params), params, params.body, options);
  }

  /** `PUT .../IotHubs/{resourceName}` */
  iotHubResourceCreateOrUpdate(
    params: HubScope & { body: IotHubDescription; ifMatch?: string },
    options: RequestOptions = {}
  ): Promise<IotHubDescription> {
    return this.request("PUT", hubBase(params), params, params.body, options, params.ifMatch);
  }

  /** `POST .../IotHubs/{resourceName}/IotHubKeys/{keyName}/listkeys` */
  iotHubResourceGetKeysForKeyName(
    params: HubScope & { keyName: string },
    options: RequestOptions = {}
  ): Promise<SharedAccessSignatureAuthorizationRule> {
    return this.request(
      "POST",
      `${hubBase(params)}/IotHubKeys/${encodeSegment(params.keyName, "keyName")}/listkeys`,
      params,
      undefined,
      options
    );
  }

  /** `GET .../IotHubs/{resourceName}/IotHubStats` */
  iotHubResourceGetStats(
    params: HubScope,
    options: RequestOptions = {}
  ): Promise<RegistryStatistics> {
    return this.request("GET", `${hubBase(params)}/IotHubStats`, params, undefined, options);
  }

  /** `GET .../IotHubs/{resourceName}/certificates` */
  certificatesListByIotHub(
    params: HubScope,
    options: RequestOptions = {}
  ): Promise<CertificateListDescription> {
    return this.request("GET", `${hubBase(params)}/certificates`, params, undefined, options);
  }

  /** `DELETE .../certificates/{certificateName}` */
  async certificatesDelete(params: CertificateScope, options: RequestOptions = {}): Promise<void> {
    await this.request("DELETE", certificateBase(params), params, undefined, options, params.ifMatch);
  }

  /** `GET .../certificates/{certificateName}` */
  certificatesGet(
    params: CertificateScope,
    options: RequestOptions = {}
  ): Promise<CertificateDescription> {
    return this.request("GET", certificateBase(params), params, undefined, options, params.ifMatch);
  }

  /** `PUT .../certificates/{certificateName}` */
  certificatesCreateOrUpdate(
    params: CertificateScope & { body: CertificateBodyDescription },
    options: RequestOptions = {}
  ): Promise<CertificateDescription> {
    return this.request(
      "PUT",
      certificateBase(params),
      params,
      params.body,
      options,
      params.ifMatch
    );
  }

  /** `POST .../certificates/{certificateName}/generateVerificationCode` */
  certificatesGenerateVerificationCode(
    params: CertificateScope,
    options: RequestOptions = {}
  ): Promise<CertificateDescription> {
    return this.request(
      "POST",
      `${certificateBase(params)}/generateVerificationCode`,
      params,
      undefined,
      options,
      params.ifMatch
    );
  }

  /** `POST .../certificates/{certificateName}/verify` */
  certificatesVerify(
    params: CertificateScope & { body: CertificateVerificationDescription },
    options: RequestOptions = {}
  ): Promise<CertificateDescription> {
    return this.request(
      "POST",
      `${certificateBase(params)}/verify`,
      params,
      params.body,
      options,
      params.ifMatch
    );
  }

  /** `GET .../eventHubEndpoints/{eventHubEndpointName}/ConsumerGroups` */
  iotHubResourceListEventHubConsumerGroups(
    params: HubScope & { eventHubEndpointName: string },
    options: RequestOptions = {}
  ): Promise<EventHubConsumerGroupsListResult> {
    return this.request(
      "GET",
      `${hubBase(params)}/eventHubEndpoints/${encodeSegment(
        params.eventHubEndpointName,
        "eventHubEndpointName"
      )}/ConsumerGroups`,
      params,
      undefined,
      options
    );
  }

  /** `DELETE .../ConsumerGroups/{name}` */
  async iotHubResourceDeleteEventHubConsumerGroup(
    params: ConsumerGroupScope,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request("DELETE", consumerGroupBase(params), params, undefined, options);
  }

  /** `GET .../ConsumerGroups/{name}` */
  iotHubResourceGetEventHubConsumerGroup(
    params: ConsumerGroupScope,
    options: RequestOptions = {}
  ): Promise<EventHubConsumerGroupInfo> {
    return this.request("GET", consumerGroupBase(params), params, undefined, options);
  }

  /** `PUT .../ConsumerGroups/{name}` */
  iotHubResourceCreateEventHubConsumerGroup(
    params: ConsumerGroupScope,
    options: RequestOptions = {}
  ): Promise<EventHubConsumerGroupInfo> {
    return this.request("PUT", consumerGroupBase(params), params, undefined, options);
  }

  /** `POST .../IotHubs/{resourceName}/exportDevices` */
  iotHubResourceExportDevices(
    params: HubScope & { body: ExportDevicesRequest },
    options: RequestOptions = {}
  ): Promise<JobResponse> {
    return this.request("POST", `${hubBase(params)}/exportDevices`, params, params.body, options);
  }

  /** `POST .../IotHubs/{resourceName}/importDevices` */
  iotHubResourceImportDevices(
    params: HubScope & { body: ImportDevicesRequest },
    options: RequestOptions = {}
  ): Promise<JobResponse> {
    return this.request("POST", `${hubBase(params)}/importDevices`, params, params.body, options);
  }

  /** `GET .../IotHubs/{resourceName}/jobs` */
  iotHubResourceListJobs(
    params: HubScope,
    options: RequestOptions = {}
  ): Promise<JobResponseListResult> {
    return this.request("GET", `${hubBase(params)}/jobs`, params, undefined, options);
  }

  /** `GET .../IotHubs/{resourceName}/jobs/{jobId}` */
  iotHubResourceGetJob(params: JobScope, options: RequestOptions = {}): Promise<JobResponse> {
    return this.request(
      "GET",
      `${hubBase(params)}/jobs/${encodeSegment(params.jobId, "jobId")}`,
      params,
      undefined,
      options
    );
  }

  /** `POST .../IotHubs/{resourceName}/listkeys` */
  iotHubResourceListKeys(
    params: HubScope,
    options: RequestOptions = {}
  ): Promise<SharedAccessSignatureAuthorizationRuleListResult> {
    return this.request("POST", `${hubBase(params)}/listkeys`, params, undefined, options);
  }

  /** `GET .../IotHubs/{resourceName}/quotaMetrics` */
  iotHubResourceGetQuotaMetrics(
    params: HubScope,
    options: RequestOptions = {}
  ): Promise<IotHubQuotaMetricInfoListResult> {
    return this.request("GET", `${hubBase(params)}/quotaMetrics`, params, undefined, options);
  }

  /** `GET .../IotHubs/{resourceName}/skus` */
  iotHubResourceGetValidSkus(
    params: HubScope,
    options: RequestOptions = {}
  ): Promise<IotHubSkuDescriptionListResult> {
    return this.request("GET", `${hubBase(params)}/skus`, params, undefined, options);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
