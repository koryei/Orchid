/** A JSON value that is safe to send over the wire. */
export type JsonPrimitive = string | number | boolean | null;

/** Recursive JSON value used for free-form API payloads. */
export type JsonValue = JsonPrimitive | JsonValue[] | { [key: string]: JsonValue };

/** Free-form JSON object payload. */
export interface JsonObject {
  [key: string]: JsonValue;
}

/** An IAM audit log configuration entry. */
export interface AuditLogConfig {
  exemptedMembers?: string[];
  logType?: "LOG_TYPE_UNSPECIFIED" | "ADMIN_READ" | "DATA_WRITE" | "DATA_READ";
}

/** Cloud audit logging configuration for a service. */
export interface AuditConfig {
  auditLogConfigs?: AuditLogConfig[];
  service?: string;
}

/** A CEL expression attached to an IAM binding condition. */
export interface Expr {
  description?: string;
  expression?: string;
  location?: string;
  title?: string;
}

/** Associates members with an IAM role. */
export interface Binding {
  condition?: Expr;
  members?: string[];
  role?: string;
}

/** An IAM policy document. */
export interface Policy {
  auditConfigs?: AuditConfig[];
  bindings?: Binding[];
  etag?: string;
  version?: number;
}

/** Request envelope for `setIamPolicy`. */
export interface SetIamPolicyRequest {
  policy?: Policy;
  updateMask?: string;
}

/** Request envelope for `testIamPermissions`. */
export interface TestIamPermissionsRequest {
  permissions?: string[];
}

/** Response envelope for `testIamPermissions`. */
export interface TestIamPermissionsResponse {
  permissions?: string[];
}

/** Request envelope for `operations.cancel`. */
export interface CancelOperationRequest {
  [key: string]: JsonValue | undefined;
}

/** A long-running operation handle. */
export interface Operation {
  done?: boolean;
  error?: Status;
  metadata?: Record<string, JsonObject | undefined>;
  name?: string;
  response?: Record<string, JsonObject | undefined>;
}

/** google.rpc.Status style error payload. */
export interface Status {
  code?: number;
  details?: JsonObject[];
  message?: string;
}

/** Generic empty message. */
export interface Empty {
  [key: string]: JsonValue | undefined;
}

/** A Google Cloud location resource. */
export interface Location {
  displayName?: string;
  labels?: Record<string, string>;
  locationId?: string;
  metadata?: Record<string, JsonObject | undefined>;
  name?: string;
}

/** Response of `projects.locations.list`. */
export interface ListLocationsResponse {
  locations?: Location[];
  nextPageToken?: string;
}

/** Response of `projects.locations.operations.list`. */
export interface ListOperationsResponse {
  nextPageToken?: string;
  operations?: Operation[];
}

/** Access control entry for a Cloud SQL IP allowlist. */
export interface SqlAclEntry {
  expireTime?: string;
  label?: string;
  ttl?: string;
  value?: string;
}

/** IP management settings for a Cloud SQL instance. */
export interface SqlIpConfig {
  authorizedNetworks?: SqlAclEntry[];
  enableIpv4?: boolean;
  privateNetwork?: string;
  requireSsl?: boolean;
}

/** Settings used to create a Cloud SQL destination instance. */
export interface CloudSqlSettings {
  activationPolicy?: "SQL_ACTIVATION_POLICY_UNSPECIFIED" | "ALWAYS" | "NEVER";
  autoStorageIncrease?: boolean;
  dataDiskSizeGb?: string;
  dataDiskType?: "SQL_DATA_DISK_TYPE_UNSPECIFIED" | "PD_SSD" | "PD_HDD";
  databaseFlags?: Record<string, string>;
  databaseVersion?: "SQL_DATABASE_VERSION_UNSPECIFIED" | "MYSQL_5_6" | "MYSQL_5_7" | "MYSQL_8_0";
  ipConfig?: SqlIpConfig;
  rootPassword?: string;
  rootPasswordSet?: boolean;
  sourceId?: string;
  storageAutoResizeLimit?: string;
  tier?: string;
  userLabels?: Record<string, string>;
  zone?: string;
}

/** Cloud SQL connection profile details. */
export interface CloudSqlConnectionProfile {
  cloudSqlId?: string;
  privateIp?: string;
  publicIp?: string;
  settings?: CloudSqlSettings;
}

/** SSL configuration for a MySQL source. */
export interface SslConfig {
  caCertificate?: string;
  clientCertificate?: string;
  clientKey?: string;
  type?: "SSL_TYPE_UNSPECIFIED" | "SERVER_ONLY" | "SERVER_CLIENT";
}

/** MySQL connection profile details. */
export interface MySqlConnectionProfile {
  cloudSqlId?: string;
  host?: string;
  password?: string;
  passwordSet?: boolean;
  port?: number;
  ssl?: SslConfig;
  username?: string;
}

/** A connection profile definition. */
export interface ConnectionProfile {
  cloudsql?: CloudSqlConnectionProfile;
  createTime?: string;
  displayName?: string;
  error?: Status;
  labels?: Record<string, string>;
  mysql?: MySqlConnectionProfile;
  name?: string;
  provider?: "DATABASE_PROVIDER_UNSPECIFIED" | "CLOUDSQL" | "RDS";
  state?:
    | "STATE_UNSPECIFIED"
    | "DRAFT"
    | "CREATING"
    | "READY"
    | "UPDATING"
    | "DELETING"
    | "DELETED"
    | "FAILED";
  updateTime?: string;
}

