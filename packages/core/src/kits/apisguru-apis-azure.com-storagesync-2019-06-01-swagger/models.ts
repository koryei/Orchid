/**
 * Typed models of the Storage Sync API.
 *
 * Resource identity, scope objects and request/response payloads are described
 * structurally: every field the OpenAPI document marks optional is optional,
 * and free-form ARM property bags are `Record<string, unknown>`.
 */

/** Any JSON value returned by the service. */
export type Json = unknown;

/** Identity fields shared by every ARM resource. */
export type ResourceIdentity = { readonly id?: string; readonly name?: string; readonly type?: string };

/* Scope types (path parameters). */
export type SubscriptionScope = { subscriptionId: string };
export type LocationScope = SubscriptionScope & { locationName: string };
export type ResourceGroupScope = SubscriptionScope & { resourceGroupName: string };
export type ResourceGroupLocationScope = ResourceGroupScope & { locationName: string };
export type ServiceScope = ResourceGroupScope & { storageSyncServiceName: string };
export type SyncGroupScope = ServiceScope & { syncGroupName: string };
export type CloudEndpointScope = SyncGroupScope & { cloudEndpointName: string };
export type ServerEndpointScope = SyncGroupScope & { serverEndpointName: string };
export type RegisteredServerScope = ServiceScope & { serverId: string };
export type WorkflowScope = ServiceScope & { workflowId: string };
export type OperationScope = ResourceGroupLocationScope & { workflowId: string; operationId: string };

/* Model types (structural, all fields optional except documented required ones). */
export type StorageSyncServiceProperties = {
  storageSyncServiceStatus?: number;
  storageSyncServiceUid?: string;
};
export type StorageSyncService = ResourceIdentity & {
  location?: string;
  tags?: Record<string, string>;
  properties?: StorageSyncServiceProperties;
};
export type StorageSyncServiceArray = { value?: StorageSyncService[] };
export type StorageSyncServiceCreateParameters = {
  location: string;
  tags?: Record<string, string>;
  properties?: Record<string, Json>;
};
export type StorageSyncServiceUpdateParameters = {
  tags?: Record<string, string>;
  properties?: Record<string, Json>;
};
export type SyncGroupProperties = { syncGroupStatus?: string; uniqueId?: string };
export type SyncGroup = ResourceIdentity & { properties?: SyncGroupProperties };
export type SyncGroupArray = { value?: SyncGroup[] };
export type SyncGroupCreateParameters = { properties?: Record<string, Json> };
export type CloudEndpointProperties = Record<string, Json>;
export type CloudEndpoint = ResourceIdentity & { properties?: CloudEndpointProperties };
export type CloudEndpointArray = { value?: CloudEndpoint[] };
export type CloudEndpointCreateParameters = { properties?: CloudEndpointProperties };
export type BackupRequest = { azureFileShare?: string };
export type PostBackupResponseProperties = { cloudEndpointName?: string };
export type PostBackupResponse = { backupMetadata?: PostBackupResponseProperties };
export type RestoreFileSpec = { isdir?: boolean; path?: string };
export type PreRestoreRequest = {
  azureFileShareUri?: string;
  backupMetadataPropertyBag?: string;
  partition?: string;
  pauseWaitForSyncDrainTimePeriodInSeconds?: number;
  replicaGroup?: string;
  requestId?: string;
  restoreFileSpec?: RestoreFileSpec[];
  sourceAzureFileShareUri?: string;
  status?: string;
};
export type PostRestoreRequest = {
  azureFileShareUri?: string;
  failedFileList?: string;
  partition?: string;
  replicaGroup?: string;
  requestId?: string;
  restoreFileSpec?: RestoreFileSpec[];
  sourceAzureFileShareUri?: string;
  status?: string;
};
export type TriggerChangeDetectionParameters = {
  changeDetectionMode?: "Default" | "Recursive";
  directoryPath?: string;
  paths?: string[];
};
export type RecallActionParameters = { pattern?: string; recallPath?: string };
export type RegisteredServerProperties = Record<string, Json>;
export type RegisteredServer = ResourceIdentity & { properties?: RegisteredServerProperties };
export type RegisteredServerArray = { value?: RegisteredServer[] };
export type RegisteredServerCreateParameters = { properties?: RegisteredServerProperties };
export type TriggerRolloverRequest = { serverCertificate?: string };
export type ServerEndpointProperties = Record<string, Json>;
export type ServerEndpoint = ResourceIdentity & { properties?: ServerEndpointProperties };
export type ServerEndpointArray = { value?: ServerEndpoint[] };
export type ServerEndpointCreateParameters = { properties?: ServerEndpointProperties };
export type ServerEndpointUpdateParameters = { properties?: ServerEndpointProperties };
export type WorkflowProperties = {
  lastOperationId?: string;
  lastStepName?: string;
  operation?: "do" | "undo" | "cancel";
  status?: "active" | "expired" | "succeeded" | "aborted" | "failed";
  steps?: string;
};
export type Workflow = ResourceIdentity & { properties?: WorkflowProperties };
export type WorkflowArray = { value?: Workflow[] };
export type OperationDisplayInfo = {
  description?: string;
  operation?: string;
  provider?: string;
  resource?: string;
};
export type OperationEntity = { display?: OperationDisplayInfo; name?: string; origin?: string };
export type OperationEntityListResult = { nextLink?: string; value?: OperationEntity[] };
export type StorageSyncApiError = {
  code?: string;
  message?: string;
  target?: string;
  details?: { code?: string; message?: string; target?: string };
};
export type StorageSyncError = { error?: StorageSyncApiError; innererror?: StorageSyncApiError };
export type OperationStatus = {
  endTime?: string;
  error?: StorageSyncApiError;
  name?: string;
  startTime?: string;
  status?: string;
};
export type CheckNameAvailabilityParameters = {
  name: string;
  type: "Microsoft.StorageSync/storageSyncServices";
};
export type CheckNameAvailabilityResult = {
  message?: string;
  nameAvailable?: boolean;
  reason?: "Invalid" | "AlreadyExists";
};
