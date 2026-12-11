/**
 * Shared TypeScript types for the Azure Time Series Insights management SDK.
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

/** Provisioning state of a resource. */
export type ProvisioningState = "Accepted" | "Creating" | "Updating" | "Succeeded" | "Failed" | "Deleting";

/** The kind of an environment. */
export type EnvironmentKind = "Standard" | "LongTerm";

/** The kind of an event source. */
export type EventSourceKind = "Microsoft.EventHub" | "Microsoft.IoTHub";

/** A role granted to a principal on an environment. */
export type AccessPolicyRole = "Reader" | "Contributor";

/** An Azure resource. */
export interface Resource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** A resource tracked by Azure Resource Manager. */
export interface TrackedResource extends Resource {
  readonly location: string;
  readonly tags?: Record<string, string>;
}

/** Properties common to all tracked resources. */
export interface ResourceProperties {
  readonly creationTime?: string;
  readonly provisioningState?: ProvisioningState;
}

/** The sku of a Time Series Insights resource. */
export interface Sku {
  readonly capacity: number;
  readonly name: "S1" | "S2" | "P1" | "L1";
}

/** One property of a time series id or partition key. */
export interface TimeSeriesIdProperty {
  readonly name?: string;
  readonly type?: "String";
}

/** Warm store configuration of an environment. */
export interface WarmStoreConfigurationProperties {
  readonly dataRetention: string;
}

/** Long-term storage configuration supplied on create/update. */
export interface LongTermStorageConfigurationInput {
  readonly accountName: string;
  readonly managementKey: string;
}

/** Long-term storage configuration returned by the service. */
export interface LongTermStorageConfigurationOutput {
  readonly accountName: string;
}

/** Mutable long-term storage configuration. */
export interface LongTermStorageConfigurationMutableProperties {
  readonly managementKey: string;
}

/** Details about an environment state. */
export interface EnvironmentStateDetails {
  readonly code?: string;
  readonly message?: string;
}

/** Ingress status of an environment. */
export interface IngressEnvironmentStatus {
  readonly state?: "Disabled" | "Ready" | "Running" | "Paused" | "Unknown";
  readonly stateDetails?: EnvironmentStateDetails;
}

/** Warm storage properties usage details. */
export interface WarmStoragePropertiesUsageStateDetails {
  readonly currentCount?: number;
  readonly maxCount?: number;
}

/** Warm storage properties usage. */
export interface WarmStoragePropertiesUsage {
  readonly state?: "Ok" | "Error" | "Unknown";
  readonly stateDetails?: WarmStoragePropertiesUsageStateDetails;
}

/** Warm storage status of an environment. */
export interface WarmStorageEnvironmentStatus {
  readonly propertiesUsage?: WarmStoragePropertiesUsage;
}

/** Status of an environment. */
export interface EnvironmentStatus {
  readonly ingress?: IngressEnvironmentStatus;
  readonly warmStorage?: WarmStorageEnvironmentStatus;
}

/** Properties of an environment. */
export interface EnvironmentResourceProperties extends ResourceProperties {
  readonly dataAccessFqdn?: string;
  readonly dataAccessId?: string;
  readonly status?: EnvironmentStatus;
}

/** Standard environment creation properties. */
export interface StandardEnvironmentCreationProperties {
  readonly dataRetentionTime: string;
  readonly partitionKeyProperties?: readonly TimeSeriesIdProperty[];
  readonly storageLimitExceededBehavior?: "PurgeOldData" | "PauseIngress";
}

/** Mutable standard environment properties. */
export interface StandardEnvironmentMutableProperties {
  readonly dataRetentionTime?: string;
  readonly partitionKeyProperties?: readonly TimeSeriesIdProperty[];
  readonly storageLimitExceededBehavior?: "PurgeOldData" | "PauseIngress";
}

/** Standard environment resource properties. */
export interface StandardEnvironmentResourceProperties
  extends StandardEnvironmentCreationProperties,
    EnvironmentResourceProperties {}

/** Long-term environment creation properties. */
export interface LongTermEnvironmentCreationProperties {
  readonly storageConfiguration: LongTermStorageConfigurationInput;
  readonly timeSeriesIdProperties: readonly TimeSeriesIdProperty[];
  readonly warmStoreConfiguration?: WarmStoreConfigurationProperties;
}

/** Mutable long-term environment properties. */
export interface LongTermEnvironmentMutableProperties {
  readonly storageConfiguration?: LongTermStorageConfigurationMutableProperties;
  readonly warmStoreConfiguration?: WarmStoreConfigurationProperties;
}

