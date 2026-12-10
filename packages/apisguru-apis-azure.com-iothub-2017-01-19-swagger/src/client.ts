/**
 * Zero-dependency TypeScript SDK for the Azure IoT Hub Resource Provider
 * (`apisguru-apis-azure.com-iothub-2017-01-19-swagger`).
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

/* ------------------------------------------------------------------ */
/* Model types (mirrors components.schemas of the OpenAPI document)     */
/* ------------------------------------------------------------------ */

/** The common properties of an Azure resource. */
export interface Resource {
  readonly id?: string;
  readonly location: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** The properties of the feedback queue for cloud-to-device messages. */
export interface FeedbackProperties {
  readonly lockDurationAsIso8601?: string;
  readonly maxDeliveryCount?: number;
  readonly ttlAsIso8601?: string;
}

/** The IoT hub cloud-to-device messaging properties. */
export interface CloudToDeviceProperties {
  readonly defaultTtlAsIso8601?: string;
  readonly feedback?: FeedbackProperties;
  readonly maxDeliveryCount?: number;
}

/** Error details. */
export interface ErrorDetails {
  readonly Code?: string;
  readonly Details?: string;
  readonly HttpStatusCode?: string;
  readonly Message?: string;
}

/** The properties of the EventHubConsumerGroupInfo object. */
export interface EventHubConsumerGroupInfo {
  readonly id?: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
}

/** The JSON-serialized array of Event Hub-compatible consumer group names with a next link. */
export interface EventHubConsumerGroupsListResult {
  readonly nextLink?: string;
  readonly value?: readonly string[];
}

/** The properties of the provisioned Event Hub-compatible endpoint used by the IoT hub. */
export interface EventHubProperties {
  readonly endpoint?: string;
  readonly partitionCount?: number;
  readonly partitionIds?: readonly string[];
  readonly path?: string;
  readonly retentionTimeInDays?: number;
}

/** Use to provide parameters when requesting an export of all devices in the IoT hub. */
export interface ExportDevicesRequest {
  readonly ExcludeKeys: boolean;
  readonly ExportBlobContainerUri: string;
}

/** The properties related to the fallback route based on which the IoT hub routes messages to the fallback endpoint. */
export interface FallbackRouteProperties {
  readonly condition?: string;
  readonly endpointNames: readonly string[];
  readonly isEnabled: boolean;
  readonly source: "DeviceMessages";
}

/** Use to provide parameters when requesting an import of all devices in the hub. */
export interface ImportDevicesRequest {
  readonly InputBlobContainerUri: string;
  readonly OutputBlobContainerUri: string;
}

/** The type of the scaling enabled. */
export type IotHubScaleType = "Automatic" | "Manual" | "None";

/** IoT Hub capacity information. */
export interface IotHubCapacity {
  readonly default?: number;
  readonly maximum?: number;
  readonly minimum?: number;
  readonly scaleType?: IotHubScaleType;
}

/** The name of the SKU. */
export type IotHubSku = "F1" | "S1" | "S2" | "S3";

/** The billing tier for the IoT hub. */
export type IotHubSkuTier = "Free" | "Standard";

/** Information about the SKU of the IoT hub. */
export interface IotHubSkuInfo {
  readonly capacity: number;
  readonly name: IotHubSku;
  readonly tier?: IotHubSkuTier;
}

/** The desired action for requests captured by an IP filter rule. */
export type IpFilterActionType = "Accept" | "Reject";

/** The IP filter rules for the IoT hub. */
export interface IpFilterRule {
  readonly action: IpFilterActionType;
  readonly filterName: string;
  readonly ipMask: string;
}

/** The capabilities and features enabled for the IoT hub. */
export type Capabilities = "None" | "DeviceManagement";

/** The source to which the routing rule is applied. */
export type RoutingSource = "DeviceMessages" | "TwinChangeEvents" | "DeviceLifecycleEvents" | "DeviceJobLifecycleEvents";

/** The operations monitoring level. */
export type OperationMonitoringLevel = "None" | "Error" | "Information" | "Error, Information";

/** The operations monitoring properties for the IoT hub. */
export interface OperationsMonitoringProperties {
  readonly events?: Record<string, OperationMonitoringLevel>;
}

/** The properties of a messaging endpoint used by this IoT hub. */
export interface MessagingEndpointProperties {
  readonly lockDurationAsIso8601?: string;
  readonly maxDeliveryCount?: number;
  readonly ttlAsIso8601?: string;
}

/** The properties of the Azure Storage endpoint for file upload. */
export interface StorageEndpointProperties {
  readonly connectionString: string;
  readonly containerName: string;
  readonly sasTtlAsIso8601?: string;
}

/** The permissions assigned to a shared access policy. */
export type AccessRights =
  | "RegistryRead"
  | "RegistryWrite"
  | "ServiceConnect"
  | "DeviceConnect"
  | "RegistryRead, RegistryWrite"
  | "RegistryRead, ServiceConnect"
  | "RegistryRead, DeviceConnect"
  | "RegistryWrite, ServiceConnect"
  | "RegistryWrite, DeviceConnect"
  | "ServiceConnect, DeviceConnect"
  | "RegistryRead, RegistryWrite, ServiceConnect"
  | "RegistryRead, RegistryWrite, DeviceConnect"
  | "RegistryRead, ServiceConnect, DeviceConnect"
  | "RegistryWrite, ServiceConnect, DeviceConnect"
  | "RegistryRead, RegistryWrite, ServiceConnect, DeviceConnect";

/** The properties of an IoT hub shared access policy. */
export interface SharedAccessSignatureAuthorizationRule {
  readonly keyName: string;
  readonly primaryKey?: string;
  readonly rights: AccessRights;
  readonly secondaryKey?: string;
}

/** The list of shared access policies with a next link. */
export interface SharedAccessSignatureAuthorizationRuleListResult {
  readonly nextLink?: string;
  readonly value?: readonly SharedAccessSignatureAuthorizationRule[];
}

/** The properties of a routing rule that routes messages to endpoints. */
export interface RouteProperties {
  readonly condition?: string;
  readonly endpointNames: readonly string[];
  readonly isEnabled: boolean;
  readonly name: string;
  readonly source: RoutingSource;
}

/** The properties related to an event hub endpoint. */
export interface RoutingEventHubProperties {
  readonly connectionString: string;
  readonly name: string;
  readonly resourceGroup?: string;
  readonly subscriptionId?: string;
}

/** The properties related to service bus queue endpoint types. */
export interface RoutingServiceBusQueueEndpointProperties {
  readonly connectionString: string;
  readonly name: string;
  readonly resourceGroup?: string;
  readonly subscriptionId?: string;
}

/** The properties related to service bus topic endpoint types. */
export interface RoutingServiceBusTopicEndpointProperties {
  readonly connectionString: string;
  readonly name: string;
  readonly resourceGroup?: string;
  readonly subscriptionId?: string;
}

/** The properties related to the custom endpoints to which the IoT hub routes messages. */
export interface RoutingEndpoints {
  readonly eventHubs?: readonly RoutingEventHubProperties[];
  readonly serviceBusQueues?: readonly RoutingServiceBusQueueEndpointProperties[];
  readonly serviceBusTopics?: readonly RoutingServiceBusTopicEndpointProperties[];
}

/** The routing related properties of the IoT hub. */
export interface RoutingProperties {
  readonly endpoints?: RoutingEndpoints;
  readonly fallbackRoute?: FallbackRouteProperties;
  readonly routes?: readonly RouteProperties[];
}

/** The properties of an IoT hub. */
export interface IotHubProperties {
  readonly authorizationPolicies?: readonly SharedAccessSignatureAuthorizationRule[];
  readonly cloudToDevice?: CloudToDeviceProperties;
  readonly comments?: string;
  readonly enableFileUploadNotifications?: boolean;
  readonly eventHubEndpoints?: Record<string, EventHubProperties>;
  readonly features?: Capabilities;
  readonly hostName?: string;
  readonly ipFilterRules?: readonly IpFilterRule[];
  readonly messagingEndpoints?: Record<string, MessagingEndpointProperties>;
  readonly operationsMonitoringProperties?: OperationsMonitoringProperties;
  readonly provisioningState?: string;
  readonly routing?: RoutingProperties;
  readonly storageEndpoints?: Record<string, StorageEndpointProperties>;
}

/** The description of the IoT hub. */
export interface IotHubDescription extends Resource {
  readonly etag?: string;
  readonly properties?: IotHubProperties;
  readonly resourcegroup: string;
  readonly sku: IotHubSkuInfo;
  readonly subscriptionid: string;
}

/** The JSON-serialized array of IotHubDescription objects with a next link. */
export interface IotHubDescriptionListResult {
  readonly nextLink?: string;
  readonly value?: readonly IotHubDescription[];
}

/** The reason for unavailability of an IoT hub name. */
export type IotHubNameUnavailabilityReason = "Invalid" | "AlreadyExists";

/** The properties indicating whether a given IoT hub name is available. */
export interface IotHubNameAvailabilityInfo {
  readonly message?: string;
  readonly nameAvailable?: boolean;
  readonly reason?: IotHubNameUnavailabilityReason;
}

/** Input values for the name availability check. */
export interface OperationInputs {
  readonly Name: string;
}

/** Quota metrics properties. */
export interface IotHubQuotaMetricInfo {
  readonly CurrentValue?: number;
  readonly MaxValue?: number;
  readonly Name?: string;
}

/** The JSON-serialized array of IotHubQuotaMetricInfo objects with a next link. */
export interface IotHubQuotaMetricInfoListResult {
  readonly nextLink?: string;
  readonly value?: readonly IotHubQuotaMetricInfo[];
}

/** SKU properties. */
export interface IotHubSkuDescription {
  readonly capacity: IotHubCapacity;
  readonly resourceType?: string;
  readonly sku: IotHubSkuInfo;
}

/** The JSON-serialized array of IotHubSkuDescription objects with a next link. */
export interface IotHubSkuDescriptionListResult {
  readonly nextLink?: string;
  readonly value?: readonly IotHubSkuDescription[];
}

/** The status of a long running job. */
export type JobStatus = "unknown" | "enqueued" | "running" | "completed" | "failed" | "cancelled";

/** The type of a long running job. */
export type JobType =
  | "unknown"
  | "export"
  | "import"
  | "backup"
  | "readDeviceProperties"
  | "writeDeviceProperties"
  | "updateDeviceConfiguration"
  | "rebootDevice"
  | "factoryResetDevice"
  | "firmwareUpdate";

/** The properties of the Job Response object. */
export interface JobResponse {
  readonly endTimeUtc?: string;
  readonly failureReason?: string;
  readonly jobId?: string;
  readonly parentJobId?: string;
  readonly startTimeUtc?: string;
  readonly status?: JobStatus;
  readonly statusMessage?: string;
  readonly type?: JobType;
}

/** The JSON-serialized array of JobResponse objects with a next link. */
export interface JobResponseListResult {
  readonly nextLink?: string;
  readonly value?: readonly JobResponse[];
}

/** Identity registry statistics. */
export interface RegistryStatistics {
  readonly disabledDeviceCount?: number;
  readonly enabledDeviceCount?: number;
  readonly totalDeviceCount?: number;
}

/* ------------------------------------------------------------------ */
/* Request parameter types                                             */
/* ------------------------------------------------------------------ */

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

/** Parameters accepted by every operation of this API. */
export interface ApiVersionParams {
  apiVersion?: string;
}

/** Parameters identifying an Azure subscription. */
export interface SubscriptionParams extends ApiVersionParams {
  subscriptionId: string;
}

/** Parameters identifying an IoT hub inside a resource group. */
export interface HubParams extends SubscriptionParams {
  resourceGroupName: string;
  resourceName: string;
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
const DEFAULT_API_VERSION = "2017-01-19";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const DEVICES_PREFIX = "/providers/Microsoft.Devices";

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

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Devices/IotHubs` — all IoT hubs in a subscription. */
  async iotHubResourceListBySubscription(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<IotHubDescriptionListResult> {
    return this.request<IotHubDescriptionListResult>(
      "GET",
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}${DEVICES_PREFIX}/IotHubs`,
      this.versionQuery(params),
      undefined,
      options
    );
  }

  /** `POST /subscriptions/{subscriptionId}/providers/Microsoft.Devices/checkNameAvailability` — name availability. */
  async iotHubResourceCheckNameAvailability(
    params: SubscriptionParams & { body: OperationInputs },
    options: RequestOptions = {}
  ): Promise<IotHubNameAvailabilityInfo> {
    return this.request<IotHubNameAvailabilityInfo>(
      "POST",
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}${DEVICES_PREFIX}/checkNameAvailability`,
      this.versionQuery(params),
      params.body,
      options
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs` — hubs in a resource group. */
  async iotHubResourceListByResourceGroup(
    params: SubscriptionParams & { resourceGroupName: string },
    options: RequestOptions = {}
  ): Promise<IotHubDescriptionListResult> {
    return this.request<IotHubDescriptionListResult>(
      "GET",
      this.groupPath(params),
      this.versionQuery(params),
      undefined,
      options
    );
  }

  /** `GET .../IotHubs/{resourceName}` — non-security metadata of an IoT hub. */
  async iotHubResourceGet(params: HubParams, options: RequestOptions = {}): Promise<IotHubDescription> {
    return this.request<IotHubDescription>(
      "GET",
      this.hubPath(params),
      this.versionQuery(params),
      undefined,
      options
    );
  }

  /** `PUT .../IotHubs/{resourceName}` — create or update the metadata of an IoT hub. */
  async iotHubResourceCreateOrUpdate(
    params: HubParams & { body: IotHubDescription },
    options: RequestOptions = {}
  ): Promise<IotHubDescription> {
    return this.request<IotHubDescription>(
      "PUT",
      this.hubPath(params),
      this.versionQuery(params),
      params.body,
      options
    );
  }

  /** `DELETE .../IotHubs/{resourceName}` — delete an IoT hub. */
  async iotHubResourceDelete(
    params: HubParams,
    options: RequestOptions = {}
  ): Promise<IotHubDescription | undefined> {
    return this.request<IotHubDescription | undefined>(
      "DELETE",
      this.hubPath(params),
      this.versionQuery(params),
      undefined,
      options
    );
  }

  /** `POST .../IotHubs/{resourceName}/IotHubKeys/{keyName}/listkeys` — shared access policy by name. */
  async iotHubResourceGetKeysForKeyName(
    params: HubParams & { keyName: string },
    options: RequestOptions = {}
  ): Promise<SharedAccessSignatureAuthorizationRule> {
    return this.request<SharedAccessSignatureAuthorizationRule>(
      "POST",
      `${this.hubPath(params)}/IotHubKeys/${encodeSegment(params.keyName, "keyName")}/listkeys`,
      this.versionQuery(params),
      undefined,
      options
    );
  }

  /** `GET .../IotHubs/{resourceName}/IotHubStats` — identity registry statistics. */
  async iotHubResourceGetStats(params: HubParams, options: RequestOptions = {}): Promise<RegistryStatistics> {
    return this.request<RegistryStatistics>(
      "GET",
      `${this.hubPath(params)}/IotHubStats`,
      this.versionQuery(params),
      undefined,
      options
    );
  }

  /** `GET .../eventHubEndpoints/{eventHubEndpointName}/ConsumerGroups` — consumer groups of an endpoint. */
  async iotHubResourceListEventHubConsumerGroups(
    params: HubParams & { eventHubEndpointName: string },
    options: RequestOptions = {}
  ): Promise<EventHubConsumerGroupsListResult> {
    return this.request<EventHubConsumerGroupsListResult>(
      "GET",
      this.consumerGroupsPath(params),
      this.versionQuery(params),
      undefined,
      options
    );
  }

  /** `GET .../ConsumerGroups/{name}` — one consumer group of an endpoint. */
  async iotHubResourceGetEventHubConsumerGroup(
    params: HubParams & { eventHubEndpointName: string; name: string },
    options: RequestOptions = {}
  ): Promise<EventHubConsumerGroupInfo> {
    return this.request<EventHubConsumerGroupInfo>(
      "GET",
      this.consumerGroupPath(params),
      this.versionQuery(params),
      undefined,
      options
    );
  }

  /** `PUT .../ConsumerGroups/{name}` — add a consumer group to an endpoint. */
  async iotHubResourceCreateEventHubConsumerGroup(
    params: HubParams & { eventHubEndpointName: string; name: string },
    options: RequestOptions = {}
  ): Promise<EventHubConsumerGroupInfo> {
    return this.request<EventHubConsumerGroupInfo>(
      "PUT",
      this.consumerGroupPath(params),
      this.versionQuery(params),
      undefined,
      options
    );
  }

  /** `DELETE .../ConsumerGroups/{name}` — delete a consumer group from an endpoint. */
  async iotHubResourceDeleteEventHubConsumerGroup(
    params: HubParams & { eventHubEndpointName: string; name: string },
    options: RequestOptions = {}
  ): Promise<undefined> {
    return this.request<undefined>(
      "DELETE",
      this.consumerGroupPath(params),
      this.versionQuery(params),
      undefined,
      options
    );
  }

  /** `POST .../IotHubs/{resourceName}/exportDevices` — export device identities to a blob container. */
  async iotHubResourceExportDevices(
    params: HubParams & { body: ExportDevicesRequest },
    options: RequestOptions = {}
  ): Promise<JobResponse> {
    return this.request<JobResponse>(
      "POST",
      `${this.hubPath(params)}/exportDevices`,
      this.versionQuery(params),
      params.body,
      options
    );
  }

  /** `POST .../IotHubs/{resourceName}/importDevices` — import device identities from a blob. */
  async iotHubResourceImportDevices(
    params: HubParams & { body: ImportDevicesRequest },
    options: RequestOptions = {}
  ): Promise<JobResponse> {
    return this.request<JobResponse>(
      "POST",
      `${this.hubPath(params)}/importDevices`,
      this.versionQuery(params),
      params.body,
      options
    );
  }

  /** `GET .../IotHubs/{resourceName}/jobs` — every job of an IoT hub. */
  async iotHubResourceListJobs(params: HubParams, options: RequestOptions = {}): Promise<JobResponseListResult> {
    return this.request<JobResponseListResult>(
      "GET",
      `${this.hubPath(params)}/jobs`,
      this.versionQuery(params),
      undefined,
      options
    );
  }

  /** `GET .../IotHubs/{resourceName}/jobs/{jobId}` — details of a single job. */
  async iotHubResourceGetJob(
    params: HubParams & { jobId: string },
    options: RequestOptions = {}
  ): Promise<JobResponse> {
    return this.request<JobResponse>(
      "GET",
      `${this.hubPath(params)}/jobs/${encodeSegment(params.jobId, "jobId")}`,
      this.versionQuery(params),
      undefined,
      options
    );
  }

  /** `POST .../IotHubs/{resourceName}/listkeys` — security metadata of an IoT hub. */
  async iotHubResourceListKeys(
    params: HubParams,
    options: RequestOptions = {}
  ): Promise<SharedAccessSignatureAuthorizationRuleListResult> {
    return this.request<SharedAccessSignatureAuthorizationRuleListResult>(
      "POST",
      `${this.hubPath(params)}/listkeys`,
      this.versionQuery(params),
      undefined,
      options
    );
  }

  /** `GET .../IotHubs/{resourceName}/quotaMetrics` — quota metrics of an IoT hub. */
  async iotHubResourceGetQuotaMetrics(
    params: HubParams,
    options: RequestOptions = {}
  ): Promise<IotHubQuotaMetricInfoListResult> {
    return this.request<IotHubQuotaMetricInfoListResult>(
      "GET",
      `${this.hubPath(params)}/quotaMetrics`,
      this.versionQuery(params),
      undefined,
      options
    );
  }

  /** `GET .../IotHubs/{resourceName}/skus` — valid SKUs of an IoT hub. */
  async iotHubResourceGetValidSkus(
    params: HubParams,
    options: RequestOptions = {}
  ): Promise<IotHubSkuDescriptionListResult> {
    return this.request<IotHubSkuDescriptionListResult>(
      "GET",
      `${this.hubPath(params)}/skus`,
      this.versionQuery(params),
      undefined,
      options
    );
  }

  private versionQuery(params: ApiVersionParams): Record<string, QueryValue> {
    return { "api-version": params.apiVersion ?? this.apiVersion };
  }

  private groupPath(params: SubscriptionParams & { resourceGroupName: string }): string {
    return (
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      `/resourceGroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}${DEVICES_PREFIX}/IotHubs`
    );
  }

  private hubPath(params: HubParams): string {
    return `${this.groupPath(params)}/${encodeSegment(params.resourceName, "resourceName")}`;
  }

  private consumerGroupsPath(params: HubParams & { eventHubEndpointName: string }): string {
    return (
      `${this.hubPath(params)}/eventHubEndpoints/` +
      `${encodeSegment(params.eventHubEndpointName, "eventHubEndpointName")}/ConsumerGroups`
    );
  }

  private consumerGroupPath(params: HubParams & { eventHubEndpointName: string; name: string }): string {
    return `${this.consumerGroupsPath(params)}/${encodeSegment(params.name, "name")}`;
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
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
