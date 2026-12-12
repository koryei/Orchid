/**
 * Public type surface of the Azure Event Hubs management SDK: request and
 * client options, the ARM resource models of the API, and the paging helpers.
 *
 * These are pure declarations, so the module erases completely at build time.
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

/**
 * Bearer-token source. Returning a promise lets a caller plug in an OAuth
 * refresh; concurrent requests share a single in-flight refresh.
 */
export type TokenProvider = () => string | Promise<string>;

/** Base Azure resource shape. */
export interface Resource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** Azure resource with location and tags. */
export interface TrackedResource extends Resource {
  readonly location?: string;
  readonly tags?: Readonly<Record<string, string>>;
}

/** SKU of a namespace. */
export interface Sku {
  readonly capacity?: number;
  readonly name?: "Basic" | "Standard";
  readonly tier?: "Basic" | "Standard";
}

/** Properties of an Event Hubs namespace. */
export interface EHNamespaceProperties {
  readonly createdAt?: string;
  readonly isAutoInflateEnabled?: boolean;
  readonly kafkaEnabled?: boolean;
  readonly maximumThroughputUnits?: number;
  readonly metricId?: string;
  readonly provisioningState?: string;
  readonly serviceBusEndpoint?: string;
  readonly updatedAt?: string;
}

/** An Event Hubs namespace. */
export interface EHNamespace extends TrackedResource {
  readonly properties?: EHNamespaceProperties;
  readonly sku?: Sku;
}

/** A page of namespaces. */
export interface EHNamespaceListResult {
  readonly nextLink?: string;
  readonly value?: readonly EHNamespace[];
}

/** Payload of the name-availability check. */
export interface CheckNameAvailabilityParameter {
  readonly name?: string;
}

/** Why a namespace name is unavailable. */
export type UnavailableReason =
  | "None"
  | "InvalidName"
  | "SubscriptionIsDisabled"
  | "NameInUse"
  | "NameInLockdown"
  | "TooManyNamespaceInCurrentSubscription";

/** Result of the name-availability check. */
export interface CheckNameAvailabilityResult {
  readonly message?: string;
  readonly nameAvailable?: boolean;
  readonly reason?: UnavailableReason;
}

/** Namespace or Event Hub connection strings. */
export interface AccessKeys {
  readonly aliasPrimaryConnectionString?: string;
  readonly aliasSecondaryConnectionString?: string;
  readonly keyName?: string;
  readonly primaryConnectionString?: string;
  readonly primaryKey?: string;
  readonly secondaryConnectionString?: string;
  readonly secondaryKey?: string;
}

/** Access right granted by an authorization rule. */
export type AccessRight = "Manage" | "Send" | "Listen";

/** A shared-access authorization rule. */
export interface AuthorizationRule extends Resource {
  readonly properties?: { readonly rights: readonly AccessRight[] };
}

/** A page of authorization rules. */
export interface AuthorizationRuleListResult {
  readonly nextLink?: string;
  readonly value?: readonly AuthorizationRule[];
}

/** Which key the regenerate-keys call rotates. */
export type KeyType = "PrimaryKey" | "SecondaryKey";

/** Payload of the regenerate-keys call. */
export interface RegenerateAccessKeyParameters {
  readonly key?: string;
  readonly keyType: KeyType;
}

/** Properties of a disaster recovery alias. */
export interface ArmDisasterRecoveryProperties {
  readonly alternateName?: string;
  readonly partnerNamespace?: string;
  readonly pendingReplicationOperationsCount?: number;
  readonly provisioningState?: "Accepted" | "Succeeded" | "Failed";
  readonly role?: "Primary" | "PrimaryNotReplicating" | "Secondary";
}

/** A disaster recovery (Geo-DR) alias. */
export interface ArmDisasterRecovery extends Resource {
  readonly properties?: ArmDisasterRecoveryProperties;
}

/** A page of disaster recovery aliases. */
export interface ArmDisasterRecoveryListResult {
  readonly nextLink?: string;
  readonly value?: readonly ArmDisasterRecovery[];
}

/** Capture destination of an Event Hub. */
export interface Destination {
  readonly name?: string;
  readonly properties?: {
    readonly archiveNameFormat?: string;
    readonly blobContainer?: string;
    readonly storageAccountResourceId?: string;
  };
}