/** Long-term environment resource properties. */
export interface LongTermEnvironmentResourceProperties extends EnvironmentResourceProperties {
  readonly storageConfiguration: LongTermStorageConfigurationOutput;
  readonly timeSeriesIdProperties: readonly TimeSeriesIdProperty[];
  readonly warmStoreConfiguration?: WarmStoreConfigurationProperties;
}

/** An environment resource. */
export interface EnvironmentResource extends TrackedResource {
  readonly kind: EnvironmentKind;
  readonly sku: Sku;
  readonly properties?: StandardEnvironmentResourceProperties | LongTermEnvironmentResourceProperties;
}

/** Base environment create/update parameters. */
export interface EnvironmentCreateOrUpdateParameters {
  readonly location: string;
  readonly tags?: Record<string, string>;
  readonly kind: EnvironmentKind;
  readonly sku: Sku;
}

/** Standard environment create/update parameters. */
export interface StandardEnvironmentCreateOrUpdateParameters extends EnvironmentCreateOrUpdateParameters {
  readonly properties: StandardEnvironmentCreationProperties;
}

/** Long-term environment create/update parameters. */
export interface LongTermEnvironmentCreateOrUpdateParameters extends EnvironmentCreateOrUpdateParameters {
  readonly properties: LongTermEnvironmentCreationProperties;
}

/** Base environment update parameters. */
export interface EnvironmentUpdateParameters {
  readonly tags?: Record<string, string>;
}

/** Standard environment update parameters. */
export interface StandardEnvironmentUpdateParameters extends EnvironmentUpdateParameters {
  readonly properties?: StandardEnvironmentMutableProperties;
  readonly sku?: Sku;
}

/** Long-term environment update parameters. */
export interface LongTermEnvironmentUpdateParameters extends EnvironmentUpdateParameters {
  readonly properties?: LongTermEnvironmentMutableProperties;
}

/** The response of the List Environments operation. */
export interface EnvironmentListResponse {
  readonly value?: readonly EnvironmentResource[];
}

/** Mutable access policy properties. */
export interface AccessPolicyMutableProperties {
  readonly description?: string;
  readonly roles?: readonly AccessPolicyRole[];
}

/** Access policy resource properties. */
export interface AccessPolicyResourceProperties extends AccessPolicyMutableProperties {
  readonly principalObjectId?: string;
}

/** An access policy resource. */
export interface AccessPolicyResource extends Resource {
  readonly properties?: AccessPolicyResourceProperties;
}

/** Parameters used to create an access policy. */
export interface AccessPolicyCreateOrUpdateParameters {
  readonly properties: AccessPolicyResourceProperties;
}

/** Parameters used to update an access policy. */
export interface AccessPolicyUpdateParameters {
  readonly properties?: AccessPolicyMutableProperties;
}

/** The response of the List access policies operation. */
export interface AccessPolicyListResponse {
  readonly value?: readonly AccessPolicyResource[];
}

/** An object representing the local timestamp property. */
export interface LocalTimestamp {
  readonly format?: "Embedded" | "Iana" | "TimeSpan";
  readonly timeZoneOffset?: { readonly propertyName?: string };
}

/** Properties common to event sources. */
export interface EventSourceCommonProperties extends ResourceProperties {
  readonly timestampPropertyName?: string;
}

/** Properties of an Azure event source. */
export interface AzureEventSourceProperties extends EventSourceCommonProperties {
  readonly eventSourceResourceId: string;
}

/** Common properties of an Event Hub event source. */
export interface EventHubEventSourceCommonProperties extends AzureEventSourceProperties {
  readonly consumerGroupName: string;
  readonly eventHubName: string;
  readonly keyName: string;
  readonly serviceBusNamespace: string;
}

/** Creation properties of an Event Hub event source. */
export interface EventHubEventSourceCreationProperties extends EventHubEventSourceCommonProperties {
  readonly sharedAccessKey: string;
}

/** Resource properties of an Event Hub event source. */
export interface EventHubEventSourceResourceProperties extends EventHubEventSourceCommonProperties {}

/** Mutable Event Hub event source properties. */
export interface EventHubEventSourceMutableProperties extends EventSourceMutableProperties {
  readonly sharedAccessKey?: string;
}

/** Common properties of an IoT Hub event source. */
export interface IoTHubEventSourceCommonProperties extends AzureEventSourceProperties {
  readonly consumerGroupName: string;
  readonly iotHubName: string;
  readonly keyName: string;
}

