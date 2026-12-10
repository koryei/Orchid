/**
 * Zero-dependency TypeScript SDK for the Microsoft Storage Sync management API
 * (`apisguru-apis-azure.com-storagesync-2017-06-05-preview-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const OPERATIONS = "/providers/Microsoft.StorageSync/operations";
const SUBSCRIPTION_SERVICES =
  "/subscriptions/{subscriptionId}/providers/Microsoft.StorageSync/storageSyncServices";
const SERVICES =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.StorageSync/storageSyncServices";
const SERVICE = `${SERVICES}/{storageSyncServiceName}`;
const REGISTERED_SERVERS = `${SERVICE}/registeredServers`;
const REGISTERED_SERVER = `${REGISTERED_SERVERS}/{serverId}`;
const SYNC_GROUPS = `${SERVICE}/syncGroups`;
const SYNC_GROUP = `${SYNC_GROUPS}/{syncGroupName}`;
const CLOUD_ENDPOINTS = `${SYNC_GROUP}/cloudEndpoints`;
const CLOUD_ENDPOINT = `${CLOUD_ENDPOINTS}/{cloudEndpointName}`;
const SERVER_ENDPOINTS = `${SYNC_GROUP}/serverEndpoints`;
const SERVER_ENDPOINT = `${SERVER_ENDPOINTS}/{serverEndpointName}`;
const WORKFLOWS = `${SERVICE}/workflows`;
const WORKFLOW = `${WORKFLOWS}/{workflowId}`;

/** 100% of the operations defined in the Storage Sync OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: OPERATIONS, operationId: "Operations_List" },
  { method: "GET", path: SUBSCRIPTION_SERVICES, operationId: "StorageSyncServices_ListBySubscription" },
  { method: "GET", path: SERVICES, operationId: "StorageSyncServices_ListByResourceGroup" },
  { method: "DELETE", path: SERVICE, operationId: "StorageSyncServices_Delete" },
  { method: "GET", path: SERVICE, operationId: "StorageSyncServices_Get" },
  { method: "PATCH", path: SERVICE, operationId: "StorageSyncServices_Update" },
  { method: "PUT", path: SERVICE, operationId: "StorageSyncServices_Create" },
  { method: "GET", path: REGISTERED_SERVERS, operationId: "RegisteredServers_ListByStorageSyncService" },
  { method: "DELETE", path: REGISTERED_SERVER, operationId: "RegisteredServers_Delete" },
  { method: "GET", path: REGISTERED_SERVER, operationId: "RegisteredServers_Get" },
  { method: "PUT", path: REGISTERED_SERVER, operationId: "RegisteredServers_Create" },
  { method: "GET", path: SYNC_GROUPS, operationId: "SyncGroups_ListByStorageSyncService" },
  { method: "DELETE", path: SYNC_GROUP, operationId: "SyncGroups_Delete" },
  { method: "GET", path: SYNC_GROUP, operationId: "SyncGroups_Get" },
  { method: "PUT", path: SYNC_GROUP, operationId: "SyncGroups_Create" },
  { method: "GET", path: CLOUD_ENDPOINTS, operationId: "CloudEndpoints_ListBySyncGroup" },
  { method: "DELETE", path: CLOUD_ENDPOINT, operationId: "CloudEndpoints_Delete" },
  { method: "GET", path: CLOUD_ENDPOINT, operationId: "CloudEndpoints_Get" },
  { method: "PUT", path: CLOUD_ENDPOINT, operationId: "CloudEndpoints_Create" },
  { method: "POST", path: `${CLOUD_ENDPOINT}/postbackup`, operationId: "CloudEndpoints_PostBackup" },
  { method: "POST", path: `${CLOUD_ENDPOINT}/postrestore`, operationId: "CloudEndpoints_PostRestore" },
  { method: "POST", path: `${CLOUD_ENDPOINT}/prebackup`, operationId: "CloudEndpoints_PreBackup" },
  { method: "POST", path: `${CLOUD_ENDPOINT}/prerestore`, operationId: "CloudEndpoints_PreRestore" },
  { method: "POST", path: `${CLOUD_ENDPOINT}/restoreheartbeat`, operationId: "CloudEndpoints_RestoreHeatbeat" },
  { method: "GET", path: SERVER_ENDPOINTS, operationId: "ServerEndpoints_ListBySyncGroup" },
  { method: "DELETE", path: SERVER_ENDPOINT, operationId: "ServerEndpoints_Delete" },
  { method: "GET", path: SERVER_ENDPOINT, operationId: "ServerEndpoints_Get" },
  { method: "PATCH", path: SERVER_ENDPOINT, operationId: "ServerEndpoints_Update" },
  { method: "PUT", path: SERVER_ENDPOINT, operationId: "ServerEndpoints_Create" },
  { method: "POST", path: `${SERVER_ENDPOINT}/recallAction`, operationId: "ServerEndpoints_Recall" },
  { method: "GET", path: WORKFLOW, operationId: "Workflows_Get" },
  { method: "POST", path: `${WORKFLOW}/abort`, operationId: "Workflows_Abort" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** The Azure Resource Manager resource. */
