/**
 * Data types for the Amazon Redshift Serverless SDK.
 *
 * Mirrors the shapes declared by the OpenAPI document at
 * `specs/valid/apisguru-apis-amazonaws.com-redshift-serverless-2021-04-21-openapi.json`.
 * Everything here is erased at compile time, so it never reaches the bundle.
 */

/** Loose JSON object shape used for free-form payloads. */
export interface JsonObject {
  [key: string]: unknown;
}

/** ISO-8601 timestamp as returned by the service. */
export type Timestamp = string;

export type LogExport = "useractivitylog" | "userlog" | "connectionlog";
export type UsageLimitBreachAction = "log" | "emit-metric" | "deactivate";
export type UsageLimitPeriod = "daily" | "weekly" | "monthly";
export type UsageLimitUsageType = "serverless-compute" | "cross-region-datasharing";

export interface Tag {
  key: string;
  value: string;
}

export interface ConfigParameter {
  parameterKey?: string;
  parameterValue?: string;
}

export interface NetworkInterface {
  availabilityZone?: string;
  networkInterfaceId?: string;
  privateIpAddress?: string;
  subnetId?: string;
}

export interface VpcEndpoint {
  networkInterfaces?: NetworkInterface[];
  vpcEndpointId?: string;
  vpcId?: string;
}

export interface VpcSecurityGroupMembership {
  status?: string;
  vpcSecurityGroupId?: string;
}

export interface Endpoint {
  address?: string;
  port?: number;
  vpcEndpoints?: VpcEndpoint[];
}

export interface EndpointAccess {
  address?: string;
  endpointArn?: string;
  endpointCreateTime?: Timestamp;
  endpointName?: string;
  endpointStatus?: string;
  port?: number;
  subnetIds?: string[];
  vpcEndpoint?: VpcEndpoint;
  vpcSecurityGroups?: VpcSecurityGroupMembership[];
  workgroupName?: string;
}

export interface Namespace {
  adminUsername?: string;
  creationDate?: Timestamp;
  dbName?: string;
  defaultIamRoleArn?: string;
  iamRoles?: string[];
  kmsKeyId?: string;
  logExports?: LogExport[];
  namespaceArn?: string;
  namespaceId?: string;
  namespaceName?: string;
  status?: "AVAILABLE" | "MODIFYING" | "DELETING";
}

export interface Workgroup {
  baseCapacity?: number;
  configParameters?: ConfigParameter[];
  creationDate?: Timestamp;
  endpoint?: Endpoint;
  enhancedVpcRouting?: boolean;
  namespaceName?: string;
  port?: number;
  publiclyAccessible?: boolean;
  securityGroupIds?: string[];
  status?: "CREATING" | "AVAILABLE" | "MODIFYING" | "DELETING";
  subnetIds?: string[];
  workgroupArn?: string;
  workgroupId?: string;
  workgroupName?: string;
}

export interface Snapshot {
  accountsWithProvisionedRestoreAccess?: string[];
  accountsWithRestoreAccess?: string[];
  actualIncrementalBackupSizeInMegaBytes?: number;
  adminUsername?: string;
  backupProgressInMegaBytes?: number;
  currentBackupRateInMegaBytesPerSecond?: number;
  elapsedTimeInSeconds?: number;
  estimatedSecondsToCompletion?: number;
  kmsKeyId?: string;
  namespaceArn?: string;
  namespaceName?: string;
  ownerAccount?: string;
  snapshotArn?: string;
  snapshotCreateTime?: Timestamp;
  snapshotName?: string;
  snapshotRemainingDays?: number;
  snapshotRetentionPeriod?: number;
  snapshotRetentionStartTime?: Timestamp;
  status?: "AVAILABLE" | "CREATING" | "DELETED" | "CANCELLED" | "FAILED" | "COPYING";
  totalBackupSizeInMegaBytes?: number;
}

export interface UsageLimit {
  amount?: number;
  breachAction?: UsageLimitBreachAction;
  period?: UsageLimitPeriod;
  resourceArn?: string;
  usageLimitArn?: string;
  usageLimitId?: string;
  usageType?: UsageLimitUsageType;
}

export interface RecoveryPoint {
  namespaceArn?: string;
  namespaceName?: string;
  recoveryPointCreateTime?: Timestamp;
  recoveryPointId?: string;
  totalSizeInMegaBytes?: number;
  workgroupName?: string;
}

export interface ResourcePolicy {
  policy?: string;
  resourceArn?: string;
}

export interface TableRestoreStatus {
  message?: string;
  namespaceName?: string;
  newTableName?: string;
  progressInMegaBytes?: number;
  requestTime?: Timestamp;
  snapshotName?: string;
  sourceDatabaseName?: string;
  sourceSchemaName?: string;
  sourceTableName?: string;
  status?: string;
  tableRestoreRequestId?: string;
  targetDatabaseName?: string;
  targetSchemaName?: string;
  totalDataInMegaBytes?: number;
  workgroupName?: string;
}

/** Loose JSON shape returned by the service. */
export interface ApiResult {
  workgroup?: Workgroup;
  namespace?: Namespace;
  snapshot?: Snapshot;
  usageLimit?: UsageLimit;
  endpoint?: EndpointAccess;
  recoveryPoint?: RecoveryPoint;
  resourcePolicy?: ResourcePolicy;
  tableRestoreStatus?: TableRestoreStatus;
  nextToken?: string;
  dbUser?: string;
  dbPassword?: string;
  expiration?: Timestamp;
  nextRefreshTime?: Timestamp;
  [key: string]: unknown;
}

/** Query string parameters, in the order the OpenAPI document declares them. */
export type QueryParams = Record<string, string | number | boolean | undefined>;
