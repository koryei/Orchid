/**
 * Typed request/response contracts for every operation of the VM Migration API
 * v1alpha1, derived from the OpenAPI document in `specs/valid/`.
 */

/** A loose JSON object as returned by Google APIs. */
export type JsonObject = Record<string, unknown>;

/** The `google.rpc.Status` error model used across Google APIs. */
export interface Status {
  /** gRPC status code. */
  code?: number;
  /** Developer-facing error message. */
  message?: string;
  /** Structured error details. */
  details?: JsonObject[];
}

/** A long-running operation handle. */
export interface Operation {
  /** Server-assigned operation name. */
  name?: string;
  /** Operation metadata (progress, verb, target, ...). */
  metadata?: JsonObject;
  /** True once the operation finished. */
  done?: boolean;
  /** Failure result, when the operation failed. */
  error?: Status;
  /** Successful result payload. */
  response?: JsonObject;
}

/** A Google Cloud location resource. */
export interface Location {
  /** Resource name, e.g. `projects/p/locations/us-central1`. */
  name?: string;
  /** Canonical id, e.g. `us-central1`. */
  locationId?: string;
  /** Friendly city name. */
  displayName?: string;
  /** Cross-service attributes such as the region. */
  labels?: Record<string, string>;
  /** Service-specific metadata. */
  metadata?: JsonObject;
}

/** Response of `projects.locations.list`. */
export interface ListLocationsResponse {
  locations?: Location[];
  nextPageToken?: string;
}

/** Response of `projects.locations.operations.list`. */
export interface ListOperationsResponse {
  operations?: Operation[];
  nextPageToken?: string;
}

/** A target Compute Engine project for a migration or clone. */
export interface TargetProject {
  name?: string;
  /** Target project id (number) or project name. */
  project?: string;
  description?: string;
  createTime?: string;
  updateTime?: string;
}

/** A group collecting several migrating VMs. */
export interface Group {
  name?: string;
  displayName?: string;
  description?: string;
  /** Immutable target kind of the group. */
  migrationTargetType?: string;
  createTime?: string;
  updateTime?: string;
}

/** A migration source environment (VMware, AWS or Azure). */
export interface Source {
  name?: string;
  description?: string;
  labels?: Record<string, string>;
  createTime?: string;
  updateTime?: string;
  aws?: JsonObject;
  azure?: JsonObject;
  vmware?: JsonObject;
  encryption?: Encryption;
  error?: Status;
}

/** KMS encryption settings. */
export interface Encryption {
  /** KMS key resource name. */
  kmsKey?: string;
}

/** A VM being migrated from a source environment. */
export interface MigratingVm {
  name?: string;
  displayName?: string;
  description?: string;
  labels?: Record<string, string>;
  sourceVmId?: string;
  group?: string;
  state?: string;
  stateTime?: string;
  createTime?: string;
  updateTime?: string;
  policy?: SchedulePolicy;
  lastSync?: ReplicationSync;
  currentSyncInfo?: ReplicationCycle;
  lastReplicationCycle?: ReplicationCycle;
  cutoverForecast?: CutoverForecast;
  computeEngineTargetDefaults?: JsonObject;
  computeEngineDisksTargetDefaults?: JsonObject;
  error?: Status;
  recentCloneJobs?: CloneJob[];
  recentCutoverJobs?: CutoverJob[];
}

/** Replication schedule policy. */
export interface SchedulePolicy {
  /** Idle duration between replication stages (e.g. `3600s`). */
  idleDuration?: string;
  /** Skip OS adaptation during replication sync. */
  skipOsAdaptation?: boolean;
}

/** Last successful replication sync information. */
export interface ReplicationSync {
  lastSyncTime?: string;
}

/** Forecast of a future cutover. */
export interface CutoverForecast {
  estimatedCutoverJobDuration?: string;
}

/** A replication cycle of a migrating VM. */
export interface ReplicationCycle {
  name?: string;
  cycleNumber?: number;
  state?: string;
  startTime?: string;
  endTime?: string;
  progressPercent?: number;
  totalPauseDuration?: string;
  steps?: JsonObject[];
  warnings?: MigrationWarning[];
  error?: Status;
}

/** A warning raised during a migration operation. */
export interface MigrationWarning {
  code?: string;
  warningMessage?: LocalizedMessage;
  actionItem?: LocalizedMessage;
  helpLinks?: Link[];
  warningTime?: string;
}

