/** Public type surface of the App Service Environments SDK. */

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

/** Worker compute mode of an App Service Environment. */
export type ComputeModeOptions = "Shared" | "Dedicated" | "Dynamic";

/** Provisioning state of an App Service Environment. */
export type ProvisioningState = "Succeeded" | "Failed" | "Canceled" | "InProgress" | "Deleting";

/** Current status of an App Service Environment. */
export type HostingEnvironmentStatus = "Preparing" | "Ready" | "Scaling" | "Deleting";

/** Internal load-balancing mode of an App Service Environment. */
export type InternalLoadBalancingMode = "None" | "Web" | "Publishing";

/** Long-running operation status values. */
export type OperationStatus = "InProgress" | "Failed" | "Succeeded" | "TimedOut" | "Created";

/** A page of resources returned by Azure Resource Manager listings. */
export interface ResourceCollection<T> {
  readonly nextLink?: string;
  readonly value: readonly T[];
}

/** Azure resource envelope. */
export interface Resource {
  readonly id?: string;
  readonly kind?: string;
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** Specification for using a Virtual Network. */
export interface VirtualNetworkProfile {
  readonly id?: string;
  readonly name?: string;
  readonly subnet?: string;
  readonly type?: string;
}

/** Worker pool of an App Service Environment. */
export interface WorkerPool {
  readonly computeMode?: ComputeModeOptions;
  readonly instanceNames?: readonly string[];
  readonly workerCount?: number;
  readonly workerSize?: string;
  readonly workerSizeId?: number;
}

/** Description of a SKU for a scalable resource. */
export interface SkuDescription {
  readonly capacity?: number;
  readonly family?: string;
  readonly locations?: readonly string[];
  readonly name?: string;
  readonly size?: string;
  readonly tier?: string;
}

/** Worker pool ARM resource. */
export interface WorkerPoolResource extends Resource {
  readonly properties?: WorkerPool;
  readonly sku?: SkuDescription;
}

/** Collection of worker pools. */
export type WorkerPoolCollection = ResourceCollection<WorkerPoolResource>;

/** Description of an App Service Environment. */
export interface AppServiceEnvironmentProperties {
  readonly allowedMultiSizes?: string;
  readonly allowedWorkerSizes?: string;
  readonly apiManagementAccountId?: string;
  readonly clusterSettings?: readonly { readonly name?: string; readonly value?: string }[];
  readonly databaseEdition?: string;
  readonly databaseServiceObjective?: string;
  readonly defaultFrontEndScaleFactor?: number;
  readonly dnsSuffix?: string;
  readonly dynamicCacheEnabled?: boolean;
  readonly environmentCapacities?: readonly StampCapacity[];
  readonly environmentIsHealthy?: boolean;
  readonly environmentStatus?: string;
  readonly frontEndScaleFactor?: number;
  readonly hasLinuxWorkers?: boolean;
  readonly internalLoadBalancingMode?: InternalLoadBalancingMode;
  readonly ipsslAddressCount?: number;
  readonly lastAction?: string;
  readonly lastActionResult?: string;
  readonly location?: string;
  readonly maximumNumberOfMachines?: number;
  readonly multiRoleCount?: number;
  readonly multiSize?: string;
  readonly name?: string;
  readonly networkAccessControlList?: readonly NetworkAccessControlEntry[];
  readonly provisioningState?: ProvisioningState;
  readonly resourceGroup?: string;
  readonly sslCertKeyVaultId?: string;
  readonly sslCertKeyVaultSecretName?: string;
  readonly status?: HostingEnvironmentStatus;
  readonly subscriptionId?: string;
  readonly suspended?: boolean;
  readonly upgradeDomains?: number;
  readonly userWhitelistedIpRanges?: readonly string[];
  readonly vipMappings?: readonly VirtualIPMapping[];
  readonly virtualNetwork?: VirtualNetworkProfile;
  readonly vnetName?: string;
  readonly vnetResourceGroupName?: string;
  readonly vnetSubnetName?: string;
  readonly workerPools?: readonly WorkerPool[];
}

/** ARM resource for an App Service Environment. */
export interface AppServiceEnvironmentResource extends Resource {
  readonly properties?: AppServiceEnvironmentProperties;
}

/** Patch resource for an App Service Environment. */
export interface AppServiceEnvironmentPatchResource extends Resource {
  readonly properties?: AppServiceEnvironmentProperties;
}

/** Collection of App Service Environments. */
export type AppServiceEnvironmentCollection = ResourceCollection<AppServiceEnvironmentResource>;

/** Stamp capacity information. */
export interface StampCapacity {
  readonly availableCapacity?: number;
  readonly computeMode?: ComputeModeOptions;
  readonly excludeFromCapacityAllocation?: boolean;
  readonly isApplicableForAllComputeModes?: boolean;
  readonly isLinux?: boolean;
  readonly name?: string;
  readonly siteMode?: string;
  readonly totalCapacity?: number;
  readonly unit?: string;
  readonly workerSize?: string;
  readonly workerSizeId?: number;
}

/** Collection of stamp capacities. */
export type StampCapacityCollection = ResourceCollection<StampCapacity>;

/** Virtual IP mapping. */
export interface VirtualIPMapping {
  readonly inUse?: boolean;
  readonly internalHttpPort?: number;
  readonly internalHttpsPort?: number;
  readonly virtualIP?: string;
}

/** Describes main public IP address and any extra virtual IPs. */
export interface AddressResponse {
  readonly internalIpAddress?: string;
  readonly outboundIpAddresses?: readonly string[];
  readonly serviceIpAddress?: string;
  readonly vipMappings?: readonly VirtualIPMapping[];
}

/** Network access control entry. */
export interface NetworkAccessControlEntry {
  readonly action?: "Permit" | "Deny";
  readonly description?: string;
  readonly order?: number;
  readonly remoteSubnet?: string;
}

/** Diagnostics for an App Service Environment. */
export interface HostingEnvironmentDiagnostics {
  readonly diagnosicsOutput?: string;
  readonly name?: string;
}

/** An inbound network dependency endpoint. */
export interface InboundEnvironmentEndpoint {
  readonly description?: string;
  readonly endpoints?: readonly string[];
  readonly ports?: readonly string[];
}

/** Collection of inbound environment endpoints. */
export type InboundEnvironmentEndpointCollection = ResourceCollection<InboundEnvironmentEndpoint>;

/** Current TCP connectivity information for a single endpoint. */
export interface EndpointDetail {
  readonly ipAddress?: string;
  readonly isAccessable?: boolean;
  readonly latency?: number;
  readonly port?: number;
}

/** A domain name that a service is reached at. */
export interface EndpointDependency {
  readonly domainName?: string;
  readonly endpointDetails?: readonly EndpointDetail[];
}

/** Outbound endpoints for a common purpose. */
export interface OutboundEnvironmentEndpoint {
  readonly category?: string;
  readonly endpoints?: readonly EndpointDependency[];
}

/** Collection of outbound environment endpoints. */
export type OutboundEnvironmentEndpointCollection = ResourceCollection<OutboundEnvironmentEndpoint>;

/** Metric availability and retention. */
export interface MetricAvailabilily {
  readonly retention?: string;
  readonly timeGrain?: string;
}

/** Metadata for a metric. */
export interface MetricDefinition extends Resource {
  readonly properties?: {
    readonly displayName?: string;
    readonly metricAvailabilities?: readonly MetricAvailabilily[];
    readonly primaryAggregationType?: string;
    readonly unit?: string;
  };
}

/** Resource metric property pair. */
export interface ResourceMetricProperty {
  readonly key?: string;
  readonly value?: string;
}

/** Value of a resource metric. */
export interface ResourceMetricValue {
  readonly average?: number;
  readonly count?: number;
  readonly maximum?: number;
  readonly minimum?: number;
  readonly properties?: readonly ResourceMetricProperty[];
  readonly timestamp?: string;
  readonly total?: number;
}

/** Name of a metric for any resource. */
export interface ResourceMetricName {
  readonly localizedValue?: string;
  readonly value?: string;
}

/** Object representing a metric for any resource. */
export interface ResourceMetric {
  readonly endTime?: string;
  readonly id?: string;
  readonly metricValues?: readonly ResourceMetricValue[];
  readonly name?: ResourceMetricName;
  readonly properties?: readonly ResourceMetricProperty[];
  readonly resourceId?: string;
  readonly startTime?: string;
  readonly timeGrain?: string;
  readonly unit?: string;
}

/** Collection of metric responses. */
export type ResourceMetricCollection = ResourceCollection<ResourceMetric>;

/** SKU discovery information. */
export interface SkuInfo {
  readonly capacity?: {
    readonly default?: number;
    readonly maximum?: number;
    readonly minimum?: number;
    readonly scaleType?: string;
  };
  readonly resourceType?: string;
  readonly sku?: SkuDescription;
}

/** Collection of SKU information. */
export type SkuInfoCollection = ResourceCollection<SkuInfo>;

/** Usage of a quota resource. */
export interface Usage extends Resource {
  readonly properties?: {
    readonly computeMode?: ComputeModeOptions;
    readonly currentValue?: number;
    readonly displayName?: string;
    readonly limit?: number;
    readonly nextResetTime?: string;
    readonly resourceName?: string;
    readonly siteMode?: string;
    readonly unit?: string;
  };
}

/** Collection of usages. */
export type UsageCollection = ResourceCollection<Usage>;

/** An operation on a resource. */
export interface Operation {
  readonly createdTime?: string;
  readonly errors?: readonly ErrorEntity[];
  readonly expirationTime?: string;
  readonly geoMasterOperationId?: string;
  readonly id?: string;
  readonly modifiedTime?: string;
  readonly name?: string;
  readonly status?: OperationStatus;
}

/** Body of an error response returned from the API. */
export interface ErrorEntity {
  readonly code?: string;
  readonly extendedCode?: string;
  readonly innerErrors?: readonly ErrorEntity[];
  readonly message?: string;
  readonly messageTemplate?: string;
  readonly parameters?: readonly string[];
}

/** App Service error response. */
export interface ErrorResponse {
  readonly error?: ErrorEntity;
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
  /** Upper bound for a single backoff delay in milliseconds (default 2000). */
  maxDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
  /** Default subscription id used to fill `{subscriptionId}`. */
  subscriptionId?: string;
}

/** Per-call options. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
  readonly apiVersion?: string;
}

/** Parameters identifying one App Service Environment. */
export interface EnvironmentParams {
  readonly resourceGroupName: string;
  readonly name: string;
}