export interface ArmResource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** ARM tracked resource. */
export interface TrackedResource extends ArmResource {
  readonly location?: string;
  readonly tags?: Record<string, string>;
}

/** Type of the Feature Status. */
export type FeatureStatus = "on" | "off";

/** Type of the ProgressType. */
export type ProgressType = "none" | "initialize" | "download" | "upload" | "recall";

/** Type of the Operation Direction. */
export type OperationDirection = "do" | "undo" | "cancel";

/** Type of the Workflow Status. */
export type WorkflowStatus = "active" | "expired" | "succeeded" | "aborted" | "failed";

/** The operation supported by storage sync. */
export interface OperationDisplayInfo {
  readonly description?: string;
  readonly operation?: string;
  readonly provider?: string;
  readonly resource?: string;
}

/** The operation supported by storage sync. */
export interface OperationEntity {
  readonly display?: OperationDisplayInfo;
  readonly name?: string;
  readonly origin?: string;
}

/** The list of storage sync operations. */
export interface OperationEntityListResult {
  readonly nextLink?: string;
  readonly value?: readonly OperationEntity[];
}

/** Storage Sync Service Properties object. */
export interface StorageSyncServiceProperties {
  readonly storageSyncServiceStatus?: number;
  readonly storageSyncServiceUid?: string;
}

/** Storage Sync Service object. */
export interface StorageSyncService extends TrackedResource {
  readonly properties?: StorageSyncServiceProperties;
}

/** Array of StorageSyncServices. */
export interface StorageSyncServiceArray {
  readonly value?: readonly StorageSyncService[];
}

/** RegisteredServer Properties object. */
export interface RegisteredServerProperties {
  readonly agentVersion?: string;
  readonly clusterId?: string;
  readonly clusterName?: string;
  readonly lastHeartBeat?: string;
  readonly lastWorkflowId?: string;
  readonly provisioningState?: string;
  readonly serverCertificate?: string;
  readonly serverId?: string;
  readonly serverManagementtErrorCode?: number;
  readonly serverOSVersion?: string;
  readonly serverRole?: string;
  readonly storageSyncServiceUid?: string;
}

/** Registered Server resource. */
export interface RegisteredServer extends ArmResource {
  readonly properties?: RegisteredServerProperties;
}

/** Array of RegisteredServer. */
export interface RegisteredServerArray {
  readonly value?: readonly RegisteredServer[];
}

/** SyncGroup Properties object. */
export interface SyncGroupProperties {
  readonly syncGroupStatus?: string;
  readonly uniqueId?: string;
}

/** Sync Group object. */
export interface SyncGroup extends ArmResource {
  readonly properties?: SyncGroupProperties;
}

/** Array of SyncGroup. */
export interface SyncGroupArray {
  readonly value?: readonly SyncGroup[];
}

/** CloudEndpoint Properties object. */
export interface CloudEndpointProperties {
  readonly backupEnabled?: boolean;
  readonly friendlyName?: string;
  readonly lastWorkflowId?: string;
  readonly partnershipId?: string;
  readonly provisioningState?: string;
  readonly storageAccount?: string;
  readonly storageAccountKey?: string;
  readonly storageAccountResourceId?: string;
  readonly storageAccountShareName?: string;
  readonly storageAccountTenantId?: string;
}