/** Creation properties of an IoT Hub event source. */
export interface IoTHubEventSourceCreationProperties extends IoTHubEventSourceCommonProperties {
  readonly sharedAccessKey: string;
}

/** Resource properties of an IoT Hub event source. */
export interface IoTHubEventSourceResourceProperties extends IoTHubEventSourceCommonProperties {}

/** Mutable IoT Hub event source properties. */
export interface IoTHubEventSourceMutableProperties extends EventSourceMutableProperties {
  readonly sharedAccessKey?: string;
}

/** Mutable event source properties. */
export interface EventSourceMutableProperties {
  readonly localTimestamp?: LocalTimestamp;
  readonly timestampPropertyName?: string;
}

/** An event source resource. */
export interface EventSourceResource extends TrackedResource {
  readonly kind: EventSourceKind;
}

/** Base event source create/update parameters. */
export interface EventSourceCreateOrUpdateParameters {
  readonly location: string;
  readonly tags?: Record<string, string>;
  readonly kind: EventSourceKind;
}

/** Event Hub event source create/update parameters. */
export interface EventHubEventSourceCreateOrUpdateParameters extends EventSourceCreateOrUpdateParameters {
  readonly properties: EventHubEventSourceCreationProperties;
}

/** IoT Hub event source create/update parameters. */
export interface IoTHubEventSourceCreateOrUpdateParameters extends EventSourceCreateOrUpdateParameters {
  readonly properties: IoTHubEventSourceCreationProperties;
}

/** Base event source update parameters. */
export interface EventSourceUpdateParameters {
  readonly tags?: Record<string, string>;
}

/** Event Hub event source update parameters. */
export interface EventHubEventSourceUpdateParameters extends EventSourceUpdateParameters {
  readonly properties?: EventHubEventSourceMutableProperties;
}

/** IoT Hub event source update parameters. */
export interface IoTHubEventSourceUpdateParameters extends EventSourceUpdateParameters {
  readonly properties?: IoTHubEventSourceMutableProperties;
}

/** The response of the List EventSources operation. */
export interface EventSourceListResponse {
  readonly value?: readonly EventSourceResource[];
}

/** A key property of a reference data set. */
export interface ReferenceDataSetKeyProperty {
  readonly name?: string;
  readonly type?: "String" | "Double" | "Bool" | "DateTime";
}

/** Creation properties of a reference data set. */
export interface ReferenceDataSetCreationProperties {
  readonly dataStringComparisonBehavior?: "Ordinal" | "OrdinalIgnoreCase";
  readonly keyProperties: readonly ReferenceDataSetKeyProperty[];
}

/** Reference data set resource properties. */
export interface ReferenceDataSetResourceProperties
  extends ReferenceDataSetCreationProperties,
    ResourceProperties {}

/** A reference data set resource. */
export interface ReferenceDataSetResource extends TrackedResource {
  readonly properties?: ReferenceDataSetResourceProperties;
}

/** Parameters used to create a reference data set. */
export interface ReferenceDataSetCreateOrUpdateParameters {
  readonly location: string;
  readonly tags?: Record<string, string>;
  readonly properties: ReferenceDataSetCreationProperties;
}

/** Parameters used to update a reference data set. */
export interface ReferenceDataSetUpdateParameters {
  readonly tags?: Record<string, string>;
}

/** The response of the List Reference Data Sets operation. */
export interface ReferenceDataSetListResponse {
  readonly value?: readonly ReferenceDataSetResource[];
}

/** Display information for an operation. */
export interface OperationDisplay {
  readonly description?: string;
  readonly operation?: string;
  readonly provider?: string;
  readonly resource?: string;
}

/** A Time Series Insights REST API operation. */
export interface Operation {
  readonly display?: OperationDisplay;
  readonly name?: string;
}

/** Result of the request to list Time Series Insights operations. */
export interface OperationListResult {
  readonly nextLink?: string;
  readonly value?: readonly Operation[];
}

/** Describes a particular API error. */
export interface CloudErrorBody {
  readonly code?: string;
  readonly details?: readonly CloudErrorBody[];
  readonly message?: string;
  readonly target?: string;
}

/** Contains information about an API error. */
export interface CloudError {
  readonly error?: CloudErrorBody;
}

/** Constructor options for {@link OrchidClient}. */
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
  /** Upper bound for any single backoff delay in milliseconds (default 2000). */
  maxDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Per-call options. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
  readonly apiVersion?: string;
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
