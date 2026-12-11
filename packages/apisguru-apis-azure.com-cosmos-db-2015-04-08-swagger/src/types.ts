/** Public types of the Cosmos DB SDK: request options and ARM resource envelopes. */

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Generic ARM resource envelope. */
export interface Resource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly location?: string;
  readonly tags?: Readonly<Record<string, string>>;
}

/** Generic ARM list envelope. */
export interface ListResult<T> {
  readonly value?: readonly T[];
  readonly nextLink?: string;
}

/** Throughput resource. */
export interface Throughput extends Resource {
  readonly properties?: { readonly throughput?: number };
}

/** Throughput update parameters. */
export interface ThroughputUpdateParameters {
  readonly properties: { readonly resource: { readonly throughput: number } };
}

/** Consistency policy of a database account. */
export interface ConsistencyPolicy {
  readonly defaultConsistencyLevel: string;
  readonly maxIntervalInSeconds?: number;
  readonly maxStalenessPrefix?: number;
}

/** A region in which an account is deployed. */
export interface Location {
  readonly id?: string;
  readonly locationName?: string;
  readonly documentEndpoint?: string;
  readonly failoverPriority?: number;
  readonly isZoneRedundant?: boolean;
  readonly provisioningState?: string;
}

/** Failover policy of a region. */
export interface FailoverPolicy {
  readonly id?: string;
  readonly locationName?: string;
  readonly failoverPriority?: number;
}

/** Database account properties. */
export interface DatabaseAccountProperties {
  readonly provisioningState?: string;
  readonly documentEndpoint?: string;
  readonly databaseAccountOfferType?: string;
  readonly consistencyPolicy?: ConsistencyPolicy;
  readonly writeLocations?: readonly Location[];
  readonly readLocations?: readonly Location[];
  readonly failoverPolicies?: readonly FailoverPolicy[];
  readonly ipRangeFilter?: string;
  readonly isVirtualNetworkFilterEnabled?: boolean;
  readonly enableMultipleWriteLocations?: boolean;
  readonly enableCassandraConnector?: boolean;
  readonly capabilities?: readonly { readonly name?: string }[];
  readonly virtualNetworkRules?: readonly { readonly id?: string }[];
}

/** An Azure Cosmos DB database account. */
export interface DatabaseAccount extends Resource {
  readonly kind?: string;
  readonly properties?: DatabaseAccountProperties;
}

/** Database account create/update parameters. */
export interface DatabaseAccountCreateUpdateParameters extends Resource {
  readonly kind?: string;
  readonly properties: DatabaseAccountProperties & {
    readonly locations: readonly Location[];
    readonly databaseAccountOfferType: string;
  };
}

/** Database account patch parameters. */
export interface DatabaseAccountPatchParameters {
  readonly tags?: Readonly<Record<string, string>>;
  readonly properties?: { readonly capabilities?: readonly { readonly name?: string }[] };
}

/** Access keys of a database account. */
export interface DatabaseAccountListKeysResult {
  readonly primaryMasterKey?: string;
  readonly secondaryMasterKey?: string;
  readonly primaryReadonlyMasterKey?: string;
  readonly secondaryReadonlyMasterKey?: string;
}

/** Read-only access keys of a database account. */
export interface DatabaseAccountListReadOnlyKeysResult {
  readonly primaryReadonlyMasterKey?: string;
  readonly secondaryReadonlyMasterKey?: string;
}

/** Connection strings of a database account. */
export interface DatabaseAccountListConnectionStringsResult {
  readonly connectionStrings?: readonly { readonly connectionString?: string; readonly description?: string }[];
}

/** Key regeneration parameters. */
export interface DatabaseAccountRegenerateKeyParameters {
  readonly keyKind: "primary" | "secondary" | "primaryReadonly" | "secondaryReadonly";
}

/** Region online/offline parameters. */
export interface RegionForOnlineOffline {
  readonly region: string;
}

/** Failover policies for a failover priority change. */
export interface FailoverPolicies {
  readonly failoverPolicies: readonly FailoverPolicy[];
}

/** A metric definition. */
export interface MetricDefinition {
  readonly name?: { readonly value?: string; readonly localizedValue?: string };
  readonly unit?: string;
  readonly primaryAggregationType?: string;
  readonly resourceUri?: string;
  readonly metricAvailabilities?: readonly { readonly timeGrain?: string; readonly retention?: string }[];
}

/** Metric definitions list result. */
export interface MetricDefinitionsListResult {
  readonly value?: readonly MetricDefinition[];
}

/** A metric value point. */
export interface MetricValue {
  readonly timestamp?: string;
  readonly total?: number;
  readonly average?: number;
  readonly maximum?: number;
  readonly minimum?: number;
  readonly _count?: number;
}

/** A metric. */
export interface Metric {
  readonly startTime?: string;
  readonly endTime?: string;
  readonly timeGrain?: string;
  readonly unit?: string;
  readonly name?: { readonly value?: string; readonly localizedValue?: string };
  readonly metricValues?: readonly MetricValue[];
}

/** Metric list result. */
export interface MetricListResult {
  readonly value?: readonly Metric[];
}

/** Percentile metric value point. */
export interface PercentileMetricValue extends MetricValue {
  readonly P10?: number;
  readonly P25?: number;
  readonly P50?: number;
  readonly P75?: number;
  readonly P90?: number;
  readonly P95?: number;
  readonly P99?: number;
}

/** A percentile metric. */
export interface PercentileMetric {
  readonly startTime?: string;
  readonly endTime?: string;
  readonly timeGrain?: string;
  readonly unit?: string;
  readonly name?: { readonly value?: string; readonly localizedValue?: string };
  readonly metricValues?: readonly PercentileMetricValue[];
}

/** Percentile metric list result. */
export interface PercentileMetricListResult {
  readonly value?: readonly PercentileMetric[];
}

/** A partition metric. */
export interface PartitionMetric extends Metric {
  readonly partitionId?: string;
  readonly partitionKeyRangeId?: string;
}

/** Partition metric list result. */
export interface PartitionMetricListResult {
  readonly value?: readonly PartitionMetric[];
}

/** A usage entry. */
export interface Usage {
  readonly currentValue?: number;
  readonly limit?: number;
  readonly quotaPeriod?: string;
  readonly unit?: string;
  readonly name?: { readonly value?: string; readonly localizedValue?: string };
}

/** Usages result. */
export interface UsagesResult {
  readonly value?: readonly Usage[];
}

/** A partition usage entry. */
export interface PartitionUsage extends Usage {
  readonly partitionId?: string;
  readonly partitionKeyRangeId?: string;
}

/** Partition usages result. */
export interface PartitionUsagesResult {
  readonly value?: readonly PartitionUsage[];
}

/** An operation of the Cosmos DB resource provider. */
export interface Operation {
  readonly name?: string;
  readonly display?: {
    readonly Provider?: string;
    readonly Resource?: string;
    readonly Operation?: string;
    readonly Description?: string;
  };
}

/** Operations list result. */
export interface OperationListResult {
  readonly value?: readonly Operation[];
  readonly nextLink?: string;
}

/** Error response envelope. */
export interface ErrorResponse {
  readonly code?: string;
  readonly message?: string;
}

/** Constructor options for the SDK client. */
export interface ClientOptions {
  /** API root, defaults to `https://management.azure.com`. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2015-04-08`. */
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

/** Path parameters shared by most operations. */
export interface AccountScope {
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
  readonly accountName: string;
}

/** Path parameters for a resource below a database account. */
export interface AccountScopeWith extends AccountScope {
  readonly databaseRid?: string;
  readonly collectionRid?: string;
}