/** Cloud Endpoint object. */
export interface CloudEndpoint extends ArmResource {
  readonly properties?: CloudEndpointProperties;
}

/** Array of CloudEndpoint. */
export interface CloudEndpointArray {
  readonly value?: readonly CloudEndpoint[];
}

/** ServerEndpoint Properties object. */
export interface ServerEndpointProperties {
  readonly byteProgress?: number;
  readonly byteTotal?: number;
  readonly cloudTiering?: FeatureStatus;
  readonly currentProgressType?: ProgressType;
  readonly friendlyName?: string;
  readonly itemDownloadErrorCount?: number;
  readonly itemProgressCount?: number;
  readonly itemTotalCount?: number;
  readonly itemUploadErrorCount?: number;
  readonly lastSyncSuccess?: string;
  readonly lastWorkflowId?: string;
  readonly provisioningState?: string;
  readonly serverLocalPath?: string;
  readonly serverResourceId?: string;
  readonly syncErrorContext?: string;
  readonly syncErrorDirection?: ProgressType;
  readonly syncErrorState?: string;
  readonly syncErrorStateTimestamp?: string;
  readonly totalProgress?: number;
  readonly volumeFreeSpacePercent?: number;
}

/** Server Endpoint object. */
export interface ServerEndpoint extends ArmResource {
  readonly properties?: ServerEndpointProperties;
}

/** Array of ServerEndpoint. */
export interface ServerEndpointArray {
  readonly value?: readonly ServerEndpoint[];
}

/** Workflow Properties object. */
export interface WorkflowProperties {
  readonly lastOperationId?: string;
  readonly lastStepName?: string;
  readonly operation?: OperationDirection;
  readonly status?: WorkflowStatus;
  readonly steps?: string;
}

/** Workflow resource. */
export interface Workflow extends ArmResource {
  readonly properties?: WorkflowProperties;
}

/** Backup request. */
export interface BackupRequest {
  readonly azureFileShare?: string;
}

/** Post Backup Response Properties object. */
export interface PostBackupResponseProperties {
  readonly cloudEndpointName?: string;
}

/** Post Backup Response. */
export interface PostBackupResponse {
  readonly backupMetadata?: PostBackupResponseProperties;
}

/** Restore file spec. */
export interface RestoreFileSpec {
  readonly isdir?: boolean;
  readonly path?: string;
}

/** Post Restore Request. */
export interface PostRestoreRequest {
  readonly azureFileShareUri?: string;
  readonly failedFileList?: string;
  readonly partition?: string;
  readonly replicaGroup?: string;
  readonly requestId?: string;
  readonly restoreFileSpec?: readonly RestoreFileSpec[];
  readonly sourceAzureFileShareUri?: string;
  readonly status?: string;
}

/** Pre Restore request object. */
export interface PreRestoreRequest {
  readonly azureFileShareUri?: string;
  readonly backupMetadataPropertyBag?: string;
  readonly partition?: string;
  readonly pauseWaitForSyncDrainTimePeriodInSeconds?: number;
  readonly replicaGroup?: string;
  readonly requestId?: string;
  readonly restoreFileSpec?: readonly RestoreFileSpec[];
  readonly sourceAzureFileShareUri?: string;
  readonly status?: string;
}

/** Error Details object. */
export interface StorageSyncErrorDetails {
  readonly code?: string;
  readonly message?: string;
  readonly target?: string;
}

/** Error type. */
export interface StorageSyncError {
  readonly code?: string;
  readonly details?: StorageSyncErrorDetails;
  readonly message?: string;
}

/** Long-running operation accepted with `202`; poll `location` or `azureAsyncOperation`. */
export interface AcceptedOperation {
  readonly kind: "accepted";
  readonly status: number;
  readonly location?: string;
  readonly azureAsyncOperation?: string;
  readonly retryAfter?: string;
}

/** Operation that finished synchronously. */
export interface CompletedOperation<T> {
  readonly kind: "completed";
  readonly status: number;
  readonly value?: T;
}