/** A message localized for a user-facing locale. */
export interface LocalizedMessage {
  locale?: string;
  message?: string;
}

/** A URL link with a description. */
export interface Link {
  description?: string;
  url?: string;
}

/** A clone job of a migrating VM. */
export interface CloneJob {
  name?: string;
  state?: string;
  createTime?: string;
  endTime?: string;
  stateTime?: string;
  computeEngineTargetDetails?: JsonObject;
  computeEngineDisksTargetDetails?: JsonObject;
  steps?: JsonObject[];
  error?: Status;
}

/** A cutover job of a migrating VM. */
export interface CutoverJob {
  name?: string;
  state?: string;
  stateMessage?: string;
  createTime?: string;
  endTime?: string;
  stateTime?: string;
  progressPercent?: number;
  computeEngineTargetDetails?: JsonObject;
  computeEngineDisksTargetDetails?: JsonObject;
  steps?: JsonObject[];
  error?: Status;
}

/** A connector between a source datacenter and Google Cloud. */
export interface DatacenterConnector {
  name?: string;
  registrationId?: string;
  serviceAccount?: string;
  bucket?: string;
  state?: string;
  stateTime?: string;
  createTime?: string;
  updateTime?: string;
  applianceSoftwareVersion?: string;
  applianceInfrastructureVersion?: string;
  availableVersions?: JsonObject;
  upgradeStatus?: JsonObject;
  error?: Status;
}

/** An image import configuration. */
export interface ImageImport {
  name?: string;
  cloudStorageUri?: string;
  createTime?: string;
  diskImageTargetDefaults?: JsonObject;
  encryption?: Encryption;
  recentImageImportJobs?: ImageImportJob[];
}

/** A single image import run. */
export interface ImageImportJob {
  name?: string;
  cloudStorageUri?: string;
  state?: string;
  createTime?: string;
  endTime?: string;
  createdResources?: string[];
  diskImageTargetDetails?: JsonObject;
  steps?: JsonObject[];
  warnings?: MigrationWarning[];
  errors?: Status[];
}

/** A utilization report over a source's VMs. */
export interface UtilizationReport {
  name?: string;
  displayName?: string;
  state?: string;
  stateTime?: string;
  createTime?: string;
  timeFrame?: string;
  frameEndTime?: string;
  vmCount?: number;
  vms?: VmUtilizationInfo[];
  error?: Status;
}

/** Utilization of a single VM. */
export interface VmUtilizationInfo {
  vmId?: string;
  utilization?: VmUtilizationMetrics;
  vmwareVmDetails?: JsonObject;
}

/** Utilization metric values of a single VM. */
export interface VmUtilizationMetrics {
  cpuAveragePercent?: number;
  cpuMaxPercent?: number;
  memoryAveragePercent?: number;
  memoryMaxPercent?: number;
  diskIoRateAverageKbps?: string;
  diskIoRateMaxKbps?: string;
  networkThroughputAverageKbps?: string;
  networkThroughputMaxKbps?: string;
}

/** Remote inventory of a source. */
export interface FetchInventoryResponse {
  vmwareVms?: JsonObject;
  awsVms?: JsonObject;
  azureVms?: JsonObject;
  updateTime?: string;
  nextPageToken?: string;
}

/** Request body of `upgradeAppliance`. */
export interface UpgradeApplianceRequest {
  requestId?: string;
}

/** Request body of `addGroupMigration`. */
export interface AddGroupMigrationRequest {
  /** Full path of the MigratingVm to add. */
  migratingVm?: string;
}

/** Request body of `removeGroupMigration`. */
export interface RemoveGroupMigrationRequest {
  /** Full path of the MigratingVm to remove. */
  migratingVm?: string;
}

/** Request body of `finalizeMigration`. */
export interface FinalizeMigrationRequest {}

/** Request body of `pauseMigration`. */
export interface PauseMigrationRequest {}

/** Request body of `resumeMigration`. */
export interface ResumeMigrationRequest {}

/** Request body of `startMigration`. */
export interface StartMigrationRequest {}

/** Request body of `cutoverJobs.cancel`. */
export interface CancelCutoverJobRequest {}

