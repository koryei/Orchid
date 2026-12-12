/**
 * Public types of the Azure MySQL SDK: client options, token sources and the
 * resource shapes of the management API. Everything here is erased at build
 * time, so the bundle only carries the runtime engine.
 */

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | readonly (string | number)[] | null | undefined;

/** Path parameters for a templated endpoint. */
export type PathParams = Readonly<Record<string, string>>;

/** Per-call options. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
}

/**
 * Source of OAuth2 bearer tokens.
 *
 * Returning a fresh token whenever it is called is enough: the client
 * single-flights concurrent refreshes, so a burst of 401 responses triggers at
 * most one source invocation at a time.
 */
export type TokenProvider = () => string | Promise<string>;

/** Constructor options for the MySQL client. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2017-12-01`. */
  apiVersion?: string;
  /** OAuth2 bearer token sent as `Authorization: Bearer <token>`. */
  token?: string;
  /** Refreshing token source used on 401 and whenever `token` is absent. */
  tokenProvider?: TokenProvider;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504/401 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Upper bound for any single backoff sleep in milliseconds (default 2000). */
  maxDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Resource properties shared by every Azure resource. */
export interface ProxyResource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** Resource properties including location and tags. */
export interface TrackedResource extends ProxyResource {
  readonly location: string;
  readonly tags?: Readonly<Record<string, string>>;
}

/** Billing information related properties of a server. */
export interface Sku {
  readonly name?: string;
  readonly tier?: "Basic" | "GeneralPurpose" | "MemoryOptimized";
  readonly capacity?: number;
  readonly size?: string;
  readonly family?: string;
}

/** Storage profile properties of a server. */
export interface StorageProfile {
  readonly backupRetentionDays?: number;
  readonly geoRedundantBackup?: "Enabled" | "Disabled";
  readonly storageMB?: number;
  readonly storageAutogrow?: "Enabled" | "Disabled";
}

/** The properties of a server. */
export interface ServerProperties {
  readonly administratorLogin?: string;
  readonly earliestRestoreDate?: string;
  readonly fullyQualifiedDomainName?: string;
  readonly masterServerId?: string;
  readonly replicaCapacity?: number;
  readonly replicationRole?: string;
  readonly sslEnforcement?: "Enabled" | "Disabled";
  readonly storageProfile?: StorageProfile;
  readonly userVisibleState?: "Ready" | "Dropping" | "Disabled";
  readonly version?: "5.6" | "5.7";
}

/** Represents a server. */
export interface Server extends TrackedResource {
  readonly properties?: ServerProperties;
  readonly sku?: Sku;
}

/** The properties used to create a new server. */
export interface ServerPropertiesForCreate {
  readonly createMode: "Default" | "PointInTimeRestore" | "GeoRestore" | "Replica";
  readonly sslEnforcement?: "Enabled" | "Disabled";
  readonly storageProfile?: StorageProfile;
  readonly version?: "5.6" | "5.7";
  readonly administratorLogin?: string;
  readonly administratorLoginPassword?: string;
  readonly sourceServerId?: string;
  readonly restorePointInTime?: string;
}

/** Represents a server to be created. */
export interface ServerForCreate {
  readonly location: string;
  readonly properties: ServerPropertiesForCreate;
  readonly sku?: Sku;
  readonly tags?: Readonly<Record<string, string>>;
}

/** Parameters allowed to update for a server. */
export interface ServerUpdateParameters {
  readonly properties?: {
    readonly administratorLoginPassword?: string;
    readonly replicationRole?: string;
    readonly sslEnforcement?: "Enabled" | "Disabled";
    readonly storageProfile?: StorageProfile;
    readonly version?: "5.6" | "5.7";
  };
  readonly sku?: Sku;
  readonly tags?: Readonly<Record<string, string>>;
}

/** A list of servers. */
export interface ServerListResult {
  readonly value?: readonly Server[];
}

