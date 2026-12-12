/**
 * Model types of the Azure Event Grid management API as described by the
 * OpenAPI document. They are structural: every field is optional unless the
 * document marks it required.
 */

/** A resource identifier as returned by Azure Resource Manager. */
export interface Resource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** A resource that is tracked by a region and a tag set. */
export interface TrackedResource extends Resource {
  readonly location: string;
  readonly tags?: Record<string, string>;
}

/** Provisioning states shared by Event Grid resources. */
export type ProvisioningState = "Creating" | "Updating" | "Deleting" | "Succeeded" | "Canceled" | "Failed";

/** Input schema accepted when publishing events. */
export type InputSchema = "EventGridSchema" | "CustomEventSchema" | "CloudEventSchemaV1_0";

/** Event delivery schema of an event subscription. */
export type EventDeliverySchema = "EventGridSchema" | "CustomInputSchema" | "CloudEventSchemaV1_0";

/** An inbound IP filtering rule. */
export interface InboundIpRule {
  readonly action?: "Allow";
  readonly ipMask?: string;
}

/** Properties shared by domains and topics. */
export interface EventGridResourceProperties {
  readonly allowTrafficFromAllIPs?: boolean;
  readonly endpoint?: string;
  readonly inboundIpRules?: readonly InboundIpRule[];
  readonly inputSchema?: InputSchema;
  readonly inputSchemaMapping?: Record<string, unknown>;
  readonly metricResourceId?: string;
  readonly provisioningState?: ProvisioningState;
}

/** An Event Grid domain. */
export interface Domain extends TrackedResource {
  readonly properties?: EventGridResourceProperties;
}

/** Body of `Domains_Update`. */
export interface DomainUpdateParameters {
  readonly allowTrafficFromAllIPs?: boolean;
  readonly inboundIpRules?: readonly InboundIpRule[];
  readonly tags?: Record<string, string>;
}

/** Body of `Domains_RegenerateKey`. */
export interface DomainRegenerateKeyRequest {
  readonly keyName: string;
}

/** Shared access keys of a domain. */
export interface DomainSharedAccessKeys {
  readonly key1?: string;
  readonly key2?: string;
}

/** A topic inside a domain. */
export interface DomainTopic extends Resource {
  readonly properties?: {
    readonly provisioningState?: ProvisioningState;
  };
}

/** An Event Grid topic. */
export interface Topic extends TrackedResource {
  readonly properties?: EventGridResourceProperties;
}

/** Body of `Topics_Update`. */
export interface TopicUpdateParameters {
  readonly allowTrafficFromAllIPs?: boolean;
  readonly inboundIpRules?: readonly InboundIpRule[];
  readonly tags?: Record<string, string>;
}

/** Body of `Topics_RegenerateKey`. */
export interface TopicRegenerateKeyRequest {
  readonly keyName: string;
}

/** Shared access keys of a topic. */
export interface TopicSharedAccessKeys {
  readonly key1?: string;
  readonly key2?: string;
}

/** A registered topic type. */
export interface TopicTypeInfo extends Resource {
  readonly properties?: {
    readonly description?: string;
    readonly displayName?: string;
    readonly provider?: string;
    readonly provisioningState?: ProvisioningState;
    readonly resourceRegionType?: "RegionalResource" | "GlobalResource";
    readonly sourceResourceFormat?: string;
    readonly supportedLocations?: readonly string[];
  };
}

/** An event type published by a topic type. */
export interface EventType extends Resource {
  readonly properties?: {
    readonly description?: string;
    readonly displayName?: string;
    readonly isInDefaultSet?: boolean;
    readonly schemaUrl?: string;
  };
}

/** Destination of an event subscription. */
export interface EventSubscriptionDestination {
  readonly endpointType?:
    | "WebHook"
    | "EventHub"
    | "StorageQueue"
    | "HybridConnection"
    | "ServiceBusQueue"
    | "ServiceBusTopic"
    | "AzureFunction";
  readonly properties?: Record<string, unknown>;
}

/** Dead letter destination of an event subscription. */
export interface DeadLetterDestination {
  readonly endpointType?: "StorageBlob";
  readonly properties?: Record<string, unknown>;
}

/** Filter applied to an event subscription. */
export interface EventSubscriptionFilter {
  readonly advancedFilters?: readonly Record<string, unknown>[];
  readonly includedEventTypes?: readonly string[];
  readonly isSubjectCaseSensitive?: boolean;
  readonly subjectBeginsWith?: string;
  readonly subjectEndsWith?: string;
}

/** Retry policy of an event subscription. */
export interface RetryPolicy {
  readonly eventTimeToLiveInMinutes?: number;
  readonly maxDeliveryAttempts?: number;
}

/** An Event Grid event subscription. */
export interface EventSubscription extends Resource {
  readonly properties?: {
    readonly deadLetterDestination?: DeadLetterDestination;
    readonly destination?: EventSubscriptionDestination;
    readonly eventDeliverySchema?: EventDeliverySchema;
    readonly expirationTimeUtc?: string;
    readonly filter?: EventSubscriptionFilter;
    readonly labels?: readonly string[];
    readonly provisioningState?: ProvisioningState | "AwaitingManualAction";
    readonly retryPolicy?: RetryPolicy;
    readonly topic?: string;
  };
}

/** Body of `EventSubscriptions_Update`. */
export interface EventSubscriptionUpdateParameters {
  readonly deadLetterDestination?: DeadLetterDestination;
  readonly destination?: EventSubscriptionDestination;
  readonly eventDeliverySchema?: EventDeliverySchema;
  readonly expirationTimeUtc?: string;
  readonly filter?: EventSubscriptionFilter;
  readonly labels?: readonly string[];
  readonly retryPolicy?: RetryPolicy;
}

/** Full endpoint URL of an event subscription. */
export interface EventSubscriptionFullUrl {
  readonly endpointUrl?: string;
}

/** One operation supported by the resource provider. */
export interface Operation {
  readonly display?: {
    readonly description?: string;
    readonly operation?: string;
    readonly provider?: string;
    readonly resource?: string;
  };
  readonly name?: string;
  readonly origin?: string;
  readonly properties?: Record<string, unknown>;
}

/** A paginated collection returned by a list operation. */
export interface ListResult<T> {
  readonly value?: readonly T[];
  readonly nextLink?: string;
}

/** Query parameters shared by the list operations. */
export interface ListParams {
  readonly filter?: string;
  readonly top?: number;
}

/** Per-call options. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
}

/** Constructor options for the SDK client. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value (default `2020-04-01-preview`). */
  apiVersion?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Async provider of an `Authorization` header value. */
  getAuthHeader?: () => Promise<string | undefined> | string | undefined;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;
