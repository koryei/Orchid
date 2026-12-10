/**
 * Zero-dependency TypeScript SDK for the Microsoft Storage Sync service
 * (`apisguru-apis-azure.com-storagesync-2019-03-01-swagger`, API version 2019-03-01).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */
import * as R from "./routes";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = R.ROUTES.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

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

/** Substitute `{name}` placeholders with URL-encoded values from `params`. */
function fill(template: string, params: object): string {
  const bag = params as Record<string, unknown>;
  return template.replace(/\{(\w+)\}/g, (_match: string, name: string) => {
    const value = bag[name];
    if (value == null || value === "") {
      throw new Error(`Missing required path parameter: ${name}`);
    }
    return encodeURIComponent(String(value));
  });
}

/** Strip CR/LF sequences that would allow header injection. */
const clean = (value: string): string => value.replace(/[\r\n]/g, "");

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
    this.baseUrl = options.baseUrl ?? "https://management.azure.com";
    this.apiVersion = options.apiVersion ?? "2019-03-01";
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.replace(/\/$/, "");
    const url = new URL(base + (path.startsWith("/") ? path : `/${path}`));
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value != null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /providers/Microsoft.StorageSync/operations` — list available operations. */
  operationsList(params: ApiVersionParam = {}, options: RequestOptions = {}): Promise<OperationEntityListResult> {
    return this.send("GET", R.OPERATIONS, params, undefined, options);
  }

  /** `POST .../locations/{locationName}/checkNameAvailability` — check namespace name availability. */
  storageSyncServicesCheckNameAvailability(
    params: CheckNameAvailabilityParams,
    body: CheckNameAvailabilityParameters,
    options: RequestOptions = {}
  ): Promise<CheckNameAvailabilityResult> {
    return this.send("POST", R.CHECK_NAME, params, body, options);
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.StorageSync/storageSyncServices`. */
  storageSyncServicesListBySubscription(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<StorageSyncServiceArray> {
    return this.send("GET", R.SERVICES_BY_SUB, params, undefined, options);
  }

  /** `GET .../workflows/{workflowId}/operations/{operationId}` — get operation status. */
  operationStatusGet(params: OperationStatusParams, options: RequestOptions = {}): Promise<OperationStatus> {
    return this.send("GET", R.OPERATION_STATUS, params, undefined, options);
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.StorageSync/storageSyncServices`. */
  storageSyncServicesListByResourceGroup(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<StorageSyncServiceArray> {
    return this.send("GET", R.SERVICES_BY_RG, params, undefined, options);
  }

  /** `DELETE .../storageSyncServices/{storageSyncServiceName}`. */
  storageSyncServicesDelete(params: StorageSyncServiceParams, options: RequestOptions = {}): Promise<void> {
    return this.send("DELETE", R.SSS, params, undefined, options);
  }

  /** `GET .../storageSyncServices/{storageSyncServiceName}`. */
  storageSyncServicesGet(params: StorageSyncServiceParams, options: RequestOptions = {}): Promise<StorageSyncService> {
    return this.send("GET", R.SSS, params, undefined, options);
  }

  /** `PATCH .../storageSyncServices/{storageSyncServiceName}`. */
  storageSyncServicesUpdate(
    params: StorageSyncServiceParams,
    body: StorageSyncServiceUpdateParameters = {},
    options: RequestOptions = {}
  ): Promise<StorageSyncService> {
    return this.send("PATCH", R.SSS, params, body, options);
  }

  /** `PUT .../storageSyncServices/{storageSyncServiceName}`. */
  storageSyncServicesCreate(
    params: StorageSyncServiceParams,
    body: StorageSyncServiceCreateParameters,
    options: RequestOptions = {}
  ): Promise<StorageSyncService> {
    return this.send("PUT", R.SSS, params, body, options);
  }

  /** `GET .../storageSyncServices/{storageSyncServiceName}/registeredServers`. */
  registeredServersListByStorageSyncService(
    params: StorageSyncServiceParams,
    options: RequestOptions = {}
  ): Promise<RegisteredServerArray> {
    return this.send("GET", R.REGISTERED_SERVERS, params, undefined, options);
  }

  /** `DELETE .../registeredServers/{serverId}`. */
  registeredServersDelete(params: RegisteredServerParams, options: RequestOptions = {}): Promise<void> {
    return this.send("DELETE", R.RS, params, undefined, options);
  }

  /** `GET .../registeredServers/{serverId}`. */
  registeredServersGet(params: RegisteredServerParams, options: RequestOptions = {}): Promise<RegisteredServer> {
    return this.send("GET", R.RS, params, undefined, options);
  }

  /** `PUT .../registeredServers/{serverId}`. */
  registeredServersCreate(
    params: RegisteredServerParams,
    body: RegisteredServerCreateParameters,
    options: RequestOptions = {}
  ): Promise<RegisteredServer> {
    return this.send("PUT", R.RS, params, body, options);
  }

  /** `POST .../registeredServers/{serverId}/triggerRollover` — trigger certificate rollover. */
  registeredServersTriggerRollover(
    params: RegisteredServerParams,
    body: TriggerRolloverRequest,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.send("POST", R.REGISTERED_SERVER_ROLLOVER, params, body, options);
  }

  /** `GET .../storageSyncServices/{storageSyncServiceName}/syncGroups`. */
  syncGroupsListByStorageSyncService(
    params: StorageSyncServiceParams,
    options: RequestOptions = {}
  ): Promise<SyncGroupArray> {
    return this.send("GET", R.SYNC_GROUPS, params, undefined, options);
  }

  /** `DELETE .../syncGroups/{syncGroupName}`. */
  syncGroupsDelete(params: SyncGroupParams, options: RequestOptions = {}): Promise<void> {
    return this.send("DELETE", R.SG, params, undefined, options);
  }

  /** `GET .../syncGroups/{syncGroupName}`. */
  syncGroupsGet(params: SyncGroupParams, options: RequestOptions = {}): Promise<SyncGroup> {
    return this.send("GET", R.SG, params, undefined, options);
  }

  /** `PUT .../syncGroups/{syncGroupName}`. */
  syncGroupsCreate(
    params: SyncGroupParams,
    body: SyncGroupCreateParameters,
    options: RequestOptions = {}
  ): Promise<SyncGroup> {
    return this.send("PUT", R.SG, params, body, options);
  }

  /** `GET .../syncGroups/{syncGroupName}/cloudEndpoints`. */
  cloudEndpointsListBySyncGroup(
    params: SyncGroupParams,
    options: RequestOptions = {}
  ): Promise<CloudEndpointArray> {
    return this.send("GET", R.CLOUD_ENDPOINTS, params, undefined, options);
  }

  /** `DELETE .../cloudEndpoints/{cloudEndpointName}`. */
  cloudEndpointsDelete(params: CloudEndpointParams, options: RequestOptions = {}): Promise<void> {
    return this.send("DELETE", R.CE, params, undefined, options);
  }

  /** `GET .../cloudEndpoints/{cloudEndpointName}`. */
  cloudEndpointsGet(params: CloudEndpointParams, options: RequestOptions = {}): Promise<CloudEndpoint> {
    return this.send("GET", R.CE, params, undefined, options);
  }

  /** `PUT .../cloudEndpoints/{cloudEndpointName}`. */
  cloudEndpointsCreate(
    params: CloudEndpointParams,
    body: CloudEndpointCreateParameters,
    options: RequestOptions = {}
  ): Promise<CloudEndpoint> {
    return this.send("PUT", R.CE, params, body, options);
  }

  /** `POST .../cloudEndpoints/{cloudEndpointName}/postbackup`. */
  cloudEndpointsPostBackup(
    params: CloudEndpointParams,
    body: BackupRequest,
    options: RequestOptions = {}
  ): Promise<PostBackupResponse | undefined> {
    return this.send("POST", R.CE_POST_BACKUP, params, body, options);
  }

  /** `POST .../cloudEndpoints/{cloudEndpointName}/postrestore`. */
  cloudEndpointsPostRestore(
    params: CloudEndpointParams,
    body: PostRestoreRequest,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.send("POST", R.CE_POST_RESTORE, params, body, options);
  }

  /** `POST .../cloudEndpoints/{cloudEndpointName}/prebackup`. */
  cloudEndpointsPreBackup(
    params: CloudEndpointParams,
    body: BackupRequest,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.send("POST", R.CE_PRE_BACKUP, params, body, options);
  }

  /** `POST .../cloudEndpoints/{cloudEndpointName}/prerestore`. */
  cloudEndpointsPreRestore(
    params: CloudEndpointParams,
    body: PreRestoreRequest,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.send("POST", R.CE_PRE_RESTORE, params, body, options);
  }

  /** `POST .../cloudEndpoints/{cloudEndpointName}/restoreheartbeat`. */
  cloudEndpointsRestoreHeartbeat(params: CloudEndpointParams, options: RequestOptions = {}): Promise<void> {
    return this.send("POST", R.CE_RESTORE_HEARTBEAT, params, undefined, options);
  }

  /** `POST .../cloudEndpoints/{cloudEndpointName}/triggerChangeDetection`. */
  cloudEndpointsTriggerChangeDetection(
    params: CloudEndpointParams,
    body: TriggerChangeDetectionParameters,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.send("POST", R.CE_CHANGE_DETECTION, params, body, options);
  }

  /** `GET .../syncGroups/{syncGroupName}/serverEndpoints`. */
  serverEndpointsListBySyncGroup(
    params: SyncGroupParams,
    options: RequestOptions = {}
  ): Promise<ServerEndpointArray> {
    return this.send("GET", R.SERVER_ENDPOINTS, params, undefined, options);
  }

  /** `DELETE .../serverEndpoints/{serverEndpointName}`. */
  serverEndpointsDelete(params: ServerEndpointParams, options: RequestOptions = {}): Promise<void> {
    return this.send("DELETE", R.SE, params, undefined, options);
  }

  /** `GET .../serverEndpoints/{serverEndpointName}`. */
  serverEndpointsGet(params: ServerEndpointParams, options: RequestOptions = {}): Promise<ServerEndpoint> {
    return this.send("GET", R.SE, params, undefined, options);
  }

  /** `PATCH .../serverEndpoints/{serverEndpointName}`. */
  serverEndpointsUpdate(
    params: ServerEndpointParams,
    body: ServerEndpointUpdateParameters = {},
    options: RequestOptions = {}
  ): Promise<ServerEndpoint> {
    return this.send("PATCH", R.SE, params, body, options);
  }

  /** `PUT .../serverEndpoints/{serverEndpointName}`. */
  serverEndpointsCreate(
    params: ServerEndpointParams,
    body: ServerEndpointCreateParameters,
    options: RequestOptions = {}
  ): Promise<ServerEndpoint> {
    return this.send("PUT", R.SE, params, body, options);
  }

  /** `POST .../serverEndpoints/{serverEndpointName}/recallAction`. */
  serverEndpointsRecallAction(
    params: ServerEndpointParams,
    body: RecallActionParameters,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.send("POST", R.SE_RECALL, params, body, options);
  }

  /** `GET .../storageSyncServices/{storageSyncServiceName}/workflows`. */
  workflowsListByStorageSyncService(
    params: StorageSyncServiceParams,
    options: RequestOptions = {}
  ): Promise<WorkflowArray> {
    return this.send("GET", R.WORKFLOWS, params, undefined, options);
  }

  /** `GET .../storageSyncServices/{storageSyncServiceName}/workflows/{workflowId}`. */
  workflowsGet(params: WorkflowParams, options: RequestOptions = {}): Promise<Workflow> {
    return this.send("GET", R.WF, params, undefined, options);
  }

  /** `POST .../workflows/{workflowId}/abort` — abort the given workflow. */
  workflowsAbort(params: WorkflowParams, options: RequestOptions = {}): Promise<void> {
    return this.send("POST", R.WF_ABORT, params, undefined, options);
  }

  private async send<T>(
    method: string,
    template: string,
    params: ApiVersionParam,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const path = fill(template, params);
    const url = this.buildUrl(path, { "api-version": params.apiVersion ?? this.apiVersion });
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, clean(value));
        }
        headers.set("Accept", "application/json");
        if (this.accessToken) {
          headers.set("Authorization", `Bearer ${clean(this.accessToken)}`);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        let parsed: unknown = text;
        if (text.length === 0) {
          parsed = undefined;
        } else {
          try {
            parsed = JSON.parse(text);
          } catch {
            if (response.ok) {
              throw new ApiError("Malformed JSON response", 200, text);
            }
          }
        }

        if (response.ok) {
          return parsed as T;
        }
        if ([429, 502, 503, 504].includes(response.status) && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const delay = retryAfter > 0 ? Math.min(retryAfter * 1000, 2_000) : this.baseDelayMs * (attempt + 1);
          await new Promise((resolve) => setTimeout(resolve, delay));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = error;
        if (attempt < this.maxRetries) {
          await new Promise((resolve) => setTimeout(resolve, this.baseDelayMs * (attempt + 1)));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    throw lastError instanceof Error ? lastError : new Error(`Request failed: ${method} ${path}`);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