/** Represents a Configuration. */
export interface Configuration extends ProxyResource {
  readonly properties?: {
    readonly allowedValues?: string;
    readonly dataType?: string;
    readonly defaultValue?: string;
    readonly description?: string;
    readonly source?: string;
    readonly value?: string;
  };
}

/** A list of server configurations. */
export interface ConfigurationListResult {
  readonly value?: readonly Configuration[];
}

/** Represents a Database. */
export interface Database extends ProxyResource {
  readonly properties?: { readonly charset?: string; readonly collation?: string };
}

/** A list of databases. */
export interface DatabaseListResult {
  readonly value?: readonly Database[];
}

/** Represents a server firewall rule. */
export interface FirewallRule extends ProxyResource {
  readonly properties?: {
    readonly startIpAddress?: string;
    readonly endIpAddress?: string;
  };
}

/** A list of firewall rules. */
export interface FirewallRuleListResult {
  readonly value?: readonly FirewallRule[];
}

/** Represents a log file. */
export interface LogFile extends ProxyResource {
  readonly properties?: {
    readonly createdTime?: string;
    readonly lastModifiedTime?: string;
    readonly sizeInKB?: number;
    readonly type?: string;
    readonly url?: string;
  };
}

/** A list of log files. */
export interface LogFileListResult {
  readonly value?: readonly LogFile[];
}

/** Represents a Query Text. */
export interface QueryText extends ProxyResource {
  readonly properties?: { readonly queryId?: string; readonly queryText?: string };
}

/** A list of query texts. */
export interface QueryTextsResultList {
  readonly nextLink?: string;
  readonly value?: readonly QueryText[];
}

/** Represents a recommendation action advisor. */
export interface Advisor extends ProxyResource {
  readonly properties?: Readonly<Record<string, never>>;
}

/** A list of advisors. */
export interface AdvisorsResultList {
  readonly nextLink?: string;
  readonly value?: readonly Advisor[];
}

/** Represents a Recommendation Action. */
export interface RecommendationAction extends ProxyResource {
  readonly properties?: {
    readonly actionId?: number;
    readonly advisorName?: string;
    readonly createdTime?: string;
    readonly details?: Readonly<Record<string, string>>;
    readonly expirationTime?: string;
    readonly reason?: string;
    readonly recommendationType?: string;
    readonly sessionId?: string;
  };
}

/** A list of recommendation actions. */
export interface RecommendationActionsResultList {
  readonly nextLink?: string;
  readonly value?: readonly RecommendationAction[];
}

/** REST API operation display metadata. */
export interface OperationDisplay {
  readonly description?: string;
  readonly operation?: string;
  readonly provider?: string;
  readonly resource?: string;
}

/** REST API operation definition. */
export interface Operation {
  readonly name?: string;
  readonly display?: OperationDisplay;
  readonly origin?: "NotSpecified" | "user" | "system";
  readonly properties?: Readonly<Record<string, unknown>>;
}

/** A list of resource provider operations. */
export interface OperationListResult {
  readonly value?: readonly Operation[];
}

/** Represents a resource name availability check request. */
export interface NameAvailabilityRequest {
  readonly name: string;
  readonly type?: string;
}

/** Represents a resource name availability result. */
export interface NameAvailability {
  readonly message?: string;
  readonly nameAvailable?: boolean;
  readonly reason?: string;
}

/** Service level objective for a performance tier. */
export interface PerformanceTierServiceLevelObjectives {
  readonly edition?: string;
  readonly hardwareGeneration?: string;
  readonly id?: string;
  readonly maxBackupRetentionDays?: number;
  readonly maxStorageMB?: number;
  readonly minBackupRetentionDays?: number;
  readonly minStorageMB?: number;
  readonly vCore?: number;
}

/** Performance tier properties. */
export interface PerformanceTierProperties {
  readonly id?: string;
  readonly serviceLevelObjectives?: readonly PerformanceTierServiceLevelObjectives[];
}

/** A list of performance tiers. */
export interface PerformanceTierListResult {
  readonly value?: readonly PerformanceTierProperties[];
}

