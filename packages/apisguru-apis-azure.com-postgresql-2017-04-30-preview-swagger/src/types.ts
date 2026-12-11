/** Shared type definitions for the Azure Database for PostgreSQL SDK. */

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

/** Path and query parameters resolved by the generic request builder. */
export type Params = { readonly [key: string]: string | undefined };

/** Enable ssl enforcement or not when connect to server. */
export type SslEnforcement = "Enabled" | "Disabled";

/** The version of a server. */
export type ServerVersion = "9.5" | "9.6";

/** The tier of the particular SKU. */
export type SkuTier = "Basic" | "Standard";

/** A state of a server that is visible to user. */
export type ServerState = "Ready" | "Dropping" | "Disabled";

/** The mode to create a new server. */
export type CreateMode = "Default" | "PointInTimeRestore";

/** Resource properties shared by all ARM proxy resources. */
export interface ProxyResource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** Resource properties including location and tags. */
export interface TrackedResource extends ProxyResource {
  readonly location: string;
  readonly tags?: Record<string, string>;
}

/** Billing information related properties of a server. */
export interface Sku {
  readonly capacity?: number;
  readonly family?: string;
  readonly name?: string;
  readonly size?: string;
  readonly tier?: SkuTier;
}

/** The properties of a server. */
export interface ServerProperties {
  readonly administratorLogin?: string;
  readonly fullyQualifiedDomainName?: string;
  readonly sslEnforcement?: SslEnforcement;
  readonly storageMB?: number;
  readonly userVisibleState?: ServerState;
  readonly version?: ServerVersion;
}

/** Represents a server. */
export interface Server extends TrackedResource {
  readonly properties?: ServerProperties;
  readonly sku?: Sku;
}

/** The properties used to create a new server. */
export interface ServerPropertiesForCreate {
  readonly createMode: CreateMode;
  readonly sslEnforcement?: SslEnforcement;
  readonly storageMB?: number;
  readonly version?: ServerVersion;
  readonly administratorLogin?: string;
  readonly administratorLoginPassword?: string;
  readonly sourceServerId?: string;
  readonly restorePointInTime?: string;
}

/** The properties used to create a new server with the default mode. */
export interface ServerPropertiesForDefaultCreate extends ServerPropertiesForCreate {
  readonly createMode: "Default";
  readonly administratorLogin: string;
  readonly administratorLoginPassword: string;
}

/** The properties to create a new server by restoring from a backup. */
export interface ServerPropertiesForRestore extends ServerPropertiesForCreate {
  readonly createMode: "PointInTimeRestore";
  readonly restorePointInTime: string;
  readonly sourceServerId: string;
}

/** Represents a server to be created. */
export interface ServerForCreate {
  readonly location: string;
  readonly properties: ServerPropertiesForCreate;
  readonly sku?: Sku;
  readonly tags?: Record<string, string>;
}

/** The properties that can be updated for a server. */
export interface ServerUpdateProperties {
  readonly administratorLoginPassword?: string;
  readonly sslEnforcement?: SslEnforcement;
  readonly storageMB?: number;
  readonly version?: ServerVersion;
}

/** Parameters allowed to update for a server. */
export interface ServerUpdateParameters {
  readonly properties?: ServerUpdateProperties;
  readonly sku?: Sku;
  readonly tags?: Record<string, string>;
}

/** A list of servers. */
export interface ServerListResult {
  readonly value?: readonly Server[];
}

/** The properties of a configuration. */
export interface ConfigurationProperties {
  readonly allowedValues?: string;
  readonly dataType?: string;
  readonly defaultValue?: string;
  readonly description?: string;
  readonly source?: string;
  readonly value?: string;
}

/** Represents a Configuration. */
export interface Configuration extends ProxyResource {
  readonly properties?: ConfigurationProperties;
}

/** A list of server configurations. */
export interface ConfigurationListResult {
  readonly value?: readonly Configuration[];
}

/** The properties of a database. */
export interface DatabaseProperties {
  readonly charset?: string;
  readonly collation?: string;
}

/** Represents a Database. */
export interface Database extends ProxyResource {
  readonly properties?: DatabaseProperties;
}

/** A list of databases. */
export interface DatabaseListResult {
  readonly value?: readonly Database[];
}

/** The properties of a server firewall rule. */
export interface FirewallRuleProperties {
  readonly endIpAddress: string;
  readonly startIpAddress: string;
}

/** Represents a server firewall rule. */
export interface FirewallRule extends ProxyResource {
  readonly properties: FirewallRuleProperties;
}

/** A list of firewall rules. */
export interface FirewallRuleListResult {
  readonly value?: readonly FirewallRule[];
}

/** The properties of a log file. */
export interface LogFileProperties {
  readonly createdTime?: string;
  readonly lastModifiedTime?: string;
  readonly name?: string;
  readonly sizeInKB?: number;
  readonly type?: string;
  readonly url?: string;
}

/** Represents a log file. */
export interface LogFile extends ProxyResource {
  readonly properties?: LogFileProperties;
}

/** A list of log files. */
export interface LogFileListResult {
  readonly value?: readonly LogFile[];
}

/** Represents a resource name availability. */
export interface NameAvailability {
  readonly message?: string;
  readonly nameAvailable?: boolean;
  readonly reason?: string;
}

/** Request from client to check resource name availability. */
export interface NameAvailabilityRequest {
  readonly name: string;
  readonly type?: string;
}

/** Display metadata associated with an operation. */
export interface OperationDisplay {
  readonly description?: string;
  readonly operation?: string;
  readonly provider?: string;
  readonly resource?: string;
}

/** REST API operation definition. */
export interface Operation {
  readonly display?: OperationDisplay;
  readonly name?: string;
  readonly origin?: "NotSpecified" | "user" | "system";
  readonly properties?: Record<string, unknown>;
}

/** A list of resource provider operations. */
export interface OperationListResult {
  readonly value?: readonly Operation[];
}

/** Service level objectives for a performance tier. */
export interface PerformanceTierServiceLevelObjectives {
  readonly dtu?: number;
  readonly edition?: string;
  readonly id?: string;
  readonly storageMB?: number;
}

/** Performance tier properties. */
export interface PerformanceTierProperties {
  readonly backupRetentionDays?: number;
  readonly id?: string;
  readonly serviceLevelObjectives?: readonly PerformanceTierServiceLevelObjectives[];
}

/** A list of performance tiers. */
export interface PerformanceTierListResult {
  readonly value?: readonly PerformanceTierProperties[];
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default subscription id for convenience calls. */
  subscriptionId?: string;
  /** Default `api-version` query parameter (defaults to the spec version). */
  apiVersion?: string;
  /** Bearer token sent as an `Authorization` header. */
  accessToken?: string;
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

/** Options accepted by operations without path parameters. */
export type ApiVersionParams = { apiVersion?: string };

/** Options accepted by subscription-scoped operations. */
export type SubscriptionParams = { subscriptionId: string; apiVersion?: string };

/** Options accepted by location-scoped operations. */
export type LocationParams = SubscriptionParams & { locationName: string };

/** Options accepted by resource-group-scoped operations. */
export type ResourceGroupParams = SubscriptionParams & { resourceGroupName: string };

/** Options accepted by server-scoped operations. */
export type ServerParams = ResourceGroupParams & { serverName: string };

/** Options accepted by configuration-scoped operations. */
export type ConfigurationParams = ServerParams & { configurationName: string };

/** Options accepted by database-scoped operations. */
export type DatabaseParams = ServerParams & { databaseName: string };

/** Options accepted by firewall-rule-scoped operations. */
export type FirewallRuleParams = ServerParams & { firewallRuleName: string };
