/**
 * Public types of the Azure IoT Hub management SDK.
 *
 * Everything in this file is erased at runtime: the SDK ships only the
 * endpoint table, the request engine and the MCP catalogue.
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

/** Constructor options for the SDK client. */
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