/** Recommendation action session operation status. */
export interface RecommendedActionSessionsOperationStatus {
  readonly name?: string;
  readonly startTime?: string;
  readonly status?: string;
}

/** The properties of an Azure AD server administrator. */
export interface ServerAdministratorProperties {
  readonly administratorType: "ActiveDirectory";
  readonly login: string;
  readonly sid: string;
  readonly tenantId: string;
}

/** Represents an external administrator to be created. */
export interface ServerAdministratorResource extends ProxyResource {
  readonly properties?: ServerAdministratorProperties;
}

/** The response to a list Active Directory Administrators request. */
export interface ServerAdministratorResourceListResult {
  readonly value?: readonly ServerAdministratorResource[];
}

/** Properties of a security alert policy. */
export interface SecurityAlertPolicyProperties {
  readonly disabledAlerts?: readonly string[];
  readonly emailAccountAdmins?: boolean;
  readonly emailAddresses?: readonly string[];
  readonly retentionDays?: number;
  readonly state: "Enabled" | "Disabled";
  readonly storageAccountAccessKey?: string;
  readonly storageEndpoint?: string;
}

/** A server security alert policy. */
export interface ServerSecurityAlertPolicy extends ProxyResource {
  readonly properties?: SecurityAlertPolicyProperties;
}

/** Represents a Query Statistic. */
export interface QueryStatistic extends ProxyResource {
  readonly properties?: {
    readonly aggregationFunction?: string;
    readonly databaseNames?: readonly string[];
    readonly endTime?: string;
    readonly metricDisplayName?: string;
    readonly metricName?: string;
    readonly metricValue?: number;
    readonly metricValueUnit?: string;
    readonly queryExecutionCount?: number;
    readonly queryId?: string;
    readonly startTime?: string;
  };
}

/** Input to get top query statistics. */
export interface TopQueryStatisticsInput {
  readonly properties: {
    readonly aggregationFunction: string;
    readonly aggregationWindow: string;
    readonly numberOfTopQueries: number;
    readonly observationEndTime: string;
    readonly observationStartTime: string;
    readonly observedMetric: string;
  };
}

/** A list of top query statistics. */
export interface TopQueryStatisticsResultList {
  readonly nextLink?: string;
  readonly value?: readonly QueryStatistic[];
}

/** A virtual network rule. */
export interface VirtualNetworkRule extends ProxyResource {
  readonly properties?: {
    readonly ignoreMissingVnetServiceEndpoint?: boolean;
    readonly state?: "Initializing" | "InProgress" | "Ready" | "Deleting" | "Unknown";
    readonly virtualNetworkSubnetId?: string;
  };
}

/** A list of virtual network rules. */
export interface VirtualNetworkRuleListResult {
  readonly nextLink?: string;
  readonly value?: readonly VirtualNetworkRule[];
}

/** Represents a Wait Statistic. */
export interface WaitStatistic extends ProxyResource {
  readonly properties?: {
    readonly count?: number;
    readonly databaseName?: string;
    readonly endTime?: string;
    readonly eventName?: string;
    readonly eventTypeName?: string;
    readonly queryId?: number;
    readonly startTime?: string;
    readonly totalTimeInMs?: number;
    readonly userId?: number;
  };
}

/** Input to get wait statistics. */
export interface WaitStatisticsInput {
  readonly properties: {
    readonly aggregationWindow: string;
    readonly observationEndTime: string;
    readonly observationStartTime: string;
  };
}

/** A list of wait statistics. */
export interface WaitStatisticsResultList {
  readonly nextLink?: string;
  readonly value?: readonly WaitStatistic[];
}

/** An error response from the MySQL management service. */
export interface CloudErrorBody {
  readonly code?: string;
  readonly details?: readonly CloudErrorBody[];
  readonly message?: string;
  readonly target?: string;
}

/** An error response envelope. */
export interface CloudError {
  readonly error?: CloudErrorBody;
}
