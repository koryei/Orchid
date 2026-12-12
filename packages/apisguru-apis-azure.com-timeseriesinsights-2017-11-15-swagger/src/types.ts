/**
 * Types of the Azure Time Series Insights SDK: resource models, parameters and
 * the public option bags. They are erased at build time and add nothing to the
 * shipped bundle.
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

/** Value accepted as a path parameter. */
export type PathValue = string | number | boolean;

/** Provisioning state of a Time Series Insights resource. */
export type ProvisioningState = "Accepted" | "Creating" | "Updating" | "Succeeded" | "Failed" | "Deleting";

/** Pricing tier of an environment SKU. */
export type SkuName = "S1" | "S2";

/** Behaviour when the environment capacity is exceeded. */
export type StorageLimitExceededBehavior = "PurgeOldData" | "PauseIngress";

/** Role granted to a principal on an environment. */
export type AccessPolicyRole = "Reader" | "Contributor";

/** State of the ingress pipeline of an environment. */
export type IngressState = "Disabled" | "Ready" | "Running" | "Paused" | "Unknown";

/** Kind discriminator of an event source. */
export type EventSourceKind = "Microsoft.EventHub" | "Microsoft.IoTHub";

/** Type of a reference data set key property. */
export type ReferenceDataKeyPropertyType = "String" | "Double" | "Bool" | "DateTime";

/** Key comparison behaviour of a reference data set. */
export type DataStringComparisonBehavior = "Ordinal" | "OrdinalIgnoreCase";

/** Format of the local timestamp property. */
export type LocalTimestampFormat = "Embedded" | "Iana" | "TimeSpan";

/** Time Series Insights resource envelope. */
export interface Resource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** Time Series Insights resource tracked by Azure Resource Manager. */
export interface TrackedResource extends Resource {
  readonly location: string;
  readonly tags?: Record<string, string>;
}

/** Properties shared by all tracked resources. */
export interface ResourceProperties {
  readonly creationTime?: string;
  readonly provisioningState?: ProvisioningState;
}

/** Properties required to create or update any tracked resource. */
export interface CreateOrUpdateTrackedResourceProperties {
  readonly location: string;
  readonly tags?: Record<string, string>;
}

/** The SKU determines capacity, SLA and billing rate of an environment. */
export interface Sku {
  readonly name: SkuName;
  readonly capacity: number;
}

/** One partition key property of an environment. */
export interface PartitionKeyProperty {
  readonly name?: string;
  readonly type?: "String";
}

/** Properties used to create an environment. */
export interface EnvironmentCreationProperties {
  readonly dataRetentionTime: string;
  readonly partitionKeyProperties?: readonly PartitionKeyProperty[];
  readonly storageLimitExceededBehavior?: StorageLimitExceededBehavior;
}

/** Mutable environment properties. */
export interface EnvironmentMutableProperties {
  readonly dataRetentionTime?: string;
  readonly partitionKeyProperties?: readonly PartitionKeyProperty[];
  readonly storageLimitExceededBehavior?: StorageLimitExceededBehavior;
}

/** Detail about the state an environment is in. */
export interface EnvironmentStateDetails {
  readonly code?: string;
  readonly message?: string;
}

/** Status of ingress on an environment. */
export interface IngressEnvironmentStatus {
  readonly state?: IngressState;
  readonly stateDetails?: EnvironmentStateDetails;
}

/** Status of an environment and its internal state. */
export interface EnvironmentStatus {
  readonly ingress?: IngressEnvironmentStatus;
}

/** Properties of an environment resource. */
export interface EnvironmentResourceProperties extends EnvironmentCreationProperties, ResourceProperties {
  readonly dataAccessFqdn?: string;
  readonly dataAccessId?: string;
  readonly status?: EnvironmentStatus;
}

/** An environment: a set of time-series data available for query. */
export interface EnvironmentResource extends TrackedResource {
  readonly sku?: Sku;
  readonly properties?: EnvironmentResourceProperties;
}

/** Response of the List Environments operation. */
export interface EnvironmentListResponse {
  readonly value?: readonly EnvironmentResource[];
}

/** Parameters supplied to create or update an environment. */
export interface EnvironmentCreateOrUpdateParameters extends CreateOrUpdateTrackedResourceProperties {
  readonly sku: Sku;
  readonly properties: EnvironmentCreationProperties;
}

