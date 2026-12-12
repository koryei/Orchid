/** One OpenAPI operation exposed by the Azure Event Hub management SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/**
 * Structural shape shared by every request and response payload of this API.
 * All fields are optional, so each named schema below is an alias of it.
 */
export interface Shape {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly location?: string;
  readonly tags?: Record<string, string>;
  readonly sku?: Shape;
  readonly properties?: Shape;
  readonly display?: Shape;
  readonly value?: readonly Shape[];
  readonly nextLink?: string;
  readonly enabled?: boolean;
  readonly metricId?: string;
  readonly provisioningState?: string;
  readonly serviceBusEndpoint?: string;
  readonly status?: string;
  readonly createdAt?: string;
  readonly updatedAt?: string;
  readonly capacity?: number;
  readonly tier?: string;
  readonly messageRetentionInDays?: number;
  readonly partitionCount?: number;
  readonly partitionIds?: readonly string[];
  readonly eventHubPath?: string;
  readonly userMetadata?: string;
  readonly rights?: readonly string[];
  readonly claimType?: string;
  readonly claimValue?: string;
  readonly keyName?: string;
  readonly primaryKey?: string;
  readonly secondaryKey?: string;
  readonly modifiedTime?: string;
  readonly reason?: string;
  readonly message?: string;
  readonly nameAvailable?: boolean;
  readonly provider?: string;
  readonly resource?: string;
  readonly operation?: string;
}

export type Resource = Shape;
export type TrackedResource = Shape;
export type Sku = Shape;
export type NamespaceProperties = Shape;
export type NamespaceResource = Shape;
export type NamespaceCreateOrUpdateParameters = Shape;
export type NamespaceUpdateParameter = Shape;
export type NamespaceListResult = Shape;
export type CheckNameAvailabilityParameter = Shape;
export type CheckNameAvailabilityResult = Shape;
export type Operation = Shape;
export type OperationListResult = Shape;
export type ConsumerGroupProperties = Shape;
export type ConsumerGroupResource = Shape;
export type ConsumerGroupCreateOrUpdateParameters = Shape;
export type ConsumerGroupListResult = Shape;
export type EventHubProperties = Shape;
export type EventHubResource = Shape;
export type EventHubCreateOrUpdateParameters = Shape;
export type EventHubListResult = Shape;
export type SharedAccessAuthorizationRuleProperties = Shape;
export type SharedAccessAuthorizationRulePostProperties = Shape;
export type SharedAccessAuthorizationRuleResource = Shape;
export type SharedAccessAuthorizationRulePostResource = Shape;
export type SharedAccessAuthorizationRuleCreateOrUpdateParameters = Shape;
export type SharedAccessAuthorizationRuleListResult = Shape;

export type AccessRights = string;
export type UnavailableReason = string;
export type NamespaceState = string;
export type EntityStatus = string;
export type QueryValue = string | number | boolean | null | undefined;
export type PathValue = string | number | boolean;
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;
export type Params = Record<string, PathValue>;
export type NamespaceParams = Params;
export type NamespaceRuleParams = Params;
export type EventHubParams = Params;
export type EventHubRuleParams = Params;
export type ConsumerGroupParams = Params;

/** Constructor options for the Event Hub client. */
export interface ClientOptions {
  baseUrl?: string;
  apiVersion?: string;
  accessToken?: string | (() => string | Promise<string>);
  headers?: Record<string, string>;
  timeoutMs?: number;
  maxRetries?: number;
  baseDelayMs?: number;
  fetch?: FetchLike;
}

/** Per-call options. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
  readonly apiVersion?: string;
}
