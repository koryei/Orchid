/**
 * Public types of the Azure IoT Hub SDK, kept separate from the request logic
 * so the hardened client stays small and auditable.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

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

/** Supplies a bearer token, possibly refreshing it asynchronously. */
export type TokenProvider = () => Promise<string>;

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
  /** Async bearer-token supplier; refreshes are single-flight to avoid races. */
  tokenProvider?: TokenProvider;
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
