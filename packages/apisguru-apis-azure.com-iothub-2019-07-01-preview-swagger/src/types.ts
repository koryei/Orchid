/** Public type surface of the Azure IoT Hub SDK. All declarations are erased at build time. */

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path parameters accepted by the templated routes. */
export type PathValue = string | number | boolean;

/** Free-form JSON object used for loosely typed resource properties. */
export type JsonObject = Record<string, unknown>;

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Display metadata of an IoT Hub REST API operation. */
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

/** Error details returned by the resource provider. */
export interface ErrorDetails {
  readonly code?: string;
  readonly message?: string;
  readonly details?: string;
  readonly httpStatusCode?: string;
}

/** Information about the SKU of the IoT hub. */
export interface IotHubSkuInfo {
  readonly name: string;
  readonly tier?: string;
  readonly capacity?: number;
}

/** Properties of an IoT hub. */
export interface IotHubProperties {
  readonly hostName?: string;
  readonly provisioningState?: string;
  readonly state?: string;
  readonly eventHubEndpoints?: Record<string, JsonObject>;
  readonly routing?: JsonObject;
  readonly cloudToDevice?: JsonObject;
  readonly messagingEndpoints?: Record<string, JsonObject>;
  readonly storageEndpoints?: Record<string, JsonObject>;
  readonly enableFileUploadNotifications?: boolean;
  readonly comments?: string;
  readonly features?: string;
  readonly locations?: readonly { readonly location?: string; readonly role?: string }[];
  readonly ipFilterRules?: readonly JsonObject[];
  readonly authorizationPolicies?: readonly SharedAccessSignatureAuthorizationRule[];
}

/** The description of the IoT hub. */
export interface IotHubDescription {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly location?: string;
  readonly tags?: Record<string, string>;
  readonly etag?: string;
  readonly sku?: IotHubSkuInfo;
  readonly properties?: IotHubProperties;
}

/** The JSON-serialized array of IotHubDescription objects with a next link. */
export interface IotHubDescriptionListResult {
  readonly value?: readonly IotHubDescription[];
  readonly nextLink?: string;
}

/** Input values for the name availability check. */
export interface OperationInputs {
  readonly name: string;
}

/** The properties indicating whether a given IoT hub name is available. */
export interface IotHubNameAvailabilityInfo {
  readonly nameAvailable?: boolean;
  readonly reason?: string;
  readonly message?: string;
}

/** User subscription quota response entry. */
export interface UserSubscriptionQuota {
  readonly id?: string;
  readonly type?: string;
  readonly unit?: string;
  readonly currentValue?: number;
  readonly limit?: number;
  readonly name?: { readonly value?: string; readonly localizedValue?: string };
}

/** JSON-serialized array of user subscription quota responses. */
export interface UserSubscriptionQuotaListResult {
  readonly value?: readonly UserSubscriptionQuota[];
  readonly nextLink?: string;
}

/** Use to provide failover region when requesting manual failover for a hub. */
export interface FailoverInput {
  readonly failoverRegion: string;
}

/** Routing message accepted by the route test operations. */
export interface RoutingMessage {
  readonly body?: string;
  readonly appProperties?: Record<string, string>;
  readonly systemProperties?: Record<string, string>;
}

/** Twin reference input parameter. */
export interface RoutingTwin {
  readonly tags?: JsonObject;
  readonly properties?: JsonObject;
}

/** Input for testing all routes. */
export interface TestAllRoutesInput {
  readonly routingSource?: string;
  readonly message?: RoutingMessage;
  readonly twin?: RoutingTwin;
}

/** Result of testing all routes. */
export interface TestAllRoutesResult {
  readonly routes?: readonly JsonObject[];
}

/** The properties of a routing rule. */
export interface RouteProperties {
  readonly name: string;
  readonly source: string;
  readonly endpointNames: readonly string[];
  readonly isEnabled: boolean;
  readonly condition?: string;
}

/** Input for testing a single route. */
export interface TestRouteInput {
  readonly route: RouteProperties;
  readonly message?: RoutingMessage;
  readonly twin?: RoutingTwin;
}

/** Result of testing one route. */
export interface TestRouteResult {
  readonly result?: string;
  readonly details?: JsonObject;
}

/** The health data for an endpoint. */
export interface EndpointHealthData {
  readonly endpointId?: string;
  readonly healthStatus?: string;
}

/** JSON-serialized array of endpoint health data objects with a next link. */
export interface EndpointHealthDataListResult {
  readonly value?: readonly EndpointHealthData[];
  readonly nextLink?: string;
}

