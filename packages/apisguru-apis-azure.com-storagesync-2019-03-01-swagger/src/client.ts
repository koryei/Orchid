/**
 * Zero-dependency TypeScript SDK for the Microsoft Storage Sync service
 * (`apisguru-apis-azure.com-storagesync-2019-03-01-swagger`, API version 2019-03-01).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const ROOT = "/subscriptions/{subscriptionId}";
const RP = "/providers/Microsoft.StorageSync";
const SSS = `${ROOT}/resourceGroups/{resourceGroupName}${RP}/storageSyncServices/{storageSyncServiceName}`;
const SG = `${SSS}/syncGroups/{syncGroupName}`;
const CE = `${SG}/cloudEndpoints/{cloudEndpointName}`;
const SE = `${SG}/serverEndpoints/{serverEndpointName}`;
const RS = `${SSS}/registeredServers/{serverId}`;
const WF = `${SSS}/workflows/{workflowId}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: `${RP}/operations`, operationId: "Operations_List" },
  {
    method: "POST",
    path: `${ROOT}${RP}/locations/{locationName}/checkNameAvailability`,
    operationId: "StorageSyncServices_CheckNameAvailability",
  },
  {
    method: "GET",
    path: `${ROOT}${RP}/storageSyncServices`,
    operationId: "StorageSyncServices_ListBySubscription",
  },
  {
    method: "GET",
    path: `${ROOT}/resourceGroups/{resourceGroupName}${RP}/locations/{locationName}/workflows/{workflowId}/operations/{operationId}`,
    operationId: "OperationStatus_Get",
  },
  {
    method: "GET",
    path: `${ROOT}/resourceGroups/{resourceGroupName}${RP}/storageSyncServices`,
    operationId: "StorageSyncServices_ListByResourceGroup",
  },
  { method: "DELETE", path: SSS, operationId: "StorageSyncServices_Delete" },
  { method: "GET", path: SSS, operationId: "StorageSyncServices_Get" },
  { method: "PATCH", path: SSS, operationId: "StorageSyncServices_Update" },
  { method: "PUT", path: SSS, operationId: "StorageSyncServices_Create" },
  {
    method: "GET",
    path: `${SSS}/registeredServers`,
    operationId: "RegisteredServers_ListByStorageSyncService",
  },
  { method: "DELETE", path: RS, operationId: "RegisteredServers_Delete" },
  { method: "GET", path: RS, operationId: "RegisteredServers_Get" },
  { method: "PUT", path: RS, operationId: "RegisteredServers_Create" },
  { method: "POST", path: `${RS}/triggerRollover`, operationId: "RegisteredServers_triggerRollover" },
  { method: "GET", path: `${SSS}/syncGroups`, operationId: "SyncGroups_ListByStorageSyncService" },
  { method: "DELETE", path: SG, operationId: "SyncGroups_Delete" },
  { method: "GET", path: SG, operationId: "SyncGroups_Get" },
  { method: "PUT", path: SG, operationId: "SyncGroups_Create" },
  { method: "GET", path: `${SG}/cloudEndpoints`, operationId: "CloudEndpoints_ListBySyncGroup" },
  { method: "DELETE", path: CE, operationId: "CloudEndpoints_Delete" },
  { method: "GET", path: CE, operationId: "CloudEndpoints_Get" },
  { method: "PUT", path: CE, operationId: "CloudEndpoints_Create" },
  { method: "POST", path: `${CE}/postbackup`, operationId: "CloudEndpoints_PostBackup" },
  { method: "POST", path: `${CE}/postrestore`, operationId: "CloudEndpoints_PostRestore" },
  { method: "POST", path: `${CE}/prebackup`, operationId: "CloudEndpoints_PreBackup" },
  { method: "POST", path: `${CE}/prerestore`, operationId: "CloudEndpoints_PreRestore" },
  { method: "POST", path: `${CE}/restoreheartbeat`, operationId: "CloudEndpoints_restoreheartbeat" },
  {
    method: "POST",
    path: `${CE}/triggerChangeDetection`,
    operationId: "CloudEndpoints_TriggerChangeDetection",
  },
  {
    method: "GET",
    path: `${SG}/serverEndpoints`,
    operationId: "ServerEndpoints_ListBySyncGroup",
  },
  { method: "DELETE", path: SE, operationId: "ServerEndpoints_Delete" },
  { method: "GET", path: SE, operationId: "ServerEndpoints_Get" },
  { method: "PATCH", path: SE, operationId: "ServerEndpoints_Update" },
  { method: "PUT", path: SE, operationId: "ServerEndpoints_Create" },
  { method: "POST", path: `${SE}/recallAction`, operationId: "ServerEndpoints_recallAction" },
  { method: "GET", path: `${SSS}/workflows`, operationId: "Workflows_ListByStorageSyncService" },
  { method: "GET", path: WF, operationId: "Workflows_Get" },
  { method: "POST", path: `${WF}/abort`, operationId: "Workflows_Abort" },
];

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

/** Constructor options for {@link OrchidClient}. */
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

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2019-03-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/** Substitute `{name}` placeholders with URL-encoded positional values. */
function fill(template: string, values: readonly (string | undefined)[]): string {
  let index = 0;
  return template.replace(/\{(\w+)\}/g, (_match: string, name: string) => {
    const value = values[index];
    index += 1;
    if (value === undefined || value === "") {
      throw new Error(`Missing required path parameter: ${name}`);
    }
    return encodeURIComponent(value);
  });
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
 * Typed client for the Microsoft Storage Sync service.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const services = await client.storageSyncServicesListBySubscription({ subscriptionId: sub });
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
  async operationsList(
    params: ApiVersionParam = {},
    options: RequestOptions = {}
  ): Promise<OperationEntityListResult> {
    return this.send("GET", `${RP}/operations`, this.q(params), undefined, options);
  }

  /** `POST .../locations/{locationName}/checkNameAvailability` — check namespace name availability. */
  async storageSyncServicesCheckNameAvailability(
    params: CheckNameAvailabilityParams,
    body: CheckNameAvailabilityParameters,
    options: RequestOptions = {}
  ): Promise<CheckNameAvailabilityResult> {
    const path = fill(`${ROOT}${RP}/locations/{locationName}/checkNameAvailability`, [
      params.subscriptionId,
      params.locationName,
    ]);
    return this.send("POST", path, this.q(params), body, options);
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.StorageSync/storageSyncServices`. */
  async storageSyncServicesListBySubscription(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<StorageSyncServiceArray> {
    const path = fill(`${ROOT}${RP}/storageSyncServices`, [params.subscriptionId]);
    return this.send("GET", path, this.q(params), undefined, options);
  }

  /** `GET .../workflows/{workflowId}/operations/{operationId}` — get operation status. */
  async operationStatusGet(
    params: OperationStatusParams,
    options: RequestOptions = {}
  ): Promise<OperationStatus> {
    const path = fill(
      `${ROOT}/resourceGroups/{resourceGroupName}${RP}/locations/{locationName}/workflows/{workflowId}/operations/{operationId}`,
      [
        params.subscriptionId,
        params.resourceGroupName,
        params.locationName,
        params.workflowId,
        params.operationId,
      ]
    );
    return this.send("GET", path, this.q(params), undefined, options);
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.StorageSync/storageSyncServices`. */
  async storageSyncServicesListByResourceGroup(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<StorageSyncServiceArray> {
    const path = fill(`${ROOT}/resourceGroups/{resourceGroupName}${RP}/storageSyncServices`, [
      params.subscriptionId,
      params.resourceGroupName,
    ]);
    return this.send("GET", path, this.q(params), undefined, options);
  }

  /** `DELETE .../storageSyncServices/{storageSyncServiceName}`. */
  async storageSyncServicesDelete(
    params: StorageSyncServiceParams,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.send("DELETE", this.sssPath(params), this.q(params), undefined, options);
  }

  /** `GET .../storageSyncServices/{storageSyncServiceName}`. */
  async storageSyncServicesGet(
    params: StorageSyncServiceParams,
    options: RequestOptions = {}
  ): Promise<StorageSyncService> {
    return this.send("GET", this.sssPath(params), this.q(params), undefined, options);
  }

  /** `PATCH .../storageSyncServices/{storageSyncServiceName}`. */
  async storageSyncServicesUpdate(
    params: StorageSyncServiceParams,
    body: StorageSyncServiceUpdateParameters = {},
    options: RequestOptions = {}
  ): Promise<StorageSyncService> {
    return this.send("PATCH", this.sssPath(params), this.q(params), body, options);
  }

  /** `PUT .../storageSyncServices/{storageSyncServiceName}`. */
  async storageSyncServicesCreate(
    params: StorageSyncServiceParams,
    body: StorageSyncServiceCreateParameters,
    options: RequestOptions = {}
  ): Promise<StorageSyncService> {
    return this.send("PUT", this.sssPath(params), this.q(params), body, options);
  }

  /** `GET .../storageSyncServices/{storageSyncServiceName}/registeredServers`. */
  async registeredServersListByStorageSyncService(
    params: StorageSyncServiceParams,
    options: RequestOptions = {}
  ): Promise<RegisteredServerArray> {
    const path = fill(`${SSS}/registeredServers`, [
      params.subscriptionId,
      params.resourceGroupName,
      params.storageSyncServiceName,
    ]);
    return this.send("GET", path, this.q(params), undefined, options);
  }

  /** `DELETE .../registeredServers/{serverId}`. */
  async registeredServersDelete(
    params: RegisteredServerParams,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.send("DELETE", this.rsPath(params), this.q(params), undefined, options);
  }

  /** `GET .../registeredServers/{serverId}`. */
  async registeredServersGet(
    params: RegisteredServerParams,
    options: RequestOptions = {}
  ): Promise<RegisteredServer> {
    return this.send("GET", this.rsPath(params), this.q(params), undefined, options);
  }

  /** `PUT .../registeredServers/{serverId}`. */
  async registeredServersCreate(
    params: RegisteredServerParams,
    body: RegisteredServerCreateParameters,
    options: RequestOptions = {}
  ): Promise<RegisteredServer> {
    return this.send("PUT", this.rsPath(params), this.q(params), body, options);
  }

  /** `POST .../registeredServers/{serverId}/triggerRollover` — trigger certificate rollover. */
  async registeredServersTriggerRollover(
    params: RegisteredServerParams,
    body: TriggerRolloverRequest,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = fill(`${RS}/triggerRollover`, [
      params.subscriptionId,
      params.resourceGroupName,
      params.storageSyncServiceName,
      params.serverId,
    ]);
    return this.send("POST", path, this.q(params), body, options);
  }

  /** `GET .../storageSyncServices/{storageSyncServiceName}/syncGroups`. */
  async syncGroupsListByStorageSyncService(
    params: StorageSyncServiceParams,
    options: RequestOptions = {}
  ): Promise<SyncGroupArray> {
    const path = fill(`${SSS}/syncGroups`, [
      params.subscriptionId,
      params.resourceGroupName,
      params.storageSyncServiceName,
    ]);
    return this.send("GET", path, this.q(params), undefined, options);
  }

  /** `DELETE .../syncGroups/{syncGroupName}`. */
  async syncGroupsDelete(params: SyncGroupParams, options: RequestOptions = {}): Promise<void> {
    return this.send("DELETE", this.sgPath(params), this.q(params), undefined, options);
  }

  /** `GET .../syncGroups/{syncGroupName}`. */
  async syncGroupsGet(params: SyncGroupParams, options: RequestOptions = {}): Promise<SyncGroup> {
    return this.send("GET", this.sgPath(params), this.q(params), undefined, options);
  }

  /** `PUT .../syncGroups/{syncGroupName}`. */
  async syncGroupsCreate(
    params: SyncGroupParams,
    body: SyncGroupCreateParameters,
    options: RequestOptions = {}
  ): Promise<SyncGroup> {
    return this.send("PUT", this.sgPath(params), this.q(params), body, options);
  }

  /** `GET .../syncGroups/{syncGroupName}/cloudEndpoints`. */
  async cloudEndpointsListBySyncGroup(
    params: SyncGroupParams,
    options: RequestOptions = {}
  ): Promise<CloudEndpointArray> {
    const path = fill(`${SG}/cloudEndpoints`, [
      params.subscriptionId,
      params.resourceGroupName,
      params.storageSyncServiceName,
      params.syncGroupName,
    ]);
    return this.send("GET", path, this.q(params), undefined, options);
  }

  /** `DELETE .../cloudEndpoints/{cloudEndpointName}`. */
  async cloudEndpointsDelete(
    params: CloudEndpointParams,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.send("DELETE", this.cePath(params), this.q(params), undefined, options);
  }

  /** `GET .../cloudEndpoints/{cloudEndpointName}`. */
  async cloudEndpointsGet(
    params: CloudEndpointParams,
    options: RequestOptions = {}
  ): Promise<CloudEndpoint> {
    return this.send("GET", this.cePath(params), this.q(params), undefined, options);
  }

  /** `PUT .../cloudEndpoints/{cloudEndpointName}`. */
  async cloudEndpointsCreate(
    params: CloudEndpointParams,
    body: CloudEndpointCreateParameters,
    options: RequestOptions = {}
  ): Promise<CloudEndpoint> {
    return this.send("PUT", this.cePath(params), this.q(params), body, options);
  }

  /** `POST .../cloudEndpoints/{cloudEndpointName}/postbackup`. */
  async cloudEndpointsPostBackup(
    params: CloudEndpointParams,
    body: BackupRequest,
    options: RequestOptions = {}
  ): Promise<PostBackupResponse | undefined> {
    return this.send("POST", this.ceAction(params, "postbackup"), this.q(params), body, options);
  }

  /** `POST .../cloudEndpoints/{cloudEndpointName}/postrestore`. */
  async cloudEndpointsPostRestore(
    params: CloudEndpointParams,
    body: PostRestoreRequest,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.send("POST", this.ceAction(params, "postrestore"), this.q(params), body, options);
  }

  /** `POST .../cloudEndpoints/{cloudEndpointName}/prebackup`. */
  async cloudEndpointsPreBackup(
    params: CloudEndpointParams,
    body: BackupRequest,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.send("POST", this.ceAction(params, "prebackup"), this.q(params), body, options);
  }

  /** `POST .../cloudEndpoints/{cloudEndpointName}/prerestore`. */
  async cloudEndpointsPreRestore(
    params: CloudEndpointParams,
    body: PreRestoreRequest,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.send("POST", this.ceAction(params, "prerestore"), this.q(params), body, options);
  }

  /** `POST .../cloudEndpoints/{cloudEndpointName}/restoreheartbeat`. */
  async cloudEndpointsRestoreHeartbeat(
    params: CloudEndpointParams,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.send(
      "POST",
      this.ceAction(params, "restoreheartbeat"),
      this.q(params),
      undefined,
      options
    );
  }

  /** `POST .../cloudEndpoints/{cloudEndpointName}/triggerChangeDetection`. */
  async cloudEndpointsTriggerChangeDetection(
    params: CloudEndpointParams,
    body: TriggerChangeDetectionParameters,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.send(
      "POST",
      this.ceAction(params, "triggerChangeDetection"),
      this.q(params),
      body,
      options
    );
  }

  /** `GET .../syncGroups/{syncGroupName}/serverEndpoints`. */
  async serverEndpointsListBySyncGroup(
    params: SyncGroupParams,
    options: RequestOptions = {}
  ): Promise<ServerEndpointArray> {
    const path = fill(`${SG}/serverEndpoints`, [
      params.subscriptionId,
      params.resourceGroupName,
      params.storageSyncServiceName,
      params.syncGroupName,
    ]);
    return this.send("GET", path, this.q(params), undefined, options);
  }

  /** `DELETE .../serverEndpoints/{serverEndpointName}`. */
  async serverEndpointsDelete(
    params: ServerEndpointParams,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.send("DELETE", this.sePath(params), this.q(params), undefined, options);
  }

  /** `GET .../serverEndpoints/{serverEndpointName}`. */
  async serverEndpointsGet(
    params: ServerEndpointParams,
    options: RequestOptions = {}
  ): Promise<ServerEndpoint> {
    return this.send("GET", this.sePath(params), this.q(params), undefined, options);
  }

  /** `PATCH .../serverEndpoints/{serverEndpointName}`. */
  async serverEndpointsUpdate(
    params: ServerEndpointParams,
    body: ServerEndpointUpdateParameters = {},
    options: RequestOptions = {}
  ): Promise<ServerEndpoint> {
    return this.send("PATCH", this.sePath(params), this.q(params), body, options);
  }

  /** `PUT .../serverEndpoints/{serverEndpointName}`. */
  async serverEndpointsCreate(
    params: ServerEndpointParams,
    body: ServerEndpointCreateParameters,
    options: RequestOptions = {}
  ): Promise<ServerEndpoint> {
    return this.send("PUT", this.sePath(params), this.q(params), body, options);
  }

  /** `POST .../serverEndpoints/{serverEndpointName}/recallAction`. */
  async serverEndpointsRecallAction(
    params: ServerEndpointParams,
    body: RecallActionParameters,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = fill(`${SE}/recallAction`, [
      params.subscriptionId,
      params.resourceGroupName,
      params.storageSyncServiceName,
      params.syncGroupName,
      params.serverEndpointName,
    ]);
    return this.send("POST", path, this.q(params), body, options);
  }

  /** `GET .../storageSyncServices/{storageSyncServiceName}/workflows`. */
  async workflowsListByStorageSyncService(
    params: StorageSyncServiceParams,
    options: RequestOptions = {}
  ): Promise<WorkflowArray> {
    const path = fill(`${SSS}/workflows`, [
      params.subscriptionId,
      params.resourceGroupName,
      params.storageSyncServiceName,
    ]);
    return this.send("GET", path, this.q(params), undefined, options);
  }

  /** `GET .../storageSyncServices/{storageSyncServiceName}/workflows/{workflowId}`. */
  async workflowsGet(params: WorkflowParams, options: RequestOptions = {}): Promise<Workflow> {
    return this.send("GET", this.wfPath(params), this.q(params), undefined, options);
  }

  /** `POST .../workflows/{workflowId}/abort` — abort the given workflow. */
  async workflowsAbort(params: WorkflowParams, options: RequestOptions = {}): Promise<void> {
    return this.send("POST", this.wfAction(params, "abort"), this.q(params), undefined, options);
  }

  private q(params: ApiVersionParam): Record<string, QueryValue> {
    return { "api-version": params.apiVersion ?? this.apiVersion };
  }

  private sssPath(params: StorageSyncServiceParams): string {
    return fill(SSS, [params.subscriptionId, params.resourceGroupName, params.storageSyncServiceName]);
  }

  private sgPath(params: SyncGroupParams): string {
    return fill(SG, [
      params.subscriptionId,
      params.resourceGroupName,
      params.storageSyncServiceName,
      params.syncGroupName,
    ]);
  }

  private cePath(params: CloudEndpointParams): string {
    return fill(CE, [
      params.subscriptionId,
      params.resourceGroupName,
      params.storageSyncServiceName,
      params.syncGroupName,
      params.cloudEndpointName,
    ]);
  }

  private ceAction(params: CloudEndpointParams, action: string): string {
    return `${this.cePath(params)}/${action}`;
  }

  private sePath(params: ServerEndpointParams): string {
    return fill(SE, [
      params.subscriptionId,
      params.resourceGroupName,
      params.storageSyncServiceName,
      params.syncGroupName,
      params.serverEndpointName,
    ]);
  }

  private rsPath(params: RegisteredServerParams): string {
    return fill(RS, [
      params.subscriptionId,
      params.resourceGroupName,
      params.storageSyncServiceName,
      params.serverId,
    ]);
  }

  private wfPath(params: WorkflowParams): string {
    return fill(WF, [
      params.subscriptionId,
      params.resourceGroupName,
      params.storageSyncServiceName,
      params.workflowId,
    ]);
  }

  private wfAction(params: WorkflowParams, action: string): string {
    return `${this.wfPath(params)}/${action}`;
  }

  private async send<T>(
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
