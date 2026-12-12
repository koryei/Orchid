/**
 * Public types of the Microsoft Storage Sync SDK.
 *
 * Split out of `client.ts` so the request logic stays small and reviewable;
 * `client.ts` re-exports everything here.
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

/** Common query parameter shared by every operation. */
export interface ApiVersionParam {
  apiVersion?: string;
}

/** Subscription-scoped operations. */
export interface SubscriptionParams extends ApiVersionParam {
  subscriptionId: string;
}

/** Resource-group-scoped operations. */
export interface ResourceGroupParams extends SubscriptionParams {
  resourceGroupName: string;
}

/** Storage Sync Service scoped operations. */
export interface StorageSyncServiceParams extends ResourceGroupParams {
  storageSyncServiceName: string;
}

/** Sync Group scoped operations. */
export interface SyncGroupParams extends StorageSyncServiceParams {
  syncGroupName: string;
}

/** Cloud Endpoint scoped operations. */
export interface CloudEndpointParams extends SyncGroupParams {
  cloudEndpointName: string;
}

/** Server Endpoint scoped operations. */
export interface ServerEndpointParams extends SyncGroupParams {
  serverEndpointName: string;
}

/** Registered Server scoped operations. */
export interface RegisteredServerParams extends StorageSyncServiceParams {
  serverId: string;
}

/** Workflow scoped operations. */
export interface WorkflowParams extends StorageSyncServiceParams {
  workflowId: string;
}

/** Location scoped name-availability check. */
export interface CheckNameAvailabilityParams extends SubscriptionParams {
  locationName: string;
}

/** Operation status lookup (scoped to a resource group and a location). */
export interface OperationStatusParams extends ResourceGroupParams {
  locationName: string;
  workflowId: string;
  operationId: string;
}