/** Capture configuration of an Event Hub. */
export interface CaptureDescription {
  readonly destination?: Destination;
  readonly enabled?: boolean;
  readonly encoding?: "Avro" | "AvroDeflate";
  readonly intervalInSeconds?: number;
  readonly sizeLimitInBytes?: number;
  readonly skipEmptyArchives?: boolean;
}

/** Status of an Event Hub entity. */
export type EntityStatus =
  | "Active"
  | "Disabled"
  | "Restoring"
  | "SendDisabled"
  | "ReceiveDisabled"
  | "Creating"
  | "Deleting"
  | "Renaming"
  | "Unknown";

/** Properties of an Event Hub. */
export interface EventhubProperties {
  readonly captureDescription?: CaptureDescription;
  readonly createdAt?: string;
  readonly messageRetentionInDays?: number;
  readonly partitionCount?: number;
  readonly partitionIds?: readonly string[];
  readonly status?: EntityStatus;
  readonly updatedAt?: string;
}

/** An Event Hub entity. */
export interface Eventhub extends Resource {
  readonly properties?: EventhubProperties;
}

/** A page of Event Hubs. */
export interface EventHubListResult {
  readonly nextLink?: string;
  readonly value?: readonly Eventhub[];
}

/** Properties of a consumer group. */
export interface ConsumerGroupProperties {
  readonly createdAt?: string;
  readonly updatedAt?: string;
  readonly userMetadata?: string;
}

/** A consumer group of an Event Hub. */
export interface ConsumerGroup extends Resource {
  readonly properties?: ConsumerGroupProperties;
}

/** A page of consumer groups. */
export interface ConsumerGroupListResult {
  readonly nextLink?: string;
  readonly value?: readonly ConsumerGroup[];
}

/** Messaging plan of a namespace. */
export interface MessagingPlan extends TrackedResource {
  readonly properties?: {
    readonly revision?: number;
    readonly selectedEventHubUnit?: number;
    readonly sku?: number;
    readonly updatedAt?: string;
  };
}

/** A messaging region. */
export interface MessagingRegions extends TrackedResource {
  readonly properties?: { readonly code?: string; readonly fullName?: string };
}

/** A page of messaging regions. */
export interface MessagingRegionsListResult {
  readonly nextLink?: string;
  readonly value?: readonly MessagingRegions[];
}

/** One IP filter rule of a network rule set. */
export interface NWRuleSetIpRules {
  readonly action?: "Allow";
  readonly ipMask?: string;
}

/** Virtual network subnet referenced by a network rule set. */
export interface Subnet {
  readonly id: string;
}

/** One virtual network rule of a network rule set. */
export interface NWRuleSetVirtualNetworkRules {
  readonly ignoreMissingVnetServiceEndpoint?: boolean;
  readonly subnet?: Subnet;
}

/** Network rule set of a namespace. */
export interface NetworkRuleSet extends Resource {
  readonly properties?: {
    readonly defaultAction?: "Allow" | "Deny";
    readonly ipRules?: readonly NWRuleSetIpRules[];
    readonly virtualNetworkRules?: readonly NWRuleSetVirtualNetworkRules[];
  };
}

/** A page of network rule sets. */
export interface NetworkRuleSetListResult {
  readonly nextLink?: string;
  readonly value?: readonly NetworkRuleSet[];
}

/** One Event Hub REST API operation. */
export interface Operation {
  readonly display?: {
    readonly operation?: string;
    readonly provider?: string;
    readonly resource?: string;
  };
  readonly name?: string;
}

/** A page of Event Hub REST API operations. */
export interface OperationListResult {
  readonly nextLink?: string;
  readonly value?: readonly Operation[];
}

/** Error envelope returned by the Event Hubs service. */
export interface ErrorResponse {
  readonly code?: string;
  readonly message?: string;
}

/** Constructor options for the client. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2017-04-01`. */
  apiVersion?: string;
  /** OAuth2 bearer token (or a refresh function) sent as `Authorization: Bearer <token>`. */
  token?: string | TokenProvider;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Upper bound of a single backoff sleep in milliseconds (default 30000). */
  maxDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Per-call options. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
}

/** Paging parameters of the list operations. */
export interface ListOptions {
  readonly skip?: number;
  readonly top?: number;
}
