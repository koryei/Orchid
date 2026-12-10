/**
 * Zero-dependency TypeScript SDK for the Azure IoT Hub resource-management API
 * (`apisguru-apis-azure.com-iothub-2016-02-03-swagger`).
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

/** A JSON primitive. */
export type JsonPrimitive = string | number | boolean | null;

/** Any JSON value. */
export type JsonValue = JsonPrimitive | JsonObject | readonly JsonValue[];

/** A JSON object with unknown-but-typed members. */
export interface JsonObject {
  readonly [key: string]: JsonValue;
}

/** Azure resource-manager error details. */
export interface ErrorDetails {
  readonly Code?: string;
  readonly Details?: string;
  readonly HttpStatusCode?: string;
  readonly Message?: string;
}

/** The common properties of an Azure resource. */
export interface Resource {
  readonly id?: string;
  readonly location: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** Information about the SKU of the IoT hub. */
export interface IotHubSkuInfo {
  readonly capacity: number;
  readonly name: "F1" | "S1" | "S2" | "S3";
  readonly tier?: "Free" | "Standard";
}

/** IoT Hub capacity information. */
export interface IotHubCapacity {
  readonly default?: number;
  readonly maximum?: number;
  readonly minimum?: number;
  readonly scaleType?: "Automatic" | "Manual" | "None";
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

/** The properties of an IoT hub shared access policy. */
export interface SharedAccessSignatureAuthorizationRule {
  readonly keyName: string;
  readonly primaryKey?: string;
  readonly rights: string;
  readonly secondaryKey?: string;
}

/** The list of shared access policies with a next link. */
export interface SharedAccessSignatureAuthorizationRuleListResult {
  readonly nextLink?: string;
  readonly value?: readonly SharedAccessSignatureAuthorizationRule[];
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

/** Identity registry statistics. */
export interface RegistryStatistics {
  readonly disabledDeviceCount?: number;
  readonly enabledDeviceCount?: number;
  readonly totalDeviceCount?: number;
}

/** The properties of the Job Response object. */
export interface JobResponse {
  readonly endTimeUtc?: string;
  readonly failureReason?: string;
  readonly jobId?: string;
  readonly parentJobId?: string;
  readonly startTimeUtc?: string;
  readonly status?: string;
  readonly statusMessage?: string;
  readonly type?: string;
}

/** The JSON-serialized array of JobResponse objects with a next link. */
export interface JobResponseListResult {
  readonly nextLink?: string;
  readonly value?: readonly JobResponse[];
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

/** The properties of the provisioned Event Hub-compatible endpoint used by the IoT hub. */
export interface EventHubProperties {
  readonly endpoint?: string;
  readonly partitionCount?: number;
  readonly partitionIds?: readonly string[];
  readonly path?: string;
  readonly retentionTimeInDays?: number;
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

/** The properties of the messaging endpoints used by this IoT hub. */
export interface MessagingEndpointProperties {
  readonly lockDurationAsIso8601?: string;
  readonly maxDeliveryCount?: number;
  readonly ttlAsIso8601?: string;
}

/** The operations monitoring properties for the IoT hub. */
export interface OperationsMonitoringProperties {
  readonly events?: Record<string, string>;
}

/** The properties of the Azure Storage endpoint for file upload. */
export interface StorageEndpointProperties {
  readonly connectionString: string;
  readonly containerName: string;
  readonly sasTtlAsIso8601?: string;
}

/** The IP filter rules for the IoT hub. */
export interface IpFilterRule {
  readonly action: "Accept" | "Reject";
  readonly filterName: string;
  readonly ipMask: string;
}

/** The properties of an IoT hub. */
export interface IotHubProperties {
  readonly authorizationPolicies?: readonly SharedAccessSignatureAuthorizationRule[];
  readonly cloudToDevice?: CloudToDeviceProperties;
  readonly comments?: string;
  readonly enableFileUploadNotifications?: boolean;
  readonly eventHubEndpoints?: Record<string, EventHubProperties>;
  readonly features?: "None" | "DeviceManagement";
  readonly hostName?: string;
  readonly ipFilterRules?: readonly IpFilterRule[];
  readonly messagingEndpoints?: Record<string, MessagingEndpointProperties>;
  readonly operationsMonitoringProperties?: OperationsMonitoringProperties;
  readonly provisioningState?: string;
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

/** The properties indicating whether a given IoT hub name is available. */
export interface IotHubNameAvailabilityInfo {
  readonly message?: string;
  readonly nameAvailable?: boolean;
  readonly reason?: "Invalid" | "AlreadyExists";
}

/** Input values. */
export interface OperationInputs {
  readonly Name: string;
}

/** Use to provide parameters when requesting an export of all devices in the IoT hub. */
export interface ExportDevicesRequest {
  readonly ExcludeKeys: boolean;
  readonly ExportBlobContainerUri: string;
}

/** Use to provide parameters when requesting an import of all devices in the hub. */
export interface ImportDevicesRequest {
  readonly InputBlobContainerUri: string;
  readonly OutputBlobContainerUri: string;
}

/** Constructor options for {@link IotHubClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter (defaults to the spec version). */
  apiVersion?: string;
  /** Default subscription identifier used when a call omits it. */
  subscriptionId?: string;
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

/** Parameters shared by every operation. */
export interface CommonParams {
  /** Overrides the client `subscriptionId`. */
  subscriptionId?: string;
  /** Overrides the client `api-version`. */
  apiVersion?: string;
  /** Aborts the in-flight request. */
  signal?: AbortSignal;
}

/** Parameters addressing a single IoT hub. */
export interface HubParams extends CommonParams {
  /** The name of the resource group that contains the IoT hub. */
  resourceGroupName: string;
  /** The name of the IoT hub. */
  resourceName: string;
}

/** Parameters addressing a consumer group of an Event Hub-compatible endpoint. */
export interface ConsumerGroupParams extends HubParams {
  /** The name of the Event Hub-compatible endpoint. */
  eventHubEndpointName: string;
  /** The name of the consumer group. */
  name: string;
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
const DEFAULT_API_VERSION = "2016-02-03";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const HUB_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs/{resourceName}";
const CONSUMER_GROUP_PATH = `${HUB_PATH}/eventHubEndpoints/{eventHubEndpointName}/ConsumerGroups/{name}`;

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

function fillPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{([^}]+)\}/g, (_match: string, name: string) => {
    const value = params[name];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${name}`);
    }
    return encodeSegment(value, name);
  });
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function decode<T>(text: string): T {
  if (text.length === 0) {
    return undefined as T;
  }
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new ApiError("Malformed JSON response", 200, text);
  }
}

/**
 * Typed client for the Azure IoT Hub resource-management API.
 *
 * @example
 * const client = new IotHubClient({ subscriptionId, accessToken });
 * const hubs = await client.listBySubscription();
 */
export class IotHubClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly subscriptionId: string | undefined;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.subscriptionId = options.subscriptionId;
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

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Devices/IotHubs` */
  async listBySubscription(params: CommonParams = {}): Promise<IotHubDescriptionListResult> {
    return this.request<IotHubDescriptionListResult>(
      "GET",
      "/subscriptions/{subscriptionId}/providers/Microsoft.Devices/IotHubs",
      { subscriptionId: this.subscription(params) },
      this.query(params),
      undefined,
      params.signal
    );
  }

  /** `POST /subscriptions/{subscriptionId}/providers/Microsoft.Devices/checkNameAvailability` */
  async checkNameAvailability(
    body: OperationInputs,
    params: CommonParams = {}
  ): Promise<IotHubNameAvailabilityInfo> {
    return this.request<IotHubNameAvailabilityInfo>(
      "POST",
      "/subscriptions/{subscriptionId}/providers/Microsoft.Devices/checkNameAvailability",
      { subscriptionId: this.subscription(params) },
      this.query(params),
      body,
      params.signal
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs` */
  async listByResourceGroup(
    params: CommonParams & { resourceGroupName: string }
  ): Promise<IotHubDescriptionListResult> {
    return this.request<IotHubDescriptionListResult>(
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Devices/IotHubs",
      { subscriptionId: this.subscription(params), resourceGroupName: params.resourceGroupName },
      this.query(params),
      undefined,
      params.signal
    );
  }

  /** `GET .../IotHubs/{resourceName}` */
  async get(params: HubParams): Promise<IotHubDescription> {
    return this.request<IotHubDescription>(
      "GET",
      HUB_PATH,
      this.hubPath(params),
      this.query(params),
      undefined,
      params.signal
    );
  }

  /** `PUT .../IotHubs/{resourceName}` */
  async createOrUpdate(body: IotHubDescription, params: HubParams): Promise<IotHubDescription> {
    return this.request<IotHubDescription>(
      "PUT",
      HUB_PATH,
      this.hubPath(params),
      this.query(params),
      body,
      params.signal
    );
  }

  /** `DELETE .../IotHubs/{resourceName}` */
  async delete(params: HubParams): Promise<IotHubDescription | undefined> {
    return this.request<IotHubDescription | undefined>(
      "DELETE",
      HUB_PATH,
      this.hubPath(params),
      this.query(params),
      undefined,
      params.signal
    );
  }

  /** `POST .../IotHubs/{resourceName}/IotHubKeys/{keyName}/listkeys` */
  async getKeysForKeyName(params: HubParams & { keyName: string }): Promise<SharedAccessSignatureAuthorizationRule> {
    return this.request<SharedAccessSignatureAuthorizationRule>(
      "POST",
      `${HUB_PATH}/IotHubKeys/{keyName}/listkeys`,
      { ...this.hubPath(params), keyName: params.keyName },
      this.query(params),
      undefined,
      params.signal
    );
  }

  /** `POST .../IotHubs/{resourceName}/listkeys` */
  async listKeys(params: HubParams): Promise<SharedAccessSignatureAuthorizationRuleListResult> {
    return this.request<SharedAccessSignatureAuthorizationRuleListResult>(
      "POST",
      `${HUB_PATH}/listkeys`,
      this.hubPath(params),
      this.query(params),
      undefined,
      params.signal
    );
  }

  /** `GET .../IotHubs/{resourceName}/IotHubStats` */
  async getStats(params: HubParams): Promise<RegistryStatistics> {
    return this.request<RegistryStatistics>(
      "GET",
      `${HUB_PATH}/IotHubStats`,
      this.hubPath(params),
      this.query(params),
      undefined,
      params.signal
    );
  }

  /** `GET .../IotHubs/{resourceName}/quotaMetrics` */
  async getQuotaMetrics(params: HubParams): Promise<IotHubQuotaMetricInfoListResult> {
    return this.request<IotHubQuotaMetricInfoListResult>(
      "GET",
      `${HUB_PATH}/quotaMetrics`,
      this.hubPath(params),
      this.query(params),
      undefined,
      params.signal
    );
  }

  /** `GET .../IotHubs/{resourceName}/skus` */
  async getValidSkus(params: HubParams): Promise<IotHubSkuDescriptionListResult> {
    return this.request<IotHubSkuDescriptionListResult>(
      "GET",
      `${HUB_PATH}/skus`,
      this.hubPath(params),
      this.query(params),
      undefined,
      params.signal
    );
  }

  /** `GET .../IotHubs/{resourceName}/jobs` */
  async listJobs(params: HubParams): Promise<JobResponseListResult> {
    return this.request<JobResponseListResult>(
      "GET",
      `${HUB_PATH}/jobs`,
      this.hubPath(params),
      this.query(params),
      undefined,
      params.signal
    );
  }

  /** `GET .../IotHubs/{resourceName}/jobs/{jobId}` */
  async getJob(params: HubParams & { jobId: string }): Promise<JobResponse> {
    return this.request<JobResponse>(
      "GET",
      `${HUB_PATH}/jobs/{jobId}`,
      { ...this.hubPath(params), jobId: params.jobId },
      this.query(params),
      undefined,
      params.signal
    );
  }

  /** `POST .../IotHubs/{resourceName}/exportDevices` */
  async exportDevices(body: ExportDevicesRequest, params: HubParams): Promise<JobResponse> {
    return this.request<JobResponse>(
      "POST",
      `${HUB_PATH}/exportDevices`,
      this.hubPath(params),
      this.query(params),
      body,
      params.signal
    );
  }

  /** `POST .../IotHubs/{resourceName}/importDevices` */
  async importDevices(body: ImportDevicesRequest, params: HubParams): Promise<JobResponse> {
    return this.request<JobResponse>(
      "POST",
      `${HUB_PATH}/importDevices`,
      this.hubPath(params),
      this.query(params),
      body,
      params.signal
    );
  }

  /** `GET .../IotHubs/{resourceName}/eventHubEndpoints/{eventHubEndpointName}/ConsumerGroups` */
  async listEventHubConsumerGroups(
    params: HubParams & { eventHubEndpointName: string }
  ): Promise<EventHubConsumerGroupsListResult> {
    return this.request<EventHubConsumerGroupsListResult>(
      "GET",
      `${HUB_PATH}/eventHubEndpoints/{eventHubEndpointName}/ConsumerGroups`,
      { ...this.hubPath(params), eventHubEndpointName: params.eventHubEndpointName },
      this.query(params),
      undefined,
      params.signal
    );
  }

  /** `GET .../ConsumerGroups/{name}` */
  async getEventHubConsumerGroup(params: ConsumerGroupParams): Promise<EventHubConsumerGroupInfo> {
    return this.request<EventHubConsumerGroupInfo>(
      "GET",
      CONSUMER_GROUP_PATH,
      this.consumerGroupPath(params),
      this.query(params),
      undefined,
      params.signal
    );
  }

  /** `PUT .../ConsumerGroups/{name}` */
  async createEventHubConsumerGroup(params: ConsumerGroupParams): Promise<EventHubConsumerGroupInfo> {
    return this.request<EventHubConsumerGroupInfo>(
      "PUT",
      CONSUMER_GROUP_PATH,
      this.consumerGroupPath(params),
      this.query(params),
      undefined,
      params.signal
    );
  }

  /** `DELETE .../ConsumerGroups/{name}` */
  async deleteEventHubConsumerGroup(params: ConsumerGroupParams): Promise<void> {
    await this.request<undefined>(
      "DELETE",
      CONSUMER_GROUP_PATH,
      this.consumerGroupPath(params),
      this.query(params),
      undefined,
      params.signal
    );
  }

  private subscription(params: CommonParams): string {
    const value = params.subscriptionId ?? this.subscriptionId;
    if (value === undefined || value.length === 0) {
      throw new Error("Missing required path parameter: subscriptionId");
    }
    return value;
  }

  private hubPath(params: HubParams): Record<string, string> {
    return {
      subscriptionId: this.subscription(params),
      resourceGroupName: params.resourceGroupName,
      resourceName: params.resourceName,
    };
  }

  private consumerGroupPath(params: ConsumerGroupParams): Record<string, string> {
    return {
      ...this.hubPath(params),
      eventHubEndpointName: params.eventHubEndpointName,
      name: params.name,
    };
  }

  private query(params: CommonParams): Record<string, QueryValue> {
    return { "api-version": params.apiVersion ?? this.apiVersion };
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, string>,
    query: Record<string, QueryValue>,
    body: unknown,
    signal: AbortSignal | undefined
  ): Promise<T> {
    const path = fillPath(pathTemplate, pathParams);
    const url = this.buildUrl(path, query);

    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      signal?.addEventListener("abort", forwardAbort, { once: true });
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
        if (response.ok) {
          return decode<T>(await response.text());
        }
        const text = await response.text();
        let parsed: unknown = text;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text) as unknown;
          } catch {
            parsed = text;
          }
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
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        signal?.removeEventListener("abort", forwardAbort);
      }
    }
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
