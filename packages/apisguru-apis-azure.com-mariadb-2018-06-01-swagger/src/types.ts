/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** A JSON document with arbitrary nesting. */
export type JsonObject = { readonly [key: string]: JsonValue };
export type JsonValue = string | number | boolean | null | JsonObject | readonly JsonValue[];

/** Common Azure resource envelope fields. */
export interface ProxyResource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

export interface TrackedResource extends ProxyResource {
  readonly location: string;
  readonly tags?: Record<string, string>;
}

export interface OperationDisplay {
  readonly description?: string;
  readonly operation?: string;
  readonly provider?: string;
  readonly resource?: string;
}

export interface OperationDefinition {
  readonly display?: OperationDisplay;
  readonly name?: string;
  readonly origin?: "NotSpecified" | "user" | "system";
  readonly properties?: JsonObject;
}

export interface OperationListResult {
  readonly value?: readonly OperationDefinition[];
}

export interface NameAvailabilityRequest {
  readonly name: string;
  readonly type?: string;
}

export interface NameAvailability {
  readonly message?: string;
  readonly nameAvailable?: boolean;
  readonly reason?: string;
}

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

export interface PerformanceTierProperties {
  readonly id?: string;
  readonly serviceLevelObjectives?: readonly PerformanceTierServiceLevelObjectives[];
}

export interface PerformanceTierListResult {
  readonly value?: readonly PerformanceTierProperties[];
}

export interface RecommendedActionSessionsOperationStatus {
  readonly name?: string;
  readonly startTime?: string;
  readonly status?: string;
}

export interface RecommendationActionProperties {
  readonly actionId?: number;
  readonly advisorName?: string;
  readonly createdTime?: string;
  readonly details?: Record<string, string>;
  readonly expirationTime?: string;
  readonly reason?: string;
  readonly recommendationType?: string;
  readonly sessionId?: string;
}

export interface RecommendationAction extends ProxyResource {
  readonly properties?: RecommendationActionProperties;
}

export interface RecommendationActionsResultList {
  readonly nextLink?: string;
  readonly value?: readonly RecommendationAction[];
}

export interface AdvisorProperties {
  readonly [key: string]: never;
}

export interface Advisor extends ProxyResource {
  readonly properties?: AdvisorProperties;
}

export interface AdvisorsResultList {
  readonly nextLink?: string;
  readonly value?: readonly Advisor[];
}

export interface Sku {
  readonly capacity?: number;
  readonly family?: string;
  readonly name?: string;
  readonly size?: string;
  readonly tier?: "Basic" | "GeneralPurpose" | "MemoryOptimized";
}

export type SslEnforcement = "Enabled" | "Disabled";
export type ServerVersion = "5.6" | "5.7";
export type GeoRedundantBackup = "Enabled" | "Disabled";
export type StorageAutogrow = "Enabled" | "Disabled";

export interface StorageProfile {
  readonly backupRetentionDays?: number;
  readonly geoRedundantBackup?: GeoRedundantBackup;
  readonly storageAutogrow?: StorageAutogrow;
  readonly storageMB?: number;
}

export interface ServerProperties {
  readonly administratorLogin?: string;
  readonly earliestRestoreDate?: string;
  readonly fullyQualifiedDomainName?: string;
  readonly masterServerId?: string;
  readonly replicaCapacity?: number;
  readonly replicationRole?: string;
  readonly sslEnforcement?: SslEnforcement;
  readonly storageProfile?: StorageProfile;
  readonly userVisibleState?: "Ready" | "Dropping" | "Disabled";
  readonly version?: ServerVersion;
}

export interface ResourceIdentity {
  readonly principalId?: string;
  readonly tenantId?: string;
  readonly type?: "SystemAssigned";
}

export interface Server extends TrackedResource {
  readonly identity?: ResourceIdentity;
  readonly properties?: ServerProperties;
  readonly sku?: Sku;
}

export interface ServerListResult {
  readonly value?: readonly Server[];
}

export type CreateMode = "Default" | "PointInTimeRestore" | "GeoRestore" | "Replica";

export interface ServerPropertiesForCreate {
  readonly createMode: CreateMode;
  readonly sslEnforcement?: SslEnforcement;
  readonly storageProfile?: StorageProfile;
  readonly version?: ServerVersion;
}

export interface ServerForCreate {
  readonly location: string;
  readonly properties: ServerPropertiesForCreate;
  readonly sku?: Sku;
  readonly tags?: Record<string, string>;
}

export interface ServerUpdateProperties {
  readonly administratorLoginPassword?: string;
  readonly replicationRole?: string;
  readonly sslEnforcement?: SslEnforcement;
  readonly storageProfile?: StorageProfile;
  readonly version?: ServerVersion;
}