/** Outcome of an operation that may be long-running. */
export type OperationResult<T> = CompletedOperation<T> | AcceptedOperation;

/** Per-call options. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
}

/** Constructor options for {@link StorageSyncClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  readonly baseUrl?: string;
  /** `api-version` query value, defaults to `2017-06-05-preview`. */
  readonly apiVersion?: string;
  /** OAuth2 bearer token sent as `Authorization: Bearer <token>`. */
  readonly token?: string;
  /** Extra headers merged into every request. */
  readonly headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  readonly timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  readonly maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  readonly baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  readonly fetch?: FetchLike;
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
const DEFAULT_API_VERSION = "2017-06-05-preview";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

/** Raw response returned by the internal transport. */
interface RawResult {
  readonly status: number;
  readonly headers: Headers;
  readonly data: unknown;
}

/** Extra request settings used by the internal transport. */
interface SendOptions {
  readonly query?: Record<string, QueryValue>;
  readonly body?: unknown;
  readonly signal?: AbortSignal;
}

/** Path parameters keyed by their OpenAPI template name. */
type PathParams = Readonly<Record<string, string>>;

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

function fillPath(template: string, params: PathParams): string {
  return template.replace(/\{([^}]+)\}/g, (_match, rawKey: string) => {
    const key = rawKey.trim();
    const value = params[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    if (value === "." || value === ".." || value.includes("/") || value.includes("\\")) {
      throw new Error(`Path traversal segment rejected: ${key}`);
    }
    return encodeURIComponent(value);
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

function toOperation<T>(raw: RawResult): OperationResult<T> {
  if (raw.status === 202) {
    const location = raw.headers.get("Location");
    const azureAsyncOperation = raw.headers.get("Azure-AsyncOperation");
    const retryAfter = raw.headers.get("Retry-After");
    return {
      kind: "accepted",
      status: raw.status,
      ...(location === null ? {} : { location }),
      ...(azureAsyncOperation === null ? {} : { azureAsyncOperation }),
      ...(retryAfter === null ? {} : { retryAfter }),
    };
  }
  const value = raw.data as T | undefined;
  return { kind: "completed", status: raw.status, ...(value === undefined ? {} : { value }) };
}

/**
 * Typed client for the Microsoft Storage Sync management API.
 *
 * @example
 * const client = new StorageSyncClient({ token: azureAccessToken });
 * const services = await client.listStorageSyncServicesBySubscription(subscriptionId);
 */
export class StorageSyncClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.token = options.token;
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

  /** `GET /providers/Microsoft.StorageSync/operations` - list every Storage Sync REST operation. */
  async listOperations(options: RequestOptions = {}): Promise<OperationEntityListResult> {
    return this.send<OperationEntityListResult>("GET", OPERATIONS, { signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.StorageSync/storageSyncServices`. */
  async listStorageSyncServicesBySubscription(
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<StorageSyncServiceArray> {
    const path = fillPath(SUBSCRIPTION_SERVICES, { subscriptionId });
    return this.send<StorageSyncServiceArray>("GET", path, { signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.StorageSync/storageSyncServices`. */
  async listStorageSyncServicesByResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<StorageSyncServiceArray> {
    const path = fillPath(SERVICES, { subscriptionId, resourceGroupName });
    return this.send<StorageSyncServiceArray>("GET", path, { signal: options.signal });
  }

  /** `DELETE .../storageSyncServices/{storageSyncServiceName}`. */
  async deleteStorageSyncService(
    subscriptionId: string,
    resourceGroupName: string,
    storageSyncServiceName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = fillPath(SERVICE, { subscriptionId, resourceGroupName, storageSyncServiceName });
    await this.sendRaw("DELETE", path, { signal: options.signal });
  }

  /** `GET .../storageSyncServices/{storageSyncServiceName}`. */
  async getStorageSyncService(
    subscriptionId: string,
    resourceGroupName: string,
    storageSyncServiceName: string,
    options: RequestOptions = {}
  ): Promise<StorageSyncService> {
    const path = fillPath(SERVICE, { subscriptionId, resourceGroupName, storageSyncServiceName });
    return this.send<StorageSyncService>("GET", path, { signal: options.signal });
  }

  /** `PATCH .../storageSyncServices/{storageSyncServiceName}`. */
  async updateStorageSyncService(
    subscriptionId: string,
    resourceGroupName: string,
    storageSyncServiceName: string,
    body: StorageSyncService,
    options: RequestOptions = {}
  ): Promise<StorageSyncService> {
    const path = fillPath(SERVICE, { subscriptionId, resourceGroupName, storageSyncServiceName });
    return this.send<StorageSyncService>("PATCH", path, { body, signal: options.signal });
  }

  /** `PUT .../storageSyncServices/{storageSyncServiceName}`. */
  async createStorageSyncService(
    subscriptionId: string,
    resourceGroupName: string,
    storageSyncServiceName: string,
    body: StorageSyncService,
    options: RequestOptions = {}
  ): Promise<StorageSyncService> {
    const path = fillPath(SERVICE, { subscriptionId, resourceGroupName, storageSyncServiceName });
    return this.send<StorageSyncService>("PUT", path, { body, signal: options.signal });
  }

  /** `GET .../storageSyncServices/{name}/registeredServers`. */
  async listRegisteredServers(
    subscriptionId: string,
    resourceGroupName: string,
    storageSyncServiceName: string,
    options: RequestOptions = {}
  ): Promise<RegisteredServerArray> {
    const path = fillPath(REGISTERED_SERVERS, { subscriptionId, resourceGroupName, storageSyncServiceName });
    return this.send<RegisteredServerArray>("GET", path, { signal: options.signal });
  }

  /** `DELETE .../registeredServers/{serverId}`. */
  async deleteRegisteredServer(
    subscriptionId: string,
    resourceGroupName: string,
    storageSyncServiceName: string,
    serverId: string,
    options: RequestOptions = {}
  ): Promise<OperationResult<null>> {
    const path = fillPath(REGISTERED_SERVER, { subscriptionId, resourceGroupName, storageSyncServiceName, serverId });
    return toOperation<null>(await this.sendRaw("DELETE", path, { signal: options.signal }));
  }

  /** `GET .../registeredServers/{serverId}`. */
  async getRegisteredServer(
    subscriptionId: string,
    resourceGroupName: string,
    storageSyncServiceName: string,
    serverId: string,
    options: RequestOptions = {}
  ): Promise<RegisteredServer> {
    const path = fillPath(REGISTERED_SERVER, { subscriptionId, resourceGroupName, storageSyncServiceName, serverId });
    return this.send<RegisteredServer>("GET", path, { signal: options.signal });
  }

  /** `PUT .../registeredServers/{serverId}`. */
  async createRegisteredServer(
    subscriptionId: string,
    resourceGroupName: string,
    storageSyncServiceName: string,
    serverId: string,
    body: RegisteredServer,
    options: RequestOptions = {}
  ): Promise<OperationResult<RegisteredServer>> {
    const path = fillPath(REGISTERED_SERVER, { subscriptionId, resourceGroupName, storageSyncServiceName, serverId });
    return toOperation<RegisteredServer>(
      await this.sendRaw("PUT", path, { body, signal: options.signal })
    );
  }

  /** `GET .../storageSyncServices/{name}/syncGroups`. */
  async listSyncGroups(
    subscriptionId: string,
    resourceGroupName: string,
    storageSyncServiceName: string,
    options: RequestOptions = {}
  ): Promise<SyncGroupArray> {
    const path = fillPath(SYNC_GROUPS, { subscriptionId, resourceGroupName, storageSyncServiceName });
    return this.send<SyncGroupArray>("GET", path, { signal: options.signal });
  }

  /** `DELETE .../syncGroups/{syncGroupName}`. */
  async deleteSyncGroup(
    subscriptionId: string,
    resourceGroupName: string,
    storageSyncServiceName: string,
    syncGroupName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = fillPath(SYNC_GROUP, {
      subscriptionId,
      resourceGroupName,
      storageSyncServiceName,
      syncGroupName,
    });
    await this.sendRaw("DELETE", path, { signal: options.signal });
  }

  /** `GET .../syncGroups/{syncGroupName}`. */
  async getSyncGroup(
    subscriptionId: string,
    resourceGroupName: string,
    storageSyncServiceName: string,
    syncGroupName: string,
    options: RequestOptions = {}
  ): Promise<SyncGroup> {
    const path = fillPath(SYNC_GROUP, {
      subscriptionId,
      resourceGroupName,
      storageSyncServiceName,
      syncGroupName,
    });
    return this.send<SyncGroup>("GET", path, { signal: options.signal });
  }

  /** `PUT .../syncGroups/{syncGroupName}`. */
  async createSyncGroup(
    subscriptionId: string,
    resourceGroupName: string,
    storageSyncServiceName: string,
    syncGroupName: string,
    body: SyncGroup,
    options: RequestOptions = {}
  ): Promise<SyncGroup> {
    const path = fillPath(SYNC_GROUP, {
      subscriptionId,
      resourceGroupName,
      storageSyncServiceName,
      syncGroupName,
    });
    return this.send<SyncGroup>("PUT", path, { body, signal: options.signal });
  }

  /** `GET .../syncGroups/{syncGroupName}/cloudEndpoints`. */
  async listCloudEndpoints(
    subscriptionId: string,
    resourceGroupName: string,
    storageSyncServiceName: string,
    syncGroupName: string,
    options: RequestOptions = {}
  ): Promise<CloudEndpointArray> {
    const path = fillPath(CLOUD_ENDPOINTS, {
      subscriptionId,
      resourceGroupName,
      storageSyncServiceName,
      syncGroupName,
    });
    return this.send<CloudEndpointArray>("GET", path, { signal: options.signal });
  }

  /** `DELETE .../cloudEndpoints/{cloudEndpointName}`. */
  async deleteCloudEndpoint(
    subscriptionId: string,
    resourceGroupName: string,
    storageSyncServiceName: string,
    syncGroupName: string,
    cloudEndpointName: string,
    options: RequestOptions = {}
  ): Promise<OperationResult<null>> {
    const path = fillPath(CLOUD_ENDPOINT, {
      subscriptionId,
      resourceGroupName,
      storageSyncServiceName,
      syncGroupName,
      cloudEndpointName,
    });
    return toOperation<null>(await this.sendRaw("DELETE", path, { signal: options.signal }));
  }

  /** `GET .../cloudEndpoints/{cloudEndpointName}`. */
  async getCloudEndpoint(
    subscriptionId: string,
    resourceGroupName: string,
    storageSyncServiceName: string,
    syncGroupName: string,
    cloudEndpointName: string,
    options: RequestOptions = {}
  ): Promise<CloudEndpoint> {
    const path = fillPath(CLOUD_ENDPOINT, {
      subscriptionId,
      resourceGroupName,
      storageSyncServiceName,
      syncGroupName,
      cloudEndpointName,
    });
    return this.send<CloudEndpoint>("GET", path, { signal: options.signal });
  }

  /** `PUT .../cloudEndpoints/{cloudEndpointName}`. */
  async createCloudEndpoint(
    subscriptionId: string,
    resourceGroupName: string,
    storageSyncServiceName: string,
    syncGroupName: string,
    cloudEndpointName: string,
    body: CloudEndpoint,
    options: RequestOptions = {}
  ): Promise<OperationResult<CloudEndpoint>> {
    const path = fillPath(CLOUD_ENDPOINT, {
      subscriptionId,
      resourceGroupName,
      storageSyncServiceName,
      syncGroupName,
      cloudEndpointName,
    });
    return toOperation<CloudEndpoint>(await this.sendRaw("PUT", path, { body, signal: options.signal }));
  }

  /** `POST .../cloudEndpoints/{cloudEndpointName}/postbackup`. */
  async postBackup(
    subscriptionId: string,
    resourceGroupName: string,
    storageSyncServiceName: string,
    syncGroupName: string,
    cloudEndpointName: string,
    body: BackupRequest,
    options: RequestOptions = {}
  ): Promise<OperationResult<PostBackupResponse>> {
    const path = fillPath(`${CLOUD_ENDPOINT}/postbackup`, {
      subscriptionId,
      resourceGroupName,
      storageSyncServiceName,
      syncGroupName,
      cloudEndpointName,
    });
    return toOperation<PostBackupResponse>(await this.sendRaw("POST", path, { body, signal: options.signal }));
  }

  /** `POST .../cloudEndpoints/{cloudEndpointName}/postrestore`. */
  async postRestore(
    subscriptionId: string,
    resourceGroupName: string,
    storageSyncServiceName: string,
    syncGroupName: string,
    cloudEndpointName: string,
    body: PostRestoreRequest,
    options: RequestOptions = {}
  ): Promise<OperationResult<null>> {
    const path = fillPath(`${CLOUD_ENDPOINT}/postrestore`, {
      subscriptionId,
      resourceGroupName,
      storageSyncServiceName,
      syncGroupName,
      cloudEndpointName,
    });
    return toOperation<null>(await this.sendRaw("POST", path, { body, signal: options.signal }));
  }

  /** `POST .../cloudEndpoints/{cloudEndpointName}/prebackup`. */
  async preBackup(
    subscriptionId: string,
    resourceGroupName: string,
    storageSyncServiceName: string,
    syncGroupName: string,
    cloudEndpointName: string,
    body: BackupRequest,
    options: RequestOptions = {}
  ): Promise<OperationResult<null>> {
    const path = fillPath(`${CLOUD_ENDPOINT}/prebackup`, {
      subscriptionId,
      resourceGroupName,
      storageSyncServiceName,
      syncGroupName,
      cloudEndpointName,
    });
    return toOperation<null>(await this.sendRaw("POST", path, { body, signal: options.signal }));
  }

  /** `POST .../cloudEndpoints/{cloudEndpointName}/prerestore`. */
  async preRestore(
    subscriptionId: string,
    resourceGroupName: string,
    storageSyncServiceName: string,
    syncGroupName: string,
    cloudEndpointName: string,
    body: PreRestoreRequest,
    options: RequestOptions = {}
  ): Promise<OperationResult<null>> {
    const path = fillPath(`${CLOUD_ENDPOINT}/prerestore`, {
      subscriptionId,
      resourceGroupName,
      storageSyncServiceName,
      syncGroupName,
      cloudEndpointName,
    });
    return toOperation<null>(await this.sendRaw("POST", path, { body, signal: options.signal }));
  }

  /** `POST .../cloudEndpoints/{cloudEndpointName}/restoreheartbeat`. */
  async restoreHeartbeat(
    subscriptionId: string,
    resourceGroupName: string,
    storageSyncServiceName: string,
    syncGroupName: string,
    cloudEndpointName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = fillPath(`${CLOUD_ENDPOINT}/restoreheartbeat`, {
      subscriptionId,
      resourceGroupName,
      storageSyncServiceName,
      syncGroupName,
      cloudEndpointName,
    });
    await this.sendRaw("POST", path, { signal: options.signal });
  }

  /** `GET .../syncGroups/{syncGroupName}/serverEndpoints`. */
  async listServerEndpoints(
    subscriptionId: string,
    resourceGroupName: string,
    storageSyncServiceName: string,
    syncGroupName: string,
    options: RequestOptions = {}
  ): Promise<ServerEndpointArray> {
    const path = fillPath(SERVER_ENDPOINTS, {
      subscriptionId,
      resourceGroupName,
      storageSyncServiceName,
      syncGroupName,
    });
    return this.send<ServerEndpointArray>("GET", path, { signal: options.signal });
  }

  /** `DELETE .../serverEndpoints/{serverEndpointName}`. */
  async deleteServerEndpoint(
    subscriptionId: string,
    resourceGroupName: string,
    storageSyncServiceName: string,
    syncGroupName: string,
    serverEndpointName: string,
    options: RequestOptions = {}
  ): Promise<OperationResult<null>> {
    const path = fillPath(SERVER_ENDPOINT, {
      subscriptionId,
      resourceGroupName,
      storageSyncServiceName,
      syncGroupName,
      serverEndpointName,
    });
    return toOperation<null>(await this.sendRaw("DELETE", path, { signal: options.signal }));
  }

  /** `GET .../serverEndpoints/{serverEndpointName}`. */
  async getServerEndpoint(
    subscriptionId: string,
    resourceGroupName: string,
    storageSyncServiceName: string,
    syncGroupName: string,
    serverEndpointName: string,
    options: RequestOptions = {}
  ): Promise<ServerEndpoint> {
    const path = fillPath(SERVER_ENDPOINT, {
      subscriptionId,
      resourceGroupName,
      storageSyncServiceName,
      syncGroupName,
      serverEndpointName,
    });
    return this.send<ServerEndpoint>("GET", path, { signal: options.signal });
  }

  /** `PATCH .../serverEndpoints/{serverEndpointName}`. */
  async updateServerEndpoint(
    subscriptionId: string,
    resourceGroupName: string,
    storageSyncServiceName: string,
    syncGroupName: string,
    serverEndpointName: string,
    body: ServerEndpoint,
    options: RequestOptions = {}
  ): Promise<OperationResult<ServerEndpoint>> {
    const path = fillPath(SERVER_ENDPOINT, {
      subscriptionId,
      resourceGroupName,
      storageSyncServiceName,
      syncGroupName,
      serverEndpointName,
    });
    return toOperation<ServerEndpoint>(await this.sendRaw("PATCH", path, { body, signal: options.signal }));
  }

  /** `PUT .../serverEndpoints/{serverEndpointName}`. */
  async createServerEndpoint(
    subscriptionId: string,
    resourceGroupName: string,
    storageSyncServiceName: string,
    syncGroupName: string,
    serverEndpointName: string,
    body: ServerEndpoint,
    options: RequestOptions = {}
  ): Promise<OperationResult<ServerEndpoint>> {
    const path = fillPath(SERVER_ENDPOINT, {
      subscriptionId,
      resourceGroupName,
      storageSyncServiceName,
      syncGroupName,
      serverEndpointName,
    });
    return toOperation<ServerEndpoint>(await this.sendRaw("PUT", path, { body, signal: options.signal }));
  }

  /** `POST .../serverEndpoints/{serverEndpointName}/recallAction`. */
  async recallServerEndpoint(
    subscriptionId: string,
    resourceGroupName: string,
    storageSyncServiceName: string,
    syncGroupName: string,
    serverEndpointName: string,
    options: RequestOptions = {}
  ): Promise<OperationResult<null>> {
    const path = fillPath(`${SERVER_ENDPOINT}/recallAction`, {
      subscriptionId,
      resourceGroupName,
      storageSyncServiceName,
      syncGroupName,
      serverEndpointName,
    });
    return toOperation<null>(await this.sendRaw("POST", path, { signal: options.signal }));
  }

  /** `GET .../workflows/{workflowId}`. */
  async getWorkflow(
    subscriptionId: string,
    resourceGroupName: string,
    storageSyncServiceName: string,
    workflowId: string,
    options: RequestOptions = {}
  ): Promise<Workflow> {
    const path = fillPath(WORKFLOW, { subscriptionId, resourceGroupName, storageSyncServiceName, workflowId });
    return this.send<Workflow>("GET", path, { signal: options.signal });
  }

  /** `POST .../workflows/{workflowId}/abort`. */
  async abortWorkflow(
    subscriptionId: string,
    resourceGroupName: string,
    storageSyncServiceName: string,
    workflowId: string,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = fillPath(`${WORKFLOW}/abort`, {
      subscriptionId,
      resourceGroupName,
      storageSyncServiceName,
      workflowId,
    });
    await this.sendRaw("POST", path, { signal: options.signal });
  }

  private async send<T>(method: string, path: string, options: SendOptions): Promise<T> {
    const result = await this.sendRaw(method, path, options);
    return result.data as T;
  }

  private async sendRaw(method: string, path: string, options: SendOptions): Promise<RawResult> {
    const url = this.buildUrl(path, { ...options.query, "api-version": this.apiVersion });
    const bodyText = options.body === undefined ? undefined : JSON.stringify(options.body);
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
        if (bodyText !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: bodyText,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return { status: response.status, headers: response.headers, data: parsed };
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

/** Convenience factory mirroring `new StorageSyncClient(options)`. */
export function createClient(options: ClientOptions = {}): StorageSyncClient {
  return new StorageSyncClient(options);
}