/** Parameters supplied to update an environment. */
export interface EnvironmentUpdateParameters {
  readonly sku?: Sku;
  readonly tags?: Record<string, string>;
  readonly properties?: EnvironmentMutableProperties;
}

/** Properties of an access policy resource. */
export interface AccessPolicyResourceProperties {
  readonly description?: string;
  readonly principalObjectId?: string;
  readonly roles?: readonly AccessPolicyRole[];
}

/** Mutable access policy properties. */
export interface AccessPolicyMutableProperties {
  readonly description?: string;
  readonly roles?: readonly AccessPolicyRole[];
}

/** An access policy granting a principal access to an environment. */
export interface AccessPolicyResource extends Resource {
  readonly properties?: AccessPolicyResourceProperties;
}

/** Response of the List access policies operation. */
export interface AccessPolicyListResponse {
  readonly value?: readonly AccessPolicyResource[];
}

/** Parameters supplied to create or update an access policy. */
export interface AccessPolicyCreateOrUpdateParameters {
  readonly properties: AccessPolicyResourceProperties;
}

/** Parameters supplied to update an access policy. */
export interface AccessPolicyUpdateParameters {
  readonly properties?: AccessPolicyMutableProperties;
}

/** Offset information for a non-embedded local timestamp format. */
export interface LocalTimestampTimeZoneOffset {
  readonly propertyName?: string;
}

/** Local timestamp property of an event source. */
export interface LocalTimestamp {
  readonly format?: LocalTimestampFormat;
  readonly timeZoneOffset?: LocalTimestampTimeZoneOffset;
}

/** Mutable event source properties. */
export interface EventSourceMutableProperties {
  readonly localTimestamp?: LocalTimestamp;
  readonly timestampPropertyName?: string;
}

/** Properties common to every event source. */
export interface EventSourceCommonProperties extends ResourceProperties {
  readonly timestampPropertyName?: string;
}

/** Properties of an event source reading from an Azure broker. */
export interface AzureEventSourceProperties extends EventSourceCommonProperties {
  readonly eventSourceResourceId: string;
}

/** Common EventHub event source properties. */
export interface EventHubEventSourceCommonProperties extends AzureEventSourceProperties {
  readonly serviceBusNamespace: string;
  readonly eventHubName: string;
  readonly consumerGroupName: string;
  readonly keyName: string;
}

/** Common IoTHub event source properties. */
export interface IoTHubEventSourceCommonProperties extends AzureEventSourceProperties {
  readonly iotHubName: string;
  readonly consumerGroupName: string;
  readonly keyName: string;
}

/** EventHub creation properties. */
export interface EventHubEventSourceCreationProperties extends EventHubEventSourceCommonProperties {
  readonly sharedAccessKey: string;
}

/** IoTHub creation properties. */
export interface IoTHubEventSourceCreationProperties extends IoTHubEventSourceCommonProperties {
  readonly sharedAccessKey: string;
}

/** EventHub resource properties. */
export type EventHubEventSourceResourceProperties = EventHubEventSourceCommonProperties;

/** IoTHub resource properties. */
export type IoTHubEventSourceResourceProperties = IoTHubEventSourceCommonProperties;

/** Mutable EventHub properties. */
export interface EventHubEventSourceMutableProperties extends EventSourceMutableProperties {
  readonly sharedAccessKey?: string;
}

/** Mutable IoTHub properties. */
export interface IoTHubEventSourceMutableProperties extends EventSourceMutableProperties {
  readonly sharedAccessKey?: string;
}

/** An event source resource. */
export interface EventSourceResource extends TrackedResource {
  readonly kind: EventSourceKind;
}

/** An event source fed by an Azure EventHub. */
export interface EventHubEventSourceResource extends EventSourceResource {
  readonly properties: EventHubEventSourceResourceProperties;
}

/** An event source fed by an Azure IoTHub. */
export interface IoTHubEventSourceResource extends EventSourceResource {
  readonly properties: IoTHubEventSourceResourceProperties;
}

/** Response of the List EventSources operation. */
export interface EventSourceListResponse {
  readonly value?: readonly EventSourceResource[];
}