/** The properties of an IoT hub shared access policy. */
export interface SharedAccessSignatureAuthorizationRule {
  readonly keyName: string;
  readonly primaryKey?: string;
  readonly secondaryKey?: string;
  readonly rights: string;
}

/** The list of shared access policies with a next link. */
export interface SharedAccessSignatureAuthorizationRuleListResult {
  readonly value?: readonly SharedAccessSignatureAuthorizationRule[];
  readonly nextLink?: string;
}

/** Identity registry statistics. */
export interface RegistryStatistics {
  readonly totalDeviceCount?: number;
  readonly enabledDeviceCount?: number;
  readonly disabledDeviceCount?: number;
}

/** The X509 Certificate. */
export interface CertificateDescription {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly etag?: string;
  readonly properties?: JsonObject;
}

/** The JSON-serialized array of Certificate objects. */
export interface CertificateListDescription {
  readonly value?: readonly CertificateDescription[];
}

/** The X509 Certificate including the challenge nonce. */
export interface CertificateWithNonceDescription {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly etag?: string;
  readonly properties?: JsonObject;
}

/** The JSON-serialized X509 Certificate body. */
export interface CertificateBodyDescription {
  readonly certificate?: string;
}

/** The JSON-serialized leaf certificate. */
export interface CertificateVerificationDescription {
  readonly certificate?: string;
}

/** The properties of the EventHubConsumerGroupInfo object. */
export interface EventHubConsumerGroupInfo {
  readonly etag?: string;
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: Record<string, string>;
}

/** JSON-serialized array of Event Hub-compatible consumer group names with a next link. */
export interface EventHubConsumerGroupsListResult {
  readonly value?: readonly EventHubConsumerGroupInfo[];
  readonly nextLink?: string;
}

/** Use to provide parameters when requesting an export of all devices in the hub. */
export interface ExportDevicesRequest {
  readonly exportBlobContainerUri: string;
  readonly excludeKeys: boolean;
}

/** Use to provide parameters when requesting an import of all devices in the hub. */
export interface ImportDevicesRequest {
  readonly inputBlobContainerUri: string;
  readonly outputBlobContainerUri: string;
}

/** The properties of the Job Response object. */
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

/** JSON-serialized array of JobResponse objects with a next link. */
export interface JobResponseListResult {
  readonly value?: readonly JobResponse[];
  readonly nextLink?: string;
}

/** Quota metrics properties. */
export interface IotHubQuotaMetricInfo {
  readonly name?: string;
  readonly currentValue?: number;
  readonly maxValue?: number;
}

/** JSON-serialized array of IotHubQuotaMetricInfo objects with a next link. */
export interface IotHubQuotaMetricInfoListResult {
  readonly value?: readonly IotHubQuotaMetricInfo[];
  readonly nextLink?: string;
}

/** SKU properties for an existing IoT hub. */
export interface IotHubSkuDescription {
  readonly resourceType?: string;
  readonly sku?: IotHubSkuInfo;
  readonly capacity?: JsonObject;
}

/** JSON-serialized array of IotHubSkuDescription objects with a next link. */
export interface IotHubSkuDescriptionListResult {
  readonly value?: readonly IotHubSkuDescription[];
  readonly nextLink?: string;
}

/** Constructor options for the SDK client. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter value. */
  apiVersion?: string;
  /** Bearer token sent in the `Authorization` header. */
  accessToken?: string | (() => string | Promise<string>);
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Upper bound honoured for a server `Retry-After` header (default 2000). */
  retryAfterMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Per-call options. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
  readonly apiVersion?: string;
}

/** Subscription scoped parameters. */
export interface SubscriptionParams {
  readonly subscriptionId: string;
}

/** Subscription + resource group scoped parameters. */
export interface ResourceGroupParams extends SubscriptionParams {
  readonly resourceGroupName: string;
}

/** Hub parameters addressed through `{resourceName}`. */
export interface HubParams extends ResourceGroupParams {
  readonly resourceName: string;
}

/** Hub parameters addressed through `{iotHubName}`. */
export interface NamedHubParams extends ResourceGroupParams {
  readonly iotHubName: string;
}

/** Certificate scoped parameters. */
export interface CertificateParams extends HubParams {
  readonly certificateName: string;
}

/** Shared access policy key scoped parameters. */
export interface KeyParams extends HubParams {
  readonly keyName: string;
}

/** Job scoped parameters. */
export interface JobParams extends HubParams {
  readonly jobId: string;
}

/** Event Hub-compatible endpoint scoped parameters. */
export interface EventHubEndpointParams extends HubParams {
  readonly eventHubEndpointName: string;
}

/** Consumer group scoped parameters. */
export interface ConsumerGroupParams extends EventHubEndpointParams {
  readonly consumerGroupName: string;
}