/** Common Google API query parameters accepted by most operations. */
export interface CommonQuery {
  /** V1 error format. */
  "$.xgafv"?: "1" | "2";
  /** OAuth access token. */
  access_token?: string;
  /** Data format for the response. */
  alt?: "json" | "media" | "proto";
  /** JSONP callback name. */
  callback?: string;
  /** Selector of the fields to include in a partial response. */
  fields?: string;
  /** API key of the calling project. */
  key?: string;
  /** OAuth 2.0 token of the current user. */
  oauth_token?: string;
  /** Pretty-print the response. */
  prettyPrint?: boolean;
  /** Opaque quota identifier. */
  quotaUser?: string;
  /** Upload protocol of media requests. */
  uploadType?: string;
  /** Legacy upload protocol of media requests. */
  upload_protocol?: string;
}

/** Pagination parameters shared by list operations. */
export interface PageQuery {
  pageSize?: number;
  pageToken?: string;
}

/** Filtering parameters shared by list operations. */
export interface FilterQuery {
  filter?: string;
  orderBy?: string;
}

/** Parameters of `targetProjects.get` and `utilizationReports.list`. */
export interface ViewQuery {
  view?: string;
}

/** Parameters of resource-creating operations. */
export interface CreateQuery {
  requestId?: string;
}

/**
 * Map of operation id to its typed path/query/body inputs and response payload.
 */
