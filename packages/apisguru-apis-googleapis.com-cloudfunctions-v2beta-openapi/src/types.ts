/**
 * TypeScript types for the Google Cloud Functions API (v2beta).
 *
 * Only structural fields are described; Google APIs annotate every resource
 * with additional server-defined properties, so each object also allows
 * unknown keys through an index signature.
 */

/** Marker for objects that may carry server-defined extra properties. */
export interface Extensible {
  readonly [key: string]: unknown;
}

/** A long-running operation resource. */
export interface Operation extends Extensible {
  name?: string;
  done?: boolean;
  error?: Status;
  metadata?: Record<string, unknown>;
  response?: Record<string, unknown>;
}

/** Logical error model used by `Operation.error`. */
export interface Status extends Extensible {
  code?: number;
  message?: string;
  details?: Record<string, unknown>[];
}

/** A Google Cloud location resource. */
export interface Location extends Extensible {
  name?: string;
  locationId?: string;
  displayName?: string;
  labels?: Record<string, string>;
  metadata?: Record<string, unknown>;
}

/** Response for `projects.locations.list`. */
export interface ListLocationsResponse extends Extensible {
  locations?: Location[];
  nextPageToken?: string;
}

/** Response for `projects.locations.operations.list`. */
export interface ListOperationsResponse extends Extensible {
  operations?: Operation[];
  nextPageToken?: string;
}

/** Response for `projects.locations.functions.list`. */
export interface ListFunctionsResponse extends Extensible {
  functions?: FunctionResource[];
  nextPageToken?: string;
  unreachable?: string[];
}

/** Response for `projects.locations.runtimes.list`. */
export interface ListRuntimesResponse extends Extensible {
  runtimes?: Runtime[];
}

/** A runtime supported by Cloud Functions. */
export interface Runtime extends Extensible {
  name?: string;
  displayName?: string;
  stage?: string;
  warnings?: string[];
  environment?: string;
  deprecationDate?: DateResource;
  decommissionDate?: DateResource;
}

/** Whole or partial calendar date. */
export interface DateResource extends Extensible {
  year?: number;
  month?: number;
  day?: number;
}

/** An Identity and Access Management policy. */
export interface Policy extends Extensible {
  version?: number;
  bindings?: Binding[];
  auditConfigs?: AuditConfig[];
  etag?: string;
}

/** Associates members with a role. */
export interface Binding extends Extensible {
  role?: string;
  members?: string[];
  condition?: Expr;
}

/** Audit logging configuration for a service. */
export interface AuditConfig extends Extensible {
  service?: string;
  auditLogConfigs?: AuditLogConfig[];
}

/** Logging configuration for a single permission type. */
export interface AuditLogConfig extends Extensible {
  logType?: string;
  exemptedMembers?: string[];
}

/** Common Expression Language expression. */
export interface Expr extends Extensible {
  expression?: string;
  title?: string;
  description?: string;
  location?: string;
}

/** Request for `setIamPolicy`. */
export interface SetIamPolicyRequest extends Extensible {
  policy?: Policy;
  updateMask?: string;
}

/** Request for `testIamPermissions`. */
export interface TestIamPermissionsRequest extends Extensible {
  permissions?: string[];
}

/** Response for `testIamPermissions`. */
export interface TestIamPermissionsResponse extends Extensible {
  permissions?: string[];
}

/** Describes a Cloud Function. */
export interface FunctionResource extends Extensible {
  name?: string;
  description?: string;
  buildConfig?: BuildConfig;
  serviceConfig?: ServiceConfig;
  eventTrigger?: EventTrigger;
  state?: string;
  environment?: string;
  url?: string;
  labels?: Record<string, string>;
  stateMessages?: StateMessage[];
  createTime?: string;
  updateTime?: string;
  kmsKeyName?: string;
  satisfiesPzs?: boolean;
  upgradeInfo?: UpgradeInfo;
}

/** Build step configuration. */
export interface BuildConfig extends Extensible {
  runtime?: string;
  entryPoint?: string;
  source?: Source;
  workerPool?: string;
  environmentVariables?: Record<string, string>;
  dockerRegistry?: string;
  dockerRepository?: string;
  serviceAccount?: string;
  automaticUpdatePolicy?: AutomaticUpdatePolicy;
  onDeployUpdatePolicy?: OnDeployUpdatePolicy;
  sourceToken?: string;
  build?: string;
  sourceProvenance?: SourceProvenance;
}

/** Source location of the function code. */
export interface Source extends Extensible {
  storageSource?: StorageSource;
  repoSource?: RepoSource;
  gitUri?: string;
}