export interface ServerUpdateParameters {
  readonly properties?: ServerUpdateProperties;
  readonly sku?: Sku;
  readonly tags?: Record<string, string>;
}

export interface SecurityAlertPolicyProperties {
  readonly disabledAlerts?: readonly string[];
  readonly emailAccountAdmins?: boolean;
  readonly emailAddresses?: readonly string[];
  readonly retentionDays?: number;
  readonly state: "Enabled" | "Disabled";
  readonly storageAccountAccessKey?: string;
  readonly storageEndpoint?: string;
}

export interface ServerSecurityAlertPolicy extends ProxyResource {
  readonly properties?: SecurityAlertPolicyProperties;
}

export interface ConfigurationProperties {
  readonly allowedValues?: string;
  readonly dataType?: string;
  readonly defaultValue?: string;
  readonly description?: string;
  readonly source?: string;
  readonly value?: string;
}

export interface Configuration extends ProxyResource {
  readonly properties?: ConfigurationProperties;
}

export interface ConfigurationListResult {
  readonly value?: readonly Configuration[];
}

export interface DatabaseProperties {
  readonly charset?: string;
  readonly collation?: string;
}

export interface Database extends ProxyResource {
  readonly properties?: DatabaseProperties;
}

export interface DatabaseListResult {
  readonly value?: readonly Database[];
}

export interface FirewallRuleProperties {
  readonly endIpAddress: string;
  readonly startIpAddress: string;
}

export interface FirewallRule extends ProxyResource {
  readonly properties: FirewallRuleProperties;
}

export interface FirewallRuleListResult {
  readonly value?: readonly FirewallRule[];
}

export interface LogFileProperties {
  readonly createdTime?: string;
  readonly lastModifiedTime?: string;
  readonly sizeInKB?: number;
  readonly type?: string;
  readonly url?: string;
}

export interface LogFile extends ProxyResource {
  readonly properties?: LogFileProperties;
}

export interface LogFileListResult {
  readonly value?: readonly LogFile[];
}

export interface QueryTextProperties {
  readonly queryId?: string;
  readonly queryText?: string;
}

export interface QueryText extends ProxyResource {
  readonly properties?: QueryTextProperties;
}

export interface QueryTextsResultList {
  readonly nextLink?: string;
  readonly value?: readonly QueryText[];
}

export interface QueryStatisticProperties {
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
}

export interface QueryStatistic extends ProxyResource {
  readonly properties?: QueryStatisticProperties;
}

export interface TopQueryStatisticsInputProperties {
  readonly aggregationFunction: string;
  readonly aggregationWindow: string;
  readonly numberOfTopQueries: number;
  readonly observationEndTime: string;
  readonly observationStartTime: string;
  readonly observedMetric: string;
}

export interface TopQueryStatisticsInput {
  readonly properties: TopQueryStatisticsInputProperties;
}

export interface TopQueryStatisticsResultList {
  readonly nextLink?: string;
  readonly value?: readonly QueryStatistic[];
}

export interface WaitStatisticProperties {
  readonly count?: number;
  readonly databaseName?: string;
  readonly endTime?: string;
  readonly eventName?: string;
  readonly eventTypeName?: string;
  readonly queryId?: number;
  readonly startTime?: string;
  readonly totalTimeInMs?: number;
  readonly userId?: number;
}

export interface WaitStatistic extends ProxyResource {
  readonly properties?: WaitStatisticProperties;
}

export interface WaitStatisticsInputProperties {
  readonly aggregationWindow: string;
  readonly observationEndTime: string;
  readonly observationStartTime: string;
}

export interface WaitStatisticsInput {
  readonly properties: WaitStatisticsInputProperties;
}

export interface WaitStatisticsResultList {
  readonly nextLink?: string;
  readonly value?: readonly WaitStatistic[];
}

export type VirtualNetworkRuleState = "Initializing" | "InProgress" | "Ready" | "Deleting" | "Unknown";

export interface VirtualNetworkRuleProperties {
  readonly ignoreMissingVnetServiceEndpoint?: boolean;
  readonly state?: VirtualNetworkRuleState;
  readonly virtualNetworkSubnetId: string;
}

export interface VirtualNetworkRule extends ProxyResource {
  readonly properties?: VirtualNetworkRuleProperties;
}

export interface VirtualNetworkRuleListResult {
  readonly nextLink?: string;
  readonly value?: readonly VirtualNetworkRule[];
}

export interface CloudErrorBody {
  readonly code?: string;
  readonly details?: readonly CloudErrorBody[];
  readonly message?: string;
  readonly target?: string;
}

export interface CloudError {
  readonly error?: CloudErrorBody;
}
