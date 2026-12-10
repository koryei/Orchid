/**
 * Type declarations for the Azure App Service Environments SDK.
 *
 * Everything in this module is erased at build time, so it never contributes
 * to the shipped bundle.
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

/** Base shape of every Azure Resource Manager resource. */
export interface ArmResource {
  id?: string;
  kind?: string;
  name?: string;
  type?: string;
  location?: string;
  tags?: Record<string, string>;
}

/** A page of resources returned by a list operation. */
export interface ResourceCollection<T> {
  value: T[];
  nextLink?: string;
}

/** Detailed error information returned by the App Service API. */
export interface ErrorEntity {
  code?: string;
  message?: string;
  target?: string;
  details?: ErrorEntity[];
  innererror?: string;
}

/** The App Service error envelope returned for failed requests. */
export interface AppServiceErrorResponse {
  error?: ErrorEntity;
}

/** Specification for using a Virtual Network. */
export interface VirtualNetworkProfile {
  id?: string;
  name?: string;
  subnet?: string;
  type?: string;
}

/** Worker pool of an App Service Environment. */
export interface WorkerPool {
  computeMode?: "Shared" | "Dedicated" | "Dynamic";
  instanceNames?: string[];
  workerCount?: number;
  workerSize?: string;
  workerSizeId?: number;
}

/** Description of a SKU for a scalable resource. */
export interface SkuDescription {
  capabilities?: { name?: string; reason?: string; value?: string }[];
  capacity?: number;
  family?: string;
  locations?: string[];
  name?: string;
  size?: string;
  tier?: string;
}

/** Description of an App Service Environment. */
export interface AppServiceEnvironment {
  allowedMultiSizes?: string;
  allowedWorkerSizes?: string;
  apiManagementAccountId?: string;
  clusterSettings?: { name?: string; value?: string }[];
  dnsSuffix?: string;
  dynamicCacheEnabled?: boolean;
  environmentIsHealthy?: boolean;
  environmentStatus?: string;
  frontEndScaleFactor?: number;
  hasLinuxWorkers?: boolean;
  internalLoadBalancingMode?: "None" | "Web" | "Publishing";
  ipsslAddressCount?: number;
  location?: string;
  maximumNumberOfMachines?: number;
  multiRoleCount?: number;
  multiSize?: string;
  name?: string;
  provisioningState?: string;
  resourceGroup?: string;
  sslCertKeyVaultId?: string;
  sslCertKeyVaultSecretName?: string;
  status?: string;
  subscriptionId?: string;
  suspended?: boolean;
  upgradeDomains?: number;
  userWhitelistedIpRanges?: string[];
  virtualNetwork?: VirtualNetworkProfile;
  vnetName?: string;
  vnetResourceGroupName?: string;
  vnetSubnetName?: string;
  workerPools?: WorkerPool[];
}

/** App Service Environment ARM resource. */
export interface AppServiceEnvironmentResource extends ArmResource {
  properties?: AppServiceEnvironment;
}

/** ARM resource for an App Service Environment patch operation. */
export interface AppServiceEnvironmentPatchResource extends ArmResource {
  properties?: AppServiceEnvironment;
}

/** Worker pool of an App Service Environment ARM resource. */
export interface WorkerPoolResource extends ArmResource {
  properties?: WorkerPool;
  sku?: SkuDescription;
}

/** Virtual IP mapping of an App Service Environment. */
export interface VirtualIPMapping {
  inUse?: boolean;
  internalHttpPort?: number;
  internalHttpsPort?: number;
  serviceName?: string;
  virtualIP?: string;
}

/** Describes main public IP address and any extra virtual IPs. */
export interface AddressResponse extends ArmResource {
  properties?: {
    internalIpAddress?: string;
    outboundIpAddresses?: string[];
    serviceIpAddress?: string;
    vipMappings?: VirtualIPMapping[];
  };
}

/** Diagnostics for an App Service Environment. */
export interface HostingEnvironmentDiagnostics {
  diagnosticsOutput?: string;
  name?: string;
}

/** An operation on a resource. */
export interface Operation {
  createdTime?: string;
  errors?: AppServiceErrorResponse[];
  expirationTime?: string;
  geoMasterOperationId?: string;
  id?: string;
  modifiedTime?: string;
  name?: string;
  status?: "InProgress" | "Failed" | "Succeeded" | "TimedOut" | "Created";
}

/** Stamp capacity information. */
export interface StampCapacity {
  availableCapacity?: number;
  computeMode?: "Shared" | "Dedicated" | "Dynamic";
  excludeFromCapacityAllocation?: boolean;
  isApplicableForAllComputeModes?: boolean;
  isLinux?: boolean;
  name?: string;
  siteMode?: string;
  totalCapacity?: number;
  unit?: string;
  workerSize?: string;
  workerSizeId?: number;
}

/** The IP Addresses and Ports that require inbound network access. */
export interface InboundEnvironmentEndpoint {
  description?: string;
  endpoints?: string[];
  ports?: string[];
}

/** Collection of inbound environment endpoints. */
export interface InboundEnvironmentEndpointCollection {
  value: InboundEnvironmentEndpoint[];
  nextLink?: string;
}

/** Current TCP connectivity information to a single endpoint. */
export interface EndpointDetail {
  ipAddress?: string;
  isAccessible?: boolean;
  latency?: number;
  port?: number;
}

/** A domain name that a service is reached at. */
export interface EndpointDependency {
  domainName?: string;
  endpointDetails?: EndpointDetail[];
}

/** Endpoints accessed for a common purpose requiring outbound access. */
export interface OutboundEnvironmentEndpoint {
  category?: string;
  endpoints?: EndpointDependency[];
}

/** Collection of outbound environment endpoints. */
export interface OutboundEnvironmentEndpointCollection {
  value: OutboundEnvironmentEndpoint[];
  nextLink?: string;
}

/** Metrics availability and retention. */
export interface ResourceMetricAvailability {
  retention?: string;
  timeGrain?: string;
}

/** Metadata for a resource metric. */
export interface ResourceMetricDefinition extends ArmResource {
  properties?: {
    metricAvailabilities?: ResourceMetricAvailability[];
    primaryAggregationType?: string;
    properties?: Record<string, string>;
    resourceUri?: string;
    unit?: string;
  };
}

/** SKU discovery information. */
export interface SkuInfo {
  capacity?: { default?: number; maximum?: number; minimum?: number; scaleType?: string };
  resourceType?: string;
  sku?: SkuDescription;
}

/** Usage of a quota resource. */
export interface Usage extends ArmResource {
  properties?: {
    computeMode?: string;
    currentValue?: number;
    displayName?: string;
    limit?: number;
    nextResetTime?: string;
    resourceName?: string;
    siteMode?: string;
    unit?: string;
  };
}

/** Constructor options for the SDK client. */
export interface ClientOptions {
  /** API root, defaults to `https://management.azure.com`. */
  baseUrl?: string;
  /** ARM API version, defaults to `2019-08-01`. */
  apiVersion?: string;
  /** Default subscription id used by subscription-scoped operations. */
  subscriptionId?: string;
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
  signal?: AbortSignal;
}

/** Options accepted by list operations supporting paging. */
export interface PagingParams {
  subscriptionId?: string;
  skipToken?: string;
  top?: number;
}

/** Options accepted by `listUsages`. */
export interface ListUsagesParams {
  subscriptionId?: string;
  filter?: string;
  skipToken?: string;
}

/** Options accepted by `listWebApps`. */
export interface ListWebAppsParams {
  subscriptionId?: string;
  propertiesToInclude?: string;
}
