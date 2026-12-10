/**
 * Zero-dependency TypeScript SDK for the Microsoft Storage Sync API
 * (`apisguru-apis-azure.com-storagesync-2018-10-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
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

/** Arbitrary JSON object payload. */
export type JsonObject = Record<string, unknown>;

/* ------------------------------------------------------------------ */
/* Path templates (identical to the OpenAPI document)                  */
/* ------------------------------------------------------------------ */

const P_OPERATIONS = "/providers/Microsoft.StorageSync/operations";
const P_CHECK_NAME_AVAILABILITY =
  "/subscriptions/{subscriptionId}/providers/Microsoft.StorageSync/locations/{locationName}/checkNameAvailability";
const P_SERVICES_BY_SUBSCRIPTION =
  "/subscriptions/{subscriptionId}/providers/Microsoft.StorageSync/storageSyncServices";
const P_SERVICES_BY_RESOURCE_GROUP =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.StorageSync/storageSyncServices";
const P_STORAGE_SYNC_SERVICE = `${P_SERVICES_BY_RESOURCE_GROUP}/{storageSyncServiceName}`;
const P_REGISTERED_SERVERS = `${P_STORAGE_SYNC_SERVICE}/registeredServers`;
const P_REGISTERED_SERVER = `${P_REGISTERED_SERVERS}/{serverId}`;
const P_TRIGGER_ROLLOVER = `${P_REGISTERED_SERVER}/triggerRollover`;
const P_SYNC_GROUPS = `${P_STORAGE_SYNC_SERVICE}/syncGroups`;
const P_SYNC_GROUP = `${P_SYNC_GROUPS}/{syncGroupName}`;
const P_CLOUD_ENDPOINTS = `${P_SYNC_GROUP}/cloudEndpoints`;
const P_CLOUD_ENDPOINT = `${P_CLOUD_ENDPOINTS}/{cloudEndpointName}`;
const P_SERVER_ENDPOINTS = `${P_SYNC_GROUP}/serverEndpoints`;
const P_SERVER_ENDPOINT = `${P_SERVER_ENDPOINTS}/{serverEndpointName}`;
const P_WORKFLOWS = `${P_STORAGE_SYNC_SERVICE}/workflows`;
const P_WORKFLOW = `${P_WORKFLOWS}/{workflowId}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = (
  [
    ["GET", P_OPERATIONS, "Operations_List"],
    ["POST", P_CHECK_NAME_AVAILABILITY, "StorageSyncServices_CheckNameAvailability"],
    ["GET", P_SERVICES_BY_SUBSCRIPTION, "StorageSyncServices_ListBySubscription"],
    ["GET", P_SERVICES_BY_RESOURCE_GROUP, "StorageSyncServices_ListByResourceGroup"],
    ["DELETE", P_STORAGE_SYNC_SERVICE, "StorageSyncServices_Delete"],
    ["GET", P_STORAGE_SYNC_SERVICE, "StorageSyncServices_Get"],
    ["PATCH", P_STORAGE_SYNC_SERVICE, "StorageSyncServices_Update"],
    ["PUT", P_STORAGE_SYNC_SERVICE, "StorageSyncServices_Create"],
    ["GET", P_REGISTERED_SERVERS, "RegisteredServers_ListByStorageSyncService"],
    ["DELETE", P_REGISTERED_SERVER, "RegisteredServers_Delete"],
    ["GET", P_REGISTERED_SERVER, "RegisteredServers_Get"],
    ["PUT", P_REGISTERED_SERVER, "RegisteredServers_Create"],
    ["POST", P_TRIGGER_ROLLOVER, "RegisteredServers_triggerRollover"],
    ["GET", P_SYNC_GROUPS, "SyncGroups_ListByStorageSyncService"],
    ["DELETE", P_SYNC_GROUP, "SyncGroups_Delete"],
    ["GET", P_SYNC_GROUP, "SyncGroups_Get"],
    ["PUT", P_SYNC_GROUP, "SyncGroups_Create"],
    ["GET", P_CLOUD_ENDPOINTS, "CloudEndpoints_ListBySyncGroup"],
    ["DELETE", P_CLOUD_ENDPOINT, "CloudEndpoints_Delete"],
    ["GET", P_CLOUD_ENDPOINT, "CloudEndpoints_Get"],
    ["PUT", P_CLOUD_ENDPOINT, "CloudEndpoints_Create"],
    ["POST", `${P_CLOUD_ENDPOINT}/postbackup`, "CloudEndpoints_PostBackup"],
    ["POST", `${P_CLOUD_ENDPOINT}/postrestore`, "CloudEndpoints_PostRestore"],
    ["POST", `${P_CLOUD_ENDPOINT}/prebackup`, "CloudEndpoints_PreBackup"],
    ["POST", `${P_CLOUD_ENDPOINT}/prerestore`, "CloudEndpoints_PreRestore"],
    ["POST", `${P_CLOUD_ENDPOINT}/restoreheartbeat`, "CloudEndpoints_restoreheartbeat"],
    ["GET", P_SERVER_ENDPOINTS, "ServerEndpoints_ListBySyncGroup"],
    ["DELETE", P_SERVER_ENDPOINT, "ServerEndpoints_Delete"],
    ["GET", P_SERVER_ENDPOINT, "ServerEndpoints_Get"],
    ["PATCH", P_SERVER_ENDPOINT, "ServerEndpoints_Update"],
    ["PUT", P_SERVER_ENDPOINT, "ServerEndpoints_Create"],
    ["POST", `${P_SERVER_ENDPOINT}/recallAction`, "ServerEndpoints_recallAction"],
    ["GET", P_WORKFLOWS, "Workflows_ListByStorageSyncService"],
    ["GET", P_WORKFLOW, "Workflows_Get"],
    ["POST", `${P_WORKFLOW}/abort`, "Workflows_Abort"],
  ] as const
).map(([method, path, operationId]) => ({ method, path, operationId }));

/* ------------------------------------------------------------------ */
/* Model types                                                         */
/* ------------------------------------------------------------------ */

/** Common ARM resource envelope fields. */
export interface AzureResourceBase {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** Display information of an operation. */
export interface OperationDisplayInfo {
  readonly description?: string;
  readonly operation?: string;
  readonly provider?: string;
  readonly resource?: string;
}

/** One supported operation. */
export interface OperationEntity {
  readonly display?: OperationDisplayInfo;
  readonly name?: string;
  readonly origin?: string;
}

/** Paged list of operations. */
export interface OperationEntityListResult {
  readonly nextLink?: string;
  readonly value?: readonly OperationEntity[];
}

/** Parameters for a check name availability request. */
export interface CheckNameAvailabilityParameters {
  name: string;
  type: "Microsoft.StorageSync/storageSyncServices";
}

/** Result of a check name availability request. */
export interface CheckNameAvailabilityResult {
  readonly message?: string;
  readonly nameAvailable?: boolean;
  readonly reason?: "Invalid" | "AlreadyExists";
}

/** Error details of the Storage Sync resource provider. */
export interface StorageSyncErrorDetails {
  readonly code?: string;
  readonly message?: string;
  readonly target?: string;
}

/** Error payload of the Storage Sync resource provider. */
export interface StorageSyncApiError {
  readonly code?: string;
  readonly details?: StorageSyncErrorDetails;
  readonly message?: string;
  readonly target?: string;
}

/** Top-level error envelope returned by the service. */
export interface StorageSyncError {
  readonly error?: StorageSyncApiError;
  readonly innererror?: StorageSyncApiError;
}

/** Storage Sync service properties. */
export interface StorageSyncServiceProperties {
  readonly storageSyncServiceStatus?: number;
  readonly storageSyncServiceUid?: string;
}

/** A Storage Sync service resource. */
export interface StorageSyncService extends AzureResourceBase {
  readonly location?: string;
  readonly properties?: StorageSyncServiceProperties;
  readonly tags?: Record<string, string>;
}

/** Array of Storage Sync services. */
export interface StorageSyncServiceArray {
  readonly value?: readonly StorageSyncService[];
}

/** Body used when creating a Storage Sync service. */
export interface StorageSyncServiceCreateParameters {
  location: string;
  properties?: JsonObject;
  tags?: Record<string, string>;
}

/** Body used when patching a Storage Sync service. */
export interface StorageSyncServiceUpdateParameters {
  properties?: JsonObject;
  tags?: Record<string, string>;
}

/** Properties of a registered server. */
export interface RegisteredServerProperties {
  readonly agentVersion?: string;
  readonly clusterId?: string;
  readonly clusterName?: string;
  readonly discoveryEndpointUri?: string;
  readonly friendlyName?: string;
  readonly lastHeartBeat?: string;
  readonly lastOperationName?: string;
  readonly lastWorkflowId?: string;
  readonly managementEndpointUri?: string;
  readonly monitoringConfiguration?: string;
  readonly provisioningState?: string;
  readonly resourceLocation?: string;
  readonly serverCertificate?: string;
  readonly serverId?: string;
  readonly serverManagementErrorCode?: number;
  readonly serverOSVersion?: string;
  readonly serverRole?: string;
  readonly serviceLocation?: string;
  readonly storageSyncServiceUid?: string;
}

/** A registered server resource. */
export interface RegisteredServer extends AzureResourceBase {
  readonly properties?: RegisteredServerProperties;
}

/** Array of registered servers. */
export interface RegisteredServerArray {
  readonly value?: readonly RegisteredServer[];
}

/** Body used when registering a server. */
export interface RegisteredServerCreateParameters {
  properties?: JsonObject;
}

/** Body used when triggering certificate rollover. */
export interface TriggerRolloverRequest {
  serverCertificate?: string;
}

/** Sync group properties. */
export interface SyncGroupProperties {
  readonly syncGroupStatus?: string;
  readonly uniqueId?: string;
}

/** A sync group resource. */
export interface SyncGroup extends AzureResourceBase {
  readonly properties?: SyncGroupProperties;
}

/** Array of sync groups. */
export interface SyncGroupArray {
  readonly value?: readonly SyncGroup[];
}

/** Body used when creating a sync group. */
export interface SyncGroupCreateParameters {
  properties?: JsonObject;
}

/** Cloud endpoint properties. */
export interface CloudEndpointProperties {
  readonly backupEnabled?: string;
  readonly friendlyName?: string;
  readonly lastOperationName?: string;
  readonly lastWorkflowId?: string;
  readonly partnershipId?: string;
  readonly provisioningState?: string;
  readonly storageAccountResourceId?: string;
  readonly storageAccountShareName?: string;
  readonly storageAccountTenantId?: string;
}

/** A cloud endpoint resource. */
export interface CloudEndpoint extends AzureResourceBase {
  readonly properties?: CloudEndpointProperties;
}

/** Array of cloud endpoints. */
export interface CloudEndpointArray {
  readonly value?: readonly CloudEndpoint[];
}

/** Body used when creating a cloud endpoint. */
export interface CloudEndpointCreateParameters {
  properties?: {
    storageAccountResourceId?: string;
    storageAccountShareName?: string;
    storageAccountTenantId?: string;
  };
}

/** Body of a backup request. */
export interface BackupRequest {
  azureFileShare?: string;
}

/** Post backup response properties. */
export interface PostBackupResponseProperties {
  readonly cloudEndpointName?: string;
}

/** Post backup response. */
export interface PostBackupResponse {
  readonly backupMetadata?: PostBackupResponseProperties;
}

/** Restore file specification entry. */
export interface RestoreFileSpec {
  readonly isdir?: boolean;
  path?: string;
}

/** Body of a pre restore request. */
export interface PreRestoreRequest {
  azureFileShareUri?: string;
  backupMetadataPropertyBag?: string;
  partition?: string;
  pauseWaitForSyncDrainTimePeriodInSeconds?: number;
  replicaGroup?: string;
  requestId?: string;
  restoreFileSpec?: readonly RestoreFileSpec[];
  sourceAzureFileShareUri?: string;
  status?: string;
}

/** Body of a post restore request. */
export interface PostRestoreRequest {
  azureFileShareUri?: string;
  failedFileList?: string;
  partition?: string;
  replicaGroup?: string;
  requestId?: string;
  restoreFileSpec?: readonly RestoreFileSpec[];
  sourceAzureFileShareUri?: string;
  status?: string;
}

/** Body of a recall action request. */
export interface RecallActionParameters {
  pattern?: string;
  recallPath?: string;
}

/** Feature switch values used by server endpoints. */
export type FeatureStatus = "on" | "off";

/** Health states reported for server endpoints. */
export type HealthState =
  | "Healthy"
  | "Error"
  | "SyncBlockedForRestore"
  | "SyncBlockedForChangeDetectionPostRestore"
  | "NoActivity";

/** Sync progress directions. */
export type ProgressType = "none" | "initialize" | "download" | "upload" | "recall";

/** Direction of a workflow operation. */
export type OperationDirection = "do" | "undo" | "cancel";

/** Lifecycle status of a workflow. */
export type WorkflowStatus = "active" | "expired" | "succeeded" | "aborted" | "failed";

/** Offline data transfer states. */
export type OfflineDataTransferState = "InProgress" | "Stopping" | "NotRunning" | "Complete";

/** Sync session status. */
export interface SyncSessionStatus {
  readonly lastSyncPerItemErrorCount?: number;
  readonly lastSyncResult?: number;
  readonly lastSyncSuccessTimestamp?: string;
  readonly lastSyncTimestamp?: string;
}

/** Sync progress status. */
export interface SyncProgressStatus {
  readonly appliedBytes?: number;
  readonly appliedItemCount?: number;
  readonly perItemErrorCount?: number;
  readonly progressTimestamp?: string;
  readonly syncDirection?: ProgressType;
  readonly totalBytes?: number;
  readonly totalItemCount?: number;
}

/** Server endpoint health. */
export interface ServerEndpointHealth {
  readonly combinedHealth?: HealthState;
  readonly currentProgress?: SyncProgressStatus;
  readonly downloadHealth?: HealthState;
  readonly downloadStatus?: SyncSessionStatus;
  readonly lastUpdatedTimestamp?: string;
  readonly offlineDataTransferStatus?: OfflineDataTransferState;
  readonly uploadHealth?: HealthState;
  readonly uploadStatus?: SyncSessionStatus;
}

/** Server endpoint properties. */
export interface ServerEndpointProperties {
  readonly cloudTiering?: FeatureStatus;
  readonly friendlyName?: string;
  readonly lastOperationName?: string;
  readonly lastWorkflowId?: string;
  readonly offlineDataTransfer?: FeatureStatus;
  readonly offlineDataTransferShareName?: string;
  readonly offlineDataTransferStorageAccountResourceId?: string;
  readonly offlineDataTransferStorageAccountTenantId?: string;
  readonly provisioningState?: string;
  readonly serverLocalPath?: string;
  readonly serverResourceId?: string;
  readonly syncStatus?: ServerEndpointHealth;
  readonly tierFilesOlderThanDays?: number;
  readonly volumeFreeSpacePercent?: number;
}

/** A server endpoint resource. */
export interface ServerEndpoint extends AzureResourceBase {
  readonly properties?: ServerEndpointProperties;
}

/** Array of server endpoints. */
export interface ServerEndpointArray {
  readonly value?: readonly ServerEndpoint[];
}

/** Body used when creating a server endpoint. */
export interface ServerEndpointCreateParameters {
  properties?: {
    cloudTiering?: FeatureStatus;
    friendlyName?: string;
    offlineDataTransfer?: FeatureStatus;
    offlineDataTransferShareName?: string;
    serverLocalPath?: string;
    serverResourceId?: string;
    tierFilesOlderThanDays?: number;
    volumeFreeSpacePercent?: number;
  };
}

/** Body used when patching a server endpoint. */
export interface ServerEndpointUpdateParameters {
  properties?: {
    cloudTiering?: FeatureStatus;
    offlineDataTransfer?: FeatureStatus;
    offlineDataTransferShareName?: string;
    tierFilesOlderThanDays?: number;
    volumeFreeSpacePercent?: number;
  };
}

/** Workflow properties. */
export interface WorkflowProperties {
  readonly lastOperationId?: string;
  readonly lastStepName?: string;
  readonly operation?: OperationDirection;
  readonly status?: WorkflowStatus;
  readonly steps?: string;
}

/** A workflow resource. */
export interface Workflow extends AzureResourceBase {
  readonly properties?: WorkflowProperties;
}

/** Array of workflows. */
export interface WorkflowArray {
  readonly value?: readonly Workflow[];
}

/* ------------------------------------------------------------------ */
/* Request parameter types                                             */
/* ------------------------------------------------------------------ */

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Parameters shared by every operation: API version. */
export interface ApiVersionParams {
  apiVersion?: string;
}

/** Parameters addressing a subscription. */
export interface SubscriptionParams extends ApiVersionParams {
  subscriptionId: string;
}

/** Parameters addressing a resource group. */
export interface ResourceGroupParams extends SubscriptionParams {
  resourceGroupName: string;
}

/** Parameters addressing a Storage Sync service. */
export interface ServiceParams extends ResourceGroupParams {
  storageSyncServiceName: string;
}

/** Parameters addressing a registered server. */
export interface RegisteredServerParams extends ServiceParams {
  serverId: string;
}

/** Parameters addressing a sync group. */
export interface SyncGroupParams extends ServiceParams {
  syncGroupName: string;
}

/** Parameters addressing a cloud endpoint. */
export interface CloudEndpointParams extends SyncGroupParams {
  cloudEndpointName: string;
}

/** Parameters addressing a server endpoint. */
export interface ServerEndpointParams extends SyncGroupParams {
  serverEndpointName: string;
}

/** Parameters addressing a workflow. */
export interface WorkflowParams extends ServiceParams {
  workflowId: string;
}

/** Parameters addressing a location-scoped name availability check. */
export interface CheckNameAvailabilityParams extends SubscriptionParams {
  locationName: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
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

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2018-10-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function fillPath(template: string, params: object): string {
  const lookup = params as Record<string, unknown>;
  return template.replace(/\{([^}]+)\}/g, (_match: string, name: string): string => {
    const value = lookup[name];
    if (typeof value !== "string" || value.length === 0) {
      throw new Error(`Missing required path parameter: ${name}`);
    }
    return encodeURIComponent(value);
  });
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

/**
 * Typed client for the Microsoft Storage Sync API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const services = await client.storageSyncServicesListBySubscription({ subscriptionId: "sub" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /providers/Microsoft.StorageSync/operations` — list available operations. */
  async operationsList(params: ApiVersionParams = {}, options: RequestOptions = {}): Promise<OperationEntityListResult> {
    return this.op("GET", P_OPERATIONS, params, undefined, options);
  }

  /** `POST .../locations/{locationName}/checkNameAvailability` — check namespace name availability. */
  async storageSyncServicesCheckNameAvailability(
    params: CheckNameAvailabilityParams,
    body: CheckNameAvailabilityParameters,
    options: RequestOptions = {}
  ): Promise<CheckNameAvailabilityResult> {
    return this.op("POST", P_CHECK_NAME_AVAILABILITY, params, body, options);
  }

  /** `GET .../storageSyncServices` — list Storage Sync services in a subscription. */
  async storageSyncServicesListBySubscription(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<StorageSyncServiceArray> {
    return this.op("GET", P_SERVICES_BY_SUBSCRIPTION, params, undefined, options);
  }

  /** `GET .../resourceGroups/{resourceGroupName}/.../storageSyncServices` — list by resource group. */
  async storageSyncServicesListByResourceGroup(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<StorageSyncServiceArray> {
    return this.op("GET", P_SERVICES_BY_RESOURCE_GROUP, params, undefined, options);
  }

  /** `DELETE .../storageSyncServices/{storageSyncServiceName}` — delete a Storage Sync service. */
  async storageSyncServicesDelete(params: ServiceParams, options: RequestOptions = {}): Promise<void> {
    return this.op("DELETE", P_STORAGE_SYNC_SERVICE, params, undefined, options);
  }

  /** `GET .../storageSyncServices/{storageSyncServiceName}` — get a Storage Sync service. */
  async storageSyncServicesGet(params: ServiceParams, options: RequestOptions = {}): Promise<StorageSyncService> {
    return this.op("GET", P_STORAGE_SYNC_SERVICE, params, undefined, options);
  }

  /** `PATCH .../storageSyncServices/{storageSyncServiceName}` — patch a Storage Sync service. */
  async storageSyncServicesUpdate(
    params: ServiceParams,
    body: StorageSyncServiceUpdateParameters,
    options: RequestOptions = {}
  ): Promise<StorageSyncService> {
    return this.op("PATCH", P_STORAGE_SYNC_SERVICE, params, body, options);
  }

  /** `PUT .../storageSyncServices/{storageSyncServiceName}` — create a Storage Sync service. */
  async storageSyncServicesCreate(
    params: ServiceParams,
    body: StorageSyncServiceCreateParameters,
    options: RequestOptions = {}
  ): Promise<StorageSyncService> {
    return this.op("PUT", P_STORAGE_SYNC_SERVICE, params, body, options);
  }

  /** `GET .../registeredServers` — list registered servers of a Storage Sync service. */
  async registeredServersListByStorageSyncService(
    params: ServiceParams,
    options: RequestOptions = {}
  ): Promise<RegisteredServerArray> {
    return this.op("GET", P_REGISTERED_SERVERS, params, undefined, options);
  }

  /** `DELETE .../registeredServers/{serverId}` — delete a registered server. */
  async registeredServersDelete(params: RegisteredServerParams, options: RequestOptions = {}): Promise<void> {
    return this.op("DELETE", P_REGISTERED_SERVER, params, undefined, options);
  }

  /** `GET .../registeredServers/{serverId}` — get a registered server. */
  async registeredServersGet(
    params: RegisteredServerParams,
    options: RequestOptions = {}
  ): Promise<RegisteredServer> {
    return this.op("GET", P_REGISTERED_SERVER, params, undefined, options);
  }

  /** `PUT .../registeredServers/{serverId}` — register a server. */
  async registeredServersCreate(
    params: RegisteredServerParams,
    body: RegisteredServerCreateParameters,
    options: RequestOptions = {}
  ): Promise<RegisteredServer> {
    return this.op("PUT", P_REGISTERED_SERVER, params, body, options);
  }

  /** `POST .../registeredServers/{serverId}/triggerRollover` — trigger certificate rollover. */
  async registeredServersTriggerRollover(
    params: RegisteredServerParams,
    body: TriggerRolloverRequest,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.op("POST", P_TRIGGER_ROLLOVER, params, body, options);
  }

  /** `GET .../syncGroups` — list sync groups of a Storage Sync service. */
  async syncGroupsListByStorageSyncService(
    params: ServiceParams,
    options: RequestOptions = {}
  ): Promise<SyncGroupArray> {
    return this.op("GET", P_SYNC_GROUPS, params, undefined, options);
  }

  /** `DELETE .../syncGroups/{syncGroupName}` — delete a sync group. */
  async syncGroupsDelete(params: SyncGroupParams, options: RequestOptions = {}): Promise<void> {
    return this.op("DELETE", P_SYNC_GROUP, params, undefined, options);
  }

  /** `GET .../syncGroups/{syncGroupName}` — get a sync group. */
  async syncGroupsGet(params: SyncGroupParams, options: RequestOptions = {}): Promise<SyncGroup> {
    return this.op("GET", P_SYNC_GROUP, params, undefined, options);
  }

  /** `PUT .../syncGroups/{syncGroupName}` — create a sync group. */
  async syncGroupsCreate(
    params: SyncGroupParams,
    body: SyncGroupCreateParameters,
    options: RequestOptions = {}
  ): Promise<SyncGroup> {
    return this.op("PUT", P_SYNC_GROUP, params, body, options);
  }

  /** `GET .../cloudEndpoints` — list cloud endpoints of a sync group. */
  async cloudEndpointsListBySyncGroup(
    params: SyncGroupParams,
    options: RequestOptions = {}
  ): Promise<CloudEndpointArray> {
    return this.op("GET", P_CLOUD_ENDPOINTS, params, undefined, options);
  }

  /** `DELETE .../cloudEndpoints/{cloudEndpointName}` — delete a cloud endpoint. */
  async cloudEndpointsDelete(params: CloudEndpointParams, options: RequestOptions = {}): Promise<void> {
    return this.op("DELETE", P_CLOUD_ENDPOINT, params, undefined, options);
  }

  /** `GET .../cloudEndpoints/{cloudEndpointName}` — get a cloud endpoint. */
  async cloudEndpointsGet(
    params: CloudEndpointParams,
    options: RequestOptions = {}
  ): Promise<CloudEndpoint> {
    return this.op("GET", P_CLOUD_ENDPOINT, params, undefined, options);
  }

  /** `PUT .../cloudEndpoints/{cloudEndpointName}` — create a cloud endpoint. */
  async cloudEndpointsCreate(
    params: CloudEndpointParams,
    body: CloudEndpointCreateParameters,
    options: RequestOptions = {}
  ): Promise<CloudEndpoint> {
    return this.op("PUT", P_CLOUD_ENDPOINT, params, body, options);
  }

  /** `POST .../cloudEndpoints/{cloudEndpointName}/postbackup` — post backup. */
  async cloudEndpointsPostBackup(
    params: CloudEndpointParams,
    body: BackupRequest,
    options: RequestOptions = {}
  ): Promise<PostBackupResponse> {
    return this.op("POST", `${P_CLOUD_ENDPOINT}/postbackup`, params, body, options);
  }

  /** `POST .../cloudEndpoints/{cloudEndpointName}/postrestore` — post restore. */
  async cloudEndpointsPostRestore(
    params: CloudEndpointParams,
    body: PostRestoreRequest,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.op("POST", `${P_CLOUD_ENDPOINT}/postrestore`, params, body, options);
  }

  /** `POST .../cloudEndpoints/{cloudEndpointName}/prebackup` — pre backup. */
  async cloudEndpointsPreBackup(
    params: CloudEndpointParams,
    body: BackupRequest,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.op("POST", `${P_CLOUD_ENDPOINT}/prebackup`, params, body, options);
  }

  /** `POST .../cloudEndpoints/{cloudEndpointName}/prerestore` — pre restore. */
  async cloudEndpointsPreRestore(
    params: CloudEndpointParams,
    body: PreRestoreRequest,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.op("POST", `${P_CLOUD_ENDPOINT}/prerestore`, params, body, options);
  }

  /** `POST .../cloudEndpoints/{cloudEndpointName}/restoreheartbeat` — restore heartbeat. */
  async cloudEndpointsRestoreHeartbeat(
    params: CloudEndpointParams,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.op("POST", `${P_CLOUD_ENDPOINT}/restoreheartbeat`, params, undefined, options);
  }

  /** `GET .../serverEndpoints` — list server endpoints of a sync group. */
  async serverEndpointsListBySyncGroup(
    params: SyncGroupParams,
    options: RequestOptions = {}
  ): Promise<ServerEndpointArray> {
    return this.op("GET", P_SERVER_ENDPOINTS, params, undefined, options);
  }

  /** `DELETE .../serverEndpoints/{serverEndpointName}` — delete a server endpoint. */
  async serverEndpointsDelete(params: ServerEndpointParams, options: RequestOptions = {}): Promise<void> {
    return this.op("DELETE", P_SERVER_ENDPOINT, params, undefined, options);
  }

  /** `GET .../serverEndpoints/{serverEndpointName}` — get a server endpoint. */
  async serverEndpointsGet(
    params: ServerEndpointParams,
    options: RequestOptions = {}
  ): Promise<ServerEndpoint> {
    return this.op("GET", P_SERVER_ENDPOINT, params, undefined, options);
  }

  /** `PATCH .../serverEndpoints/{serverEndpointName}` — patch a server endpoint. */
  async serverEndpointsUpdate(
    params: ServerEndpointParams,
    body: ServerEndpointUpdateParameters,
    options: RequestOptions = {}
  ): Promise<ServerEndpoint> {
    return this.op("PATCH", P_SERVER_ENDPOINT, params, body, options);
  }

  /** `PUT .../serverEndpoints/{serverEndpointName}` — create a server endpoint. */
  async serverEndpointsCreate(
    params: ServerEndpointParams,
    body: ServerEndpointCreateParameters,
    options: RequestOptions = {}
  ): Promise<ServerEndpoint> {
    return this.op("PUT", P_SERVER_ENDPOINT, params, body, options);
  }

  /** `POST .../serverEndpoints/{serverEndpointName}/recallAction` — recall a server endpoint. */
  async serverEndpointsRecallAction(
    params: ServerEndpointParams,
    body: RecallActionParameters,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.op("POST", `${P_SERVER_ENDPOINT}/recallAction`, params, body, options);
  }

  /** `GET .../workflows` — list workflows of a Storage Sync service. */
  async workflowsListByStorageSyncService(
    params: ServiceParams,
    options: RequestOptions = {}
  ): Promise<WorkflowArray> {
    return this.op("GET", P_WORKFLOWS, params, undefined, options);
  }

  /** `GET .../workflows/{workflowId}` — get a workflow. */
  async workflowsGet(params: WorkflowParams, options: RequestOptions = {}): Promise<Workflow> {
    return this.op("GET", P_WORKFLOW, params, undefined, options);
  }

  /** `POST .../workflows/{workflowId}/abort` — abort a workflow. */
  async workflowsAbort(params: WorkflowParams, options: RequestOptions = {}): Promise<void> {
    return this.op("POST", `${P_WORKFLOW}/abort`, params, undefined, options);
  }

  private op<T>(
    method: string,
    template: string,
    params: ApiVersionParams,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const path = fillPath(template, params);
    return this.request<T>(
      method,
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = error;
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${method} ${path}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