export interface Operations {
  "vmmigration.projects.locations.sources.datacenterConnectors.upgradeAppliance": {
    path: { datacenterConnector: string };
    query: Record<string, never>;
    body: UpgradeApplianceRequest;
    response: Operation;
  };
  "vmmigration.projects.locations.groups.addGroupMigration": {
    path: { group: string };
    query: Record<string, never>;
    body: AddGroupMigrationRequest;
    response: Operation;
  };
  "vmmigration.projects.locations.groups.removeGroupMigration": {
    path: { group: string };
    query: Record<string, never>;
    body: RemoveGroupMigrationRequest;
    response: Operation;
  };
  "vmmigration.projects.locations.sources.migratingVms.finalizeMigration": {
    path: { migratingVm: string };
    query: Record<string, never>;
    body: FinalizeMigrationRequest;
    response: Operation;
  };
  "vmmigration.projects.locations.sources.migratingVms.pauseMigration": {
    path: { migratingVm: string };
    query: Record<string, never>;
    body: PauseMigrationRequest;
    response: Operation;
  };
  "vmmigration.projects.locations.sources.migratingVms.resumeMigration": {
    path: { migratingVm: string };
    query: Record<string, never>;
    body: ResumeMigrationRequest;
    response: Operation;
  };
  "vmmigration.projects.locations.sources.migratingVms.startMigration": {
    path: { migratingVm: string };
    query: Record<string, never>;
    body: StartMigrationRequest;
    response: Operation;
  };
  "vmmigration.projects.locations.targetProjects.delete": {
    path: { name: string };
    query: CreateQuery;
    body: never;
    response: Operation;
  };
  "vmmigration.projects.locations.targetProjects.get": {
    path: { name: string };
    query: ViewQuery;
    body: never;
    response: TargetProject;
  };
  "vmmigration.projects.locations.targetProjects.patch": {
    path: { name: string };
    query: CreateQuery & { updateMask?: string };
    body: TargetProject;
    response: Operation;
  };
  "vmmigration.projects.locations.list": {
    path: { name: string };
    query: FilterQuery & PageQuery;
    body: never;
    response: ListLocationsResponse;
  };
  "vmmigration.projects.locations.operations.list": {
    path: { name: string };
    query: FilterQuery & PageQuery;
    body: never;
    response: ListOperationsResponse;
  };
  "vmmigration.projects.locations.sources.migratingVms.cutoverJobs.cancel": {
    path: { name: string };
    query: Record<string, never>;
    body: CancelCutoverJobRequest;
    response: Operation;
  };
  "vmmigration.projects.locations.sources.migratingVms.cloneJobs.list": {
    path: { parent: string };
    query: FilterQuery & PageQuery;
    body: never;
    response: { cloneJobs?: CloneJob[]; nextPageToken?: string; unreachable?: string[] };
  };
  "vmmigration.projects.locations.sources.migratingVms.cloneJobs.create": {
    path: { parent: string };
    query: CreateQuery & { cloneJobId?: string };
    body: CloneJob;
    response: Operation;
  };
  "vmmigration.projects.locations.sources.migratingVms.cutoverJobs.list": {
    path: { parent: string };
    query: FilterQuery & PageQuery;
    body: never;
    response: { cutoverJobs?: CutoverJob[]; nextPageToken?: string; unreachable?: string[] };
  };
  "vmmigration.projects.locations.sources.migratingVms.cutoverJobs.create": {
    path: { parent: string };
    query: CreateQuery & { cutoverJobId?: string };
    body: CutoverJob;
    response: Operation;
  };
  "vmmigration.projects.locations.sources.datacenterConnectors.list": {
    path: { parent: string };
    query: FilterQuery & PageQuery;
    body: never;
    response: {
      datacenterConnectors?: DatacenterConnector[];
      nextPageToken?: string;
      unreachable?: string[];
    };
  };
  "vmmigration.projects.locations.sources.datacenterConnectors.create": {
    path: { parent: string };
    query: CreateQuery & { datacenterConnectorId?: string };
    body: DatacenterConnector;
    response: Operation;
  };
  "vmmigration.projects.locations.groups.list": {
    path: { parent: string };
    query: FilterQuery & PageQuery;
    body: never;
    response: { groups?: Group[]; nextPageToken?: string; unreachable?: string[] };
  };
  "vmmigration.projects.locations.groups.create": {
    path: { parent: string };
    query: CreateQuery & { groupId?: string };
    body: Group;
    response: Operation;
  };
  "vmmigration.projects.locations.imageImports.imageImportJobs.list": {
    path: { parent: string };
    query: FilterQuery & PageQuery;
    body: never;
    response: {
      imageImportJobs?: ImageImportJob[];
      nextPageToken?: string;
      unreachable?: string[];
    };
  };
  "vmmigration.projects.locations.imageImports.list": {
    path: { parent: string };
    query: FilterQuery & PageQuery;
    body: never;
    response: { imageImports?: ImageImport[]; nextPageToken?: string; unreachable?: string[] };
  };
  "vmmigration.projects.locations.imageImports.create": {
    path: { parent: string };
    query: CreateQuery & { imageImportId?: string };
    body: ImageImport;
    response: Operation;
  };
  "vmmigration.projects.locations.sources.migratingVms.list": {
    path: { parent: string };
    query: FilterQuery & PageQuery & ViewQuery;
    body: never;
    response: { migratingVms?: MigratingVm[]; nextPageToken?: string; unreachable?: string[] };
  };
  "vmmigration.projects.locations.sources.migratingVms.create": {
    path: { parent: string };
    query: CreateQuery & { migratingVmId?: string };
    body: MigratingVm;
    response: Operation;
  };
  "vmmigration.projects.locations.sources.migratingVms.replicationCycles.list": {
    path: { parent: string };
    query: FilterQuery & PageQuery;
    body: never;
    response: {
      replicationCycles?: ReplicationCycle[];
      nextPageToken?: string;
      unreachable?: string[];
    };
  };
  "vmmigration.projects.locations.sources.list": {
    path: { parent: string };
    query: FilterQuery & PageQuery;
    body: never;
    response: { sources?: Source[]; nextPageToken?: string; unreachable?: string[] };
  };
  "vmmigration.projects.locations.sources.create": {
    path: { parent: string };
    query: CreateQuery & { sourceId?: string };
    body: Source;
    response: Operation;
  };
  "vmmigration.projects.locations.targetProjects.list": {
    path: { parent: string };
    query: FilterQuery & PageQuery;
    body: never;
    response: { targetProjects?: TargetProject[]; nextPageToken?: string; unreachable?: string[] };
  };
  "vmmigration.projects.locations.targetProjects.create": {
    path: { parent: string };
    query: CreateQuery & { targetProjectId?: string };
    body: TargetProject;
    response: Operation;
  };
  "vmmigration.projects.locations.sources.utilizationReports.list": {
    path: { parent: string };
    query: FilterQuery & PageQuery & ViewQuery;
    body: never;
    response: {
      utilizationReports?: UtilizationReport[];
      nextPageToken?: string;
      unreachable?: string[];
    };
  };
  "vmmigration.projects.locations.sources.utilizationReports.create": {
    path: { parent: string };
    query: CreateQuery & { utilizationReportId?: string };
    body: UtilizationReport;
    response: Operation;
  };
  "vmmigration.projects.locations.sources.fetchInventory": {
    path: { source: string };
    query: PageQuery & { forceRefresh?: boolean };
    body: never;
    response: FetchInventoryResponse;
  };
}

/** Operation ids of the VM Migration API. */
export type OperationId = keyof Operations;