/** Response of `connectionProfiles.list`. */
export interface ListConnectionProfilesResponse {
  connectionProfiles?: ConnectionProfile[];
  nextPageToken?: string;
  unreachable?: string[];
}

/** Database engine and provider descriptor. */
export interface DatabaseType {
  engine?: "DATABASE_ENGINE_UNSPECIFIED" | "MYSQL";
  provider?: "DATABASE_PROVIDER_UNSPECIFIED" | "CLOUDSQL" | "RDS";
}

/** Reverse SSH tunnel connectivity details. */
export interface ReverseSshConnectivity {
  vm?: string;
  vmIp?: string;
  vmPort?: number;
  vpc?: string;
}

/** Static IP connectivity marker (no additional details). */
export interface StaticIpConnectivity {
  [key: string]: JsonValue | undefined;
}

/** VPC peering connectivity details. */
export interface VpcPeeringConnectivity {
  vpc?: string;
}

/** A Database Migration Service migration job. */
export interface MigrationJob {
  createTime?: string;
  destination?: string;
  destinationDatabase?: DatabaseType;
  displayName?: string;
  dumpPath?: string;
  duration?: string;
  endTime?: string;
  error?: Status;
  labels?: Record<string, string>;
  name?: string;
  phase?:
    | "PHASE_UNSPECIFIED"
    | "FULL_DUMP"
    | "CDC"
    | "PROMOTE_IN_PROGRESS"
    | "WAITING_FOR_SOURCE_WRITES_TO_STOP"
    | "PREPARING_THE_DUMP";
  reverseSshConnectivity?: ReverseSshConnectivity;
  source?: string;
  sourceDatabase?: DatabaseType;
  state?:
    | "STATE_UNSPECIFIED"
    | "MAINTENANCE"
    | "DRAFT"
    | "CREATING"
    | "NOT_STARTED"
    | "RUNNING"
    | "FAILED"
    | "COMPLETED"
    | "DELETING"
    | "STOPPING"
    | "STOPPED"
    | "DELETED"
    | "UPDATING"
    | "STARTING"
    | "RESTARTING"
    | "RESUMING";
  staticIpConnectivity?: StaticIpConnectivity;
  type?: "TYPE_UNSPECIFIED" | "ONE_TIME" | "CONTINUOUS";
  updateTime?: string;
  vpcPeeringConnectivity?: VpcPeeringConnectivity;
}

/** Response of `migrationJobs.list`. */
export interface ListMigrationJobsResponse {
  migrationJobs?: MigrationJob[];
  nextPageToken?: string;
  unreachable?: string[];
}

/** VM creation configuration for SSH script generation. */
export interface VmCreationConfig {
  subnet?: string;
  vmMachineType?: string;
  vmZone?: string;
}

/** VM selection configuration for SSH script generation. */
export interface VmSelectionConfig {
  vmZone?: string;
}

/** Request of `migrationJobs.generateSshScript`. */
export interface GenerateSshScriptRequest {
  vm?: string;
  vmCreationConfig?: VmCreationConfig;
  vmPort?: number;
  vmSelectionConfig?: VmSelectionConfig;
}

/** Response of `migrationJobs.generateSshScript`. */
export interface SshScript {
  script?: string;
}

/** Request of `migrationJobs.promote`. */
export interface PromoteMigrationJobRequest {
  [key: string]: JsonValue | undefined;
}

/** Request of `migrationJobs.restart`. */
export interface RestartMigrationJobRequest {
  [key: string]: JsonValue | undefined;
}

/** Request of `migrationJobs.resume`. */
export interface ResumeMigrationJobRequest {
  [key: string]: JsonValue | undefined;
}

/** Request of `migrationJobs.start`. */
export interface StartMigrationJobRequest {
  [key: string]: JsonValue | undefined;
}

/** Request of `migrationJobs.stop`. */
export interface StopMigrationJobRequest {
  [key: string]: JsonValue | undefined;
}

/** Request of `migrationJobs.verify`. */
export interface VerifyMigrationJobRequest {
  [key: string]: JsonValue | undefined;
}

/** Verification failure details for a migration job. */
export interface MigrationJobVerificationError {
  errorCode?:
    | "ERROR_CODE_UNSPECIFIED"
    | "CONNECTION_FAILURE"
    | "AUTHENTICATION_FAILURE"
    | "INVALID_CONNECTION_PROFILE_CONFIG"
    | "VERSION_INCOMPATIBILITY"
    | "CONNECTION_PROFILE_TYPES_INCOMPATIBILITY"
    | "UNSUPPORTED_GTID_MODE"
    | "UNSUPPORTED_DEFINER"
    | "CANT_RESTART_RUNNING_MIGRATION"
    | "TABLES_WITH_LIMITED_SUPPORT"
    | "UNSUPPORTED_DATABASE_LOCALE"
    | "UNSUPPORTED_DATABASE_FDW_CONFIG"
    | "ERROR_RDBMS"
    | "SOURCE_SIZE_EXCEEDS_THRESHOLD"
    | "EXISTING_CONFLICTING_DATABASES"
    | "PARALLEL_IMPORT_INSUFFICIENT_PRIVILEGE"
    | "EXISTING_DATA"
    | "SOURCE_MAX_SUBSCRIPTIONS";
  errorDetailMessage?: string;
  errorMessage?: string;
}

/** Metadata attached to long-running Database Migration operations. */
export interface GoogleCloudClouddmsV1beta1OperationMetadata {
  apiVersion?: string;
  createTime?: string;
  endTime?: string;
  requestedCancellation?: boolean;
  statusMessage?: string;
  target?: string;
  verb?: string;
}