/** Archive in Google Cloud Storage. */
export interface StorageSource extends Extensible {
  bucket?: string;
  object?: string;
  generation?: string;
}

/** Location in a Cloud Source Repository. */
export interface RepoSource extends Extensible {
  projectId?: string;
  repoName?: string;
  branchName?: string;
  tagName?: string;
  commitSha?: string;
  dir?: string;
}

/** Provenance of the deployed source. */
export interface SourceProvenance extends Extensible {
  resolvedStorageSource?: StorageSource;
  resolvedRepoSource?: RepoSource;
  gitUri?: string;
}

/** Automatic security patch policy. */
export interface AutomaticUpdatePolicy extends Extensible {
  [key: string]: unknown;
}

/** Redeploy-triggered security patch policy. */
export interface OnDeployUpdatePolicy extends Extensible {
  runtimeVersion?: string;
}

/** Deployed service configuration. */
export interface ServiceConfig extends Extensible {
  service?: string;
  timeoutSeconds?: number;
  availableMemory?: string;
  availableCpu?: string;
  environmentVariables?: Record<string, string>;
  maxInstanceCount?: number;
  minInstanceCount?: number;
  maxInstanceRequestConcurrency?: number;
  vpcConnector?: string;
  vpcConnectorEgressSettings?: string;
  ingressSettings?: string;
  uri?: string;
  serviceAccountEmail?: string;
  allTrafficOnLatestRevision?: boolean;
  revision?: string;
  secretEnvironmentVariables?: SecretEnvVar[];
  secretVolumes?: SecretVolume[];
  securityLevel?: string;
}

/** Secret-backed environment variable. */
export interface SecretEnvVar extends Extensible {
  key?: string;
  projectId?: string;
  secret?: string;
  version?: string;
}

/** Secret mounted as a volume. */
export interface SecretVolume extends Extensible {
  mountPath?: string;
  projectId?: string;
  secret?: string;
  versions?: SecretVersion[];
}

/** Single version of a mounted secret. */
export interface SecretVersion extends Extensible {
  version?: string;
  path?: string;
}

/** Eventarc trigger description. */
export interface EventTrigger extends Extensible {
  trigger?: string;
  triggerRegion?: string;
  eventType?: string;
  eventFilters?: EventFilter[];
  pubsubTopic?: string;
  serviceAccountEmail?: string;
  retryPolicy?: string;
  channel?: string;
  service?: string;
}

/** Exact-match CloudEvents filter. */
export interface EventFilter extends Extensible {
  attribute?: string;
  value?: string;
  operator?: string;
}

/** Informational state message. */
export interface StateMessage extends Extensible {
  severity?: string;
  type?: string;
  message?: string;
}

/** 1st Gen to 2nd Gen upgrade information. */
export interface UpgradeInfo extends Extensible {
  upgradeState?: string;
  eventTrigger?: EventTrigger;
  buildConfig?: BuildConfig;
  serviceConfig?: ServiceConfig;
}

/** Request for `generateUploadUrl`. */
export interface GenerateUploadUrlRequest extends Extensible {
  kmsKeyName?: string;
  environment?: string;
}

/** Response for `generateUploadUrl`. */
export interface GenerateUploadUrlResponse extends Extensible {
  uploadUrl?: string;
  storageSource?: StorageSource;
}

/** Request for `generateDownloadUrl`. */
export interface GenerateDownloadUrlRequest extends Extensible {
  [key: string]: unknown;
}

/** Response for `generateDownloadUrl`. */
export interface GenerateDownloadUrlResponse extends Extensible {
  downloadUrl?: string;
}

/** Empty request bodies used by the upgrade lifecycle methods. */
export interface AbortFunctionUpgradeRequest extends Extensible {
  [key: string]: unknown;
}

/** Empty request body for `commitFunctionUpgrade`. */
export interface CommitFunctionUpgradeRequest extends Extensible {
  [key: string]: unknown;
}

/** Empty request body for `redirectFunctionUpgradeTraffic`. */
export interface RedirectFunctionUpgradeTrafficRequest extends Extensible {
  [key: string]: unknown;
}

/** Empty request body for `rollbackFunctionUpgradeTraffic`. */
export interface RollbackFunctionUpgradeTrafficRequest extends Extensible {
  [key: string]: unknown;
}

/** Empty request body for `setupFunctionUpgradeConfig`. */
export interface SetupFunctionUpgradeConfigRequest extends Extensible {
  [key: string]: unknown;
}