/** Base resource fields shared by every ARM proxy resource. */
export interface ResourceBase {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** Storage Sync Service properties. */
export interface StorageSyncServiceProperties {
  storageSyncServiceStatus?: number;
  storageSyncServiceUid?: string;
}

/** Storage Sync Service resource. */
export interface StorageSyncService extends ResourceBase {
  location?: string;
  tags?: Record<string, string>;
  properties?: StorageSyncServiceProperties;
}

/** Body of `StorageSyncServices_Create`. */
export interface StorageSyncServiceCreateParameters {
  location: string;
  tags?: Record<string, string>;
  properties?: Record<string, unknown>;
}

/** Body of `StorageSyncServices_Update`. */
export interface StorageSyncServiceUpdateParameters {
  tags?: Record<string, string>;
  properties?: Record<string, unknown>;
}

/** Collection of Storage Sync Services. */
export interface StorageSyncServiceArray {
  value?: StorageSyncService[];
}

/** Body of `StorageSyncServices_CheckNameAvailability`. */
export interface CheckNameAvailabilityParameters {
  name: string;
  type: "Microsoft.StorageSync/storageSyncServices";
}

/** Result of the name-availability check. */
export interface CheckNameAvailabilityResult {
  readonly message?: string;
  readonly nameAvailable?: boolean;
  readonly reason?: "Invalid" | "AlreadyExists";
}

/** Registered Server properties. */
export interface RegisteredServerProperties {
  agentVersion?: string;
  clusterId?: string;
  clusterName?: string;
  discoveryEndpointUri?: string;
  friendlyName?: string;
  lastHeartBeat?: string;
  lastOperationName?: string;
  lastWorkflowId?: string;
  managementEndpointUri?: string;
  monitoringConfiguration?: string;
  provisioningState?: string;
  resourceLocation?: string;
  serverCertificate?: string;
  serverId?: string;
  serverManagementErrorCode?: number;
  serverOSVersion?: string;
  serverRole?: string;
  serviceLocation?: string;
  storageSyncServiceUid?: string;
}

/** Registered Server resource. */
export interface RegisteredServer extends ResourceBase {
  properties?: RegisteredServerProperties;
}

/** Collection of Registered Servers. */
export interface RegisteredServerArray {
  value?: RegisteredServer[];
}

/** Body of `RegisteredServers_Create`. */
export interface RegisteredServerCreateParameters {
  properties?: RegisteredServerProperties;
}

/** Body of `RegisteredServers_triggerRollover`. */
export interface TriggerRolloverRequest {
  serverCertificate?: string;
}

/** Sync Group properties. */
export interface SyncGroupProperties {
  readonly syncGroupStatus?: string;
  uniqueId?: string;
}

/** Sync Group resource. */
export interface SyncGroup extends ResourceBase {
  properties?: SyncGroupProperties;
}

/** Collection of Sync Groups. */
export interface SyncGroupArray {
  value?: SyncGroup[];
}

/** Body of `SyncGroups_Create`. */
export interface SyncGroupCreateParameters {
  properties?: Record<string, unknown>;
}

/** Cloud Endpoint properties. */
export interface CloudEndpointProperties {
  azureFileShareName?: string;
  readonly backupEnabled?: string;
  friendlyName?: string;
  lastOperationName?: string;
  lastWorkflowId?: string;
  partnershipId?: string;
  provisioningState?: string;
  storageAccountResourceId?: string;
  storageAccountTenantId?: string;
}

/** Cloud Endpoint resource. */
export interface CloudEndpoint extends ResourceBase {
  properties?: CloudEndpointProperties;
}

/** Collection of Cloud Endpoints. */
export interface CloudEndpointArray {
  value?: CloudEndpoint[];
}

/** Body of `CloudEndpoints_Create`. */
export interface CloudEndpointCreateParameters {
  properties?: {
    azureFileShareName?: string;
    friendlyName?: string;
    storageAccountResourceId?: string;
    storageAccountTenantId?: string;
  };
}

/** Body of the pre/post backup actions. */
export interface BackupRequest {
  azureFileShare?: string;
}

/** Response of `CloudEndpoints_PostBackup`. */
export interface PostBackupResponse {
  backupMetadata?: { readonly cloudEndpointName?: string };
}

/** Body of `CloudEndpoints_PreRestore`. */
export interface PreRestoreRequest {
  azureFileShareUri?: string;
  backupMetadataPropertyBag?: string;
  partition?: string;
  pauseWaitForSyncDrainTimePeriodInSeconds?: number;
  replicaGroup?: string;
  requestId?: string;
  restoreFileSpec?: RestoreFileSpec[];
  sourceAzureFileShareUri?: string;
  status?: string;
}

/** Body of `CloudEndpoints_PostRestore`. */
export interface PostRestoreRequest {
  azureFileShareUri?: string;
  failedFileList?: string;
  partition?: string;
  replicaGroup?: string;
  requestId?: string;
  restoreFileSpec?: RestoreFileSpec[];
  sourceAzureFileShareUri?: string;
  status?: string;
}

/** One restore file specification entry. */
export interface RestoreFileSpec {
  readonly isdir?: boolean;
  path?: string;
}

/** Body of `CloudEndpoints_TriggerChangeDetection`. */
export interface TriggerChangeDetectionParameters {
  changeDetectionMode?: "Default" | "Recursive";
  directoryPath?: string;
  paths?: string[];
}

/** Health state of a sync session. */
export type HealthState =
  | "Healthy"
  | "Error"
  | "SyncBlockedForRestore"
  | "SyncBlockedForChangeDetectionPostRestore"
  | "NoActivity";

/** Sync status of a Server Endpoint. */
export interface ServerEndpointSyncStatus {
  combinedHealth?: HealthState;
  downloadHealth?: HealthState;
  uploadHealth?: HealthState;
  readonly lastUpdatedTimestamp?: string;
  offlineDataTransferStatus?: "InProgress" | "Stopping" | "NotRunning" | "Complete";
  syncActivity?: "Upload" | "Download" | "UploadAndDownload";
  readonly totalPersistentFilesNotSyncingCount?: number;
}

/** Server Endpoint properties. */
export interface ServerEndpointProperties {
  cloudTiering?: "on" | "off";
  friendlyName?: string;
  readonly lastOperationName?: string;
  readonly lastWorkflowId?: string;
  offlineDataTransfer?: "on" | "off";
  offlineDataTransferShareName?: string;
  readonly offlineDataTransferStorageAccountResourceId?: string;
  readonly offlineDataTransferStorageAccountTenantId?: string;
  readonly provisioningState?: string;
  serverLocalPath?: string;
  serverResourceId?: string;
  syncStatus?: ServerEndpointSyncStatus;
  tierFilesOlderThanDays?: number;
  volumeFreeSpacePercent?: number;
}

/** Server Endpoint resource. */
export interface ServerEndpoint extends ResourceBase {
  properties?: ServerEndpointProperties;
}

/** Collection of Server Endpoints. */
export interface ServerEndpointArray {
  value?: ServerEndpoint[];
}

/** Body of `ServerEndpoints_Create`. */
export interface ServerEndpointCreateParameters {
  properties?: ServerEndpointProperties;
}

/** Body of `ServerEndpoints_Update`. */
export interface ServerEndpointUpdateParameters {
  properties?: {
    cloudTiering?: "on" | "off";
    offlineDataTransfer?: "on" | "off";
    offlineDataTransferShareName?: string;
    tierFilesOlderThanDays?: number;
    volumeFreeSpacePercent?: number;
  };
}

/** Body of `ServerEndpoints_recallAction`. */
export interface RecallActionParameters {
  pattern?: string;
  recallPath?: string;
}

/** Workflow properties. */
export interface WorkflowProperties {
  lastOperationId?: string;
  lastStepName?: string;
  operation?: "do" | "undo" | "cancel";
  status?: "active" | "expired" | "succeeded" | "aborted" | "failed";
  steps?: string;
}

/** Workflow resource. */
export interface Workflow extends ResourceBase {
  properties?: WorkflowProperties;
}

/** Collection of Workflows. */
export interface WorkflowArray {
  value?: Workflow[];
}

/** Operation status object. */
export interface OperationStatus {
  readonly endTime?: string;
  error?: StorageSyncApiError;
  readonly name?: string;
  readonly startTime?: string;
  readonly status?: string;
}

/** List of operations supported by the resource provider. */
export interface OperationEntityListResult {
  nextLink?: string;
  value?: OperationEntity[];
}

/** One operation supported by the resource provider. */
export interface OperationEntity {
  display?: {
    description?: string;
    operation?: string;
    provider?: string;
    resource?: string;
  };
  name?: string;
  origin?: string;
}

/** Error type returned by the service. */
export interface StorageSyncApiError {
  code?: string;
  details?: { code?: string; message?: string; target?: string };
  message?: string;
  target?: string;
}

/** Error envelope returned by the service. */
export interface StorageSyncError {
  error?: StorageSyncApiError;
  innererror?: StorageSyncApiError;
}

/** Constructor options for `OrchidClient`. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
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

/** Error thrown for non-2xx responses or malformed payloads. */
export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}