/** Parameters supplied to create or update an event source. */
export interface EventSourceCreateOrUpdateParameters extends CreateOrUpdateTrackedResourceProperties {
  readonly kind: EventSourceKind;
}

/** Create or update payload of an EventHub event source. */
export interface EventHubEventSourceCreateOrUpdateParameters extends EventSourceCreateOrUpdateParameters {
  readonly properties: EventHubEventSourceCreationProperties;
}

/** Create or update payload of an IoTHub event source. */
export interface IoTHubEventSourceCreateOrUpdateParameters extends EventSourceCreateOrUpdateParameters {
  readonly properties: IoTHubEventSourceCreationProperties;
}

/** Parameters supplied to update an event source. */
export interface EventSourceUpdateParameters {
  readonly tags?: Record<string, string>;
}

/** Update payload of an EventHub event source. */
export interface EventHubEventSourceUpdateParameters extends EventSourceUpdateParameters {
  readonly properties?: EventHubEventSourceMutableProperties;
}

/** Update payload of an IoTHub event source. */
export interface IoTHubEventSourceUpdateParameters extends EventSourceUpdateParameters {
  readonly properties?: IoTHubEventSourceMutableProperties;
}

/** One key property of a reference data set. */
export interface ReferenceDataSetKeyProperty {
  readonly name?: string;
  readonly type?: ReferenceDataKeyPropertyType;
}

/** Properties used to create a reference data set. */
export interface ReferenceDataSetCreationProperties {
  readonly dataStringComparisonBehavior?: DataStringComparisonBehavior;
  readonly keyProperties: readonly ReferenceDataSetKeyProperty[];
}

/** Properties of a reference data set resource. */
export type ReferenceDataSetResourceProperties = ReferenceDataSetCreationProperties & ResourceProperties;

/** A reference data set providing metadata joined with events. */
export interface ReferenceDataSetResource extends TrackedResource {
  readonly properties?: ReferenceDataSetResourceProperties;
}

/** Response of the List Reference Data Sets operation. */
export interface ReferenceDataSetListResponse {
  readonly value?: readonly ReferenceDataSetResource[];
}

/** Parameters supplied to create or update a reference data set. */
export interface ReferenceDataSetCreateOrUpdateParameters extends CreateOrUpdateTrackedResourceProperties {
  readonly properties: ReferenceDataSetCreationProperties;
}

/** Parameters supplied to update a reference data set. */
export interface ReferenceDataSetUpdateParameters {
  readonly tags?: Record<string, string>;
}

/** Localized display information for an operation. */
export interface OperationDisplay {
  readonly description?: string;
  readonly operation?: string;
  readonly provider?: string;
  readonly resource?: string;
}

/** A Time Series Insights REST API operation. */
export interface Operation {
  readonly name?: string;
  readonly display?: OperationDisplay;
}

/** Result of a request listing Time Series Insights operations. */
export interface OperationListResult {
  readonly value?: readonly Operation[];
  readonly nextLink?: string;
}

/** A particular API error with an error code and a message. */
export interface CloudErrorBody {
  readonly code?: string;
  readonly message?: string;
  readonly target?: string;
  readonly details?: readonly CloudErrorBody[];
}

/** Information about an API error. */
export interface CloudError {
  readonly error?: CloudErrorBody;
}

/** Parameters identifying one environment. */
export interface EnvironmentParams {
  readonly resourceGroupName: string;
  readonly environmentName: string;
}

/** Parameters identifying one access policy. */
export interface AccessPolicyParams extends EnvironmentParams {
  readonly accessPolicyName: string;
}

/** Parameters identifying one event source. */
export interface EventSourceParams extends EnvironmentParams {
  readonly eventSourceName: string;
}

/** Parameters identifying one reference data set. */
export interface ReferenceDataSetParams extends EnvironmentParams {
  readonly referenceDataSetName: string;
}

/** Constructor options for `OrchidClient`. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default subscription id used when a call omits it. */
  subscriptionId?: string;
  /** Default `api-version` query parameter value. */
  apiVersion?: string;
  /** Bearer token, or an async provider refreshed on demand. */
  accessToken?: string | (() => string | Promise<string>);
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 408/429/5xx and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Per-call options. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
  readonly apiVersion?: string;
  readonly expand?: string;
}
