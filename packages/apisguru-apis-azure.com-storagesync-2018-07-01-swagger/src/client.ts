/**
 * Zero-dependency TypeScript SDK for the Microsoft Storage Sync API
 * (`apisguru-apis-azure.com-storagesync-2018-07-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/* Route templates, composed once so every path segment is stored a single time. */
const SUB = "/subscriptions/{subscriptionId}";
const SYNC = "/providers/Microsoft.StorageSync";
const SERVICES = `${SYNC}/storageSyncServices`;
const COLL = `${SUB}${SERVICES}`;
const DISC = `${SUB}/resourceGroups/{resourceGroupName}`;
const SCOPE = `${DISC}${SERVICES}/{storageSyncServiceName}`;
const OPS = `${SYNC}/operations`;
const CHECK = `${SUB}${SYNC}/locations/{locationName}/checkNameAvailability`;
const RS = `${SCOPE}/registeredServers/{serverId}`;
const SG = `${SCOPE}/syncGroups/{syncGroupName}`;
const CE = `${SG}/cloudEndpoints/{cloudEndpointName}`;
const SE = `${SG}/serverEndpoints/{serverEndpointName}`;
const WF = `${SCOPE}/workflows/{workflowId}`;

/* `[method, path template, operationId]` for every operation of the OpenAPI document. */
const ROUTES: readonly (readonly [string, string, string])[] = [
  ["GET", OPS, "Operations_List"],
  ["POST", CHECK, "StorageSyncServices_CheckNameAvailability"],
  ["GET", COLL, "StorageSyncServices_ListBySubscription"],
  ["GET", `${DISC}${SERVICES}`, "StorageSyncServices_ListByResourceGroup"],
  ["DELETE", SCOPE, "StorageSyncServices_Delete"],
  ["GET", SCOPE, "StorageSyncServices_Get"],
  ["PATCH", SCOPE, "StorageSyncServices_Update"],
  ["PUT", SCOPE, "StorageSyncServices_Create"],
  ["GET", `${SCOPE}/registeredServers`, "RegisteredServers_ListByStorageSyncService"],
  ["DELETE", RS, "RegisteredServers_Delete"],
  ["GET", RS, "RegisteredServers_Get"],
  ["PUT", RS, "RegisteredServers_Create"],
  ["POST", `${RS}/triggerRollover`, "RegisteredServers_triggerRollover"],
  ["GET", `${SCOPE}/syncGroups`, "SyncGroups_ListByStorageSyncService"],
  ["DELETE", SG, "SyncGroups_Delete"],
  ["GET", SG, "SyncGroups_Get"],
  ["PUT", SG, "SyncGroups_Create"],
  ["GET", `${SG}/cloudEndpoints`, "CloudEndpoints_ListBySyncGroup"],
  ["DELETE", CE, "CloudEndpoints_Delete"],
  ["GET", CE, "CloudEndpoints_Get"],
  ["PUT", CE, "CloudEndpoints_Create"],
  ["POST", `${CE}/postbackup`, "CloudEndpoints_PostBackup"],
  ["POST", `${CE}/postrestore`, "CloudEndpoints_PostRestore"],
  ["POST", `${CE}/prebackup`, "CloudEndpoints_PreBackup"],
  ["POST", `${CE}/prerestore`, "CloudEndpoints_PreRestore"],
  ["POST", `${CE}/restoreheartbeat`, "CloudEndpoints_restoreheartbeat"],
  ["GET", `${SG}/serverEndpoints`, "ServerEndpoints_ListBySyncGroup"],
  ["DELETE", SE, "ServerEndpoints_Delete"],
  ["GET", SE, "ServerEndpoints_Get"],
  ["PATCH", SE, "ServerEndpoints_Update"],
  ["PUT", SE, "ServerEndpoints_Create"],
  ["POST", `${SE}/recallAction`, "ServerEndpoints_recallAction"],
  ["GET", `${SCOPE}/workflows`, "Workflows_ListByStorageSyncService"],
  ["GET", WF, "Workflows_Get"],
  ["POST", `${WF}/abort`, "Workflows_Abort"],
];

/** 100% of the operations defined in the Storage Sync OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Fields shared by every Azure Resource Manager resource. */
export interface ArmResource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** The operation supported by Storage Sync. */
export interface OperationDisplayInfo {
  readonly description?: string;
  readonly operation?: string;
  readonly provider?: string;
  readonly resource?: string;
}

/** One Storage Sync operation entry. */
export interface OperationEntity {
  readonly display?: OperationDisplayInfo;
  readonly name?: string;
  readonly origin?: string;
}

/** The list of Storage Sync operations. */
export interface OperationEntityListResult {
  readonly nextLink?: string;
  readonly value?: readonly OperationEntity[];
}

/** The CheckNameAvailability operation response. */
export interface CheckNameAvailabilityResult {
  readonly message?: string;
  readonly nameAvailable?: boolean;
  readonly reason?: string;
}

/** Parameters for a check name availability request. */
export interface CheckNameAvailabilityParameters {
  readonly name: string;
  readonly type: "Microsoft.StorageSync/storageSyncServices";
}

/** Storage Sync Service properties. */
export interface StorageSyncServiceProperties {
  readonly storageSyncServiceStatus?: number;
  readonly storageSyncServiceUid?: string;
}

/** Storage Sync Service object. */
export interface StorageSyncService extends ArmResource {
  readonly location?: string;
  readonly tags?: Readonly<Record<string, string>>;
  readonly properties?: StorageSyncServiceProperties;
}

/** Array of StorageSyncServices. */
export interface StorageSyncServiceArray {
  readonly value?: readonly StorageSyncService[];
}

/** The parameters used when creating a storage sync service. */
export interface StorageSyncServiceCreateParameters {
  readonly location: string;
  readonly tags?: Readonly<Record<string, string>>;
  readonly properties?: Readonly<Record<string, unknown>>;
}

/** Parameters for updating a storage sync service. */
export interface StorageSyncServiceUpdateParameters {
  readonly tags?: Readonly<Record<string, string>>;
  readonly properties?: Readonly<Record<string, unknown>>;
}

/** Registered Server properties. */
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
  readonly serverManagementtErrorCode?: number;
  readonly serverOSVersion?: string;
  readonly serverRole?: string;
  readonly serviceLocation?: string;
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

/** The parameters used when creating a registered server. */
export interface RegisteredServerCreateParameters {
  readonly properties?: Partial<RegisteredServerProperties>;
}

/** Trigger Rollover Request. */
export interface TriggerRolloverRequest {
  readonly serverCertificate?: string;
}

/** SyncGroup properties. */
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

/** The parameters used when creating a sync group. */
export interface SyncGroupCreateParameters {
  readonly properties?: Readonly<Record<string, unknown>>;
}

/** CloudEndpoint properties. */
export interface CloudEndpointProperties {
  readonly backupEnabled?: boolean;
  readonly friendlyName?: string;
  readonly lastOperationName?: string;
  readonly lastWorkflowId?: string;
  readonly partnershipId?: string;
  readonly provisioningState?: string;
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

/** CloudEndpoint Properties object used on create. */
export interface CloudEndpointCreateParametersProperties {
  readonly storageAccountResourceId?: string;
  readonly storageAccountShareName?: string;
  readonly storageAccountTenantId?: string;
}

/** The parameters used when creating a cloud endpoint. */
export interface CloudEndpointCreateParameters {
  readonly properties?: CloudEndpointCreateParametersProperties;
}

/** Backup request. */
export interface BackupRequest {
  readonly azureFileShare?: string;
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

/** Post Backup Response properties. */
export interface PostBackupResponseProperties {
  readonly cloudEndpointName?: string;
}

/** Post Backup Response. */
export interface PostBackupResponse {
  readonly backupMetadata?: PostBackupResponseProperties;
}

/** ServerEndpoint properties. */
export interface ServerEndpointProperties {
  readonly cloudTiering?: "on" | "off";
  readonly friendlyName?: string;
  readonly lastOperationName?: string;
  readonly lastWorkflowId?: string;
  readonly provisioningState?: string;
  readonly serverLocalPath?: string;
  readonly serverResourceId?: string;
  readonly syncStatus?: Readonly<Record<string, unknown>>;
  readonly tierFilesOlderThanDays?: number;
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

/** The parameters used when creating a server endpoint. */
export interface ServerEndpointCreateParameters {
  readonly properties?: ServerEndpointProperties;
}

/** Parameters for updating a Server Endpoint. */
export interface ServerEndpointUpdateParameters {
  readonly properties?: Partial<ServerEndpointProperties>;
}

/** The parameters used when calling recall action on server endpoint. */
export interface RecallActionParameters {
  readonly pattern?: string;
  readonly recallPath?: string;
}

/** Workflow properties. */
export interface WorkflowProperties {
  readonly lastOperationId?: string;
  readonly lastStepName?: string;
  readonly operation?: "do" | "undo" | "cancel";
  readonly status?: "active" | "expired" | "succeeded" | "aborted" | "failed";
  readonly steps?: string;
}

/** Workflow resource. */
export interface Workflow extends ArmResource {
  readonly properties?: WorkflowProperties;
}

/** Array of Workflow. */
export interface WorkflowArray {
  readonly value?: readonly Workflow[];
}

/** Outcome of a long-running or header-only operation. */
export interface OperationResult<Data = unknown> {
  readonly status: number;
  readonly data?: Data;
  readonly location?: string;
  readonly azureAsyncOperation?: string;
  readonly retryAfter?: string;
}

/** Constructor options for {@link StorageSyncClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2018-07-01`. */
  apiVersion?: string;
  /** OAuth2 bearer token sent as `Authorization: Bearer <token>`. */
  token?: string;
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
  readonly signal?: AbortSignal;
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

/** Path parameters shared by every resource-scoped operation. */
export interface ScopeParams {
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
  readonly storageSyncServiceName: string;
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

function encodeSegment(key: string, value: string): string {
  if (value === "." || value === "..") {
    throw new Error("Path traversal segment rejected");
  }
  const encoded = encodeURIComponent(value);
  if (encoded.length === 0) {
    throw new Error(`Missing path parameter: ${key}`);
  }
  return encoded;
}

function fillPath(template: string, params: object): string {
  const values = params as Readonly<Record<string, string | undefined>>;
  return template
    .replace(/\{([^}]+)\}/g, (_match, rawKey: string) => {
      const key = rawKey.trim();
      return encodeSegment(key, values[key] ?? "");
    })
    .replace(/\/{2,}/g, "/");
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

function toOperationResult<Data>(result: RawResult): OperationResult<Data> {
  const headers = result.headers;
  return {
    status: result.status,
    data: result.data as Data,
    location: headers.get("Location") ?? undefined,
    azureAsyncOperation: headers.get("Azure-AsyncOperation") ?? undefined,
    retryAfter: headers.get("Retry-After") ?? undefined,
  };
}

/**
 * Typed client for the Microsoft Storage Sync management API.
 *
 * @example
 * const client = new StorageSyncClient({ token: process.env.AZURE_TOKEN });
 * const operations = await client.listOperations();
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
    this.baseUrl = options.baseUrl ?? "https://management.azure.com";
    this.apiVersion = options.apiVersion ?? "2018-07-01";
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
    const url = new URL(`${base}${path.startsWith("/") ? path : `/${path}`}`);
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
    return this.data<OperationEntityListResult>("GET", OPS, {}, options);
  }

  /** `POST .../locations/{locationName}/checkNameAvailability` - check a namespace name. */
  async checkNameAvailability(
    subscriptionId: string,
    locationName: string,
    body: CheckNameAvailabilityParameters,
    options: RequestOptions = {}
  ): Promise<CheckNameAvailabilityResult> {
    return this.data<CheckNameAvailabilityResult>("POST", CHECK, { subscriptionId, locationName }, options, body);
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.StorageSync/storageSyncServices`. */
  async listStorageSyncServicesBySubscription(
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<StorageSyncServiceArray> {
    return this.data<StorageSyncServiceArray>("GET", COLL, { subscriptionId }, options);
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.StorageSync/storageSyncServices`. */
  async listStorageSyncServicesByResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<StorageSyncServiceArray> {
    return this.data<StorageSyncServiceArray>(
      "GET",
      `${DISC}${SERVICES}`,
      { subscriptionId, resourceGroupName },
      options
    );
  }

  /** `GET .../storageSyncServices/{storageSyncServiceName}` - get a StorageSyncService. */
  async getStorageSyncService(scope: ScopeParams, options: RequestOptions = {}): Promise<StorageSyncService> {
    return this.data<StorageSyncService>("GET", SCOPE, scope, options);
  }

  /** `PUT .../storageSyncServices/{storageSyncServiceName}` - create a StorageSyncService. */
  async createStorageSyncService(
    scope: ScopeParams,
    body: StorageSyncServiceCreateParameters,
    options: RequestOptions = {}
  ): Promise<StorageSyncService | OperationResult<StorageSyncService>> {
    return this.resource<StorageSyncService>("PUT", SCOPE, scope, options, body);
  }

  /** `PATCH .../storageSyncServices/{storageSyncServiceName}` - patch a StorageSyncService. */
  async updateStorageSyncService(
    scope: ScopeParams,
    body: StorageSyncServiceUpdateParameters = {},
    options: RequestOptions = {}
  ): Promise<StorageSyncService> {
    return this.data<StorageSyncService>("PATCH", SCOPE, scope, options, body);
  }

  /** `DELETE .../storageSyncServices/{storageSyncServiceName}` - delete a StorageSyncService. */
  async deleteStorageSyncService(scope: ScopeParams, options: RequestOptions = {}): Promise<OperationResult> {
    return this.action("DELETE", SCOPE, scope, options);
  }

  /** `GET .../storageSyncServices/{storageSyncServiceName}/registeredServers`. */
  async listRegisteredServers(scope: ScopeParams, options: RequestOptions = {}): Promise<RegisteredServerArray> {
    return this.data<RegisteredServerArray>("GET", `${SCOPE}/registeredServers`, scope, options);
  }

  /** `GET .../registeredServers/{serverId}` - get a registered server. */
  async getRegisteredServer(
    scope: ScopeParams,
    serverId: string,
    options: RequestOptions = {}
  ): Promise<RegisteredServer> {
    return this.data<RegisteredServer>("GET", RS, { ...scope, serverId }, options);
  }

  /** `PUT .../registeredServers/{serverId}` - add a new registered server. */
  async createRegisteredServer(
    scope: ScopeParams,
    serverId: string,
    body: RegisteredServerCreateParameters,
    options: RequestOptions = {}
  ): Promise<RegisteredServer | OperationResult<RegisteredServer>> {
    return this.resource<RegisteredServer>("PUT", RS, { ...scope, serverId }, options, body);
  }

  /** `DELETE .../registeredServers/{serverId}` - delete the given registered server. */
  async deleteRegisteredServer(
    scope: ScopeParams,
    serverId: string,
    options: RequestOptions = {}
  ): Promise<OperationResult> {
    return this.action("DELETE", RS, { ...scope, serverId }, options);
  }

  /** `POST .../registeredServers/{serverId}/triggerRollover` - trigger certificate rollover. */
  async triggerRollover(
    scope: ScopeParams,
    serverId: string,
    body: TriggerRolloverRequest,
    options: RequestOptions = {}
  ): Promise<OperationResult> {
    return this.action("POST", `${RS}/triggerRollover`, { ...scope, serverId }, options, body);
  }

  /** `GET .../storageSyncServices/{storageSyncServiceName}/syncGroups`. */
  async listSyncGroups(scope: ScopeParams, options: RequestOptions = {}): Promise<SyncGroupArray> {
    return this.data<SyncGroupArray>("GET", `${SCOPE}/syncGroups`, scope, options);
  }

  /** `GET .../syncGroups/{syncGroupName}` - get a SyncGroup. */
  async getSyncGroup(scope: ScopeParams, syncGroupName: string, options: RequestOptions = {}): Promise<SyncGroup> {
    return this.data<SyncGroup>("GET", SG, { ...scope, syncGroupName }, options);
  }

  /** `PUT .../syncGroups/{syncGroupName}` - create a new SyncGroup. */
  async createSyncGroup(
    scope: ScopeParams,
    syncGroupName: string,
    body: SyncGroupCreateParameters,
    options: RequestOptions = {}
  ): Promise<SyncGroup> {
    return this.data<SyncGroup>("PUT", SG, { ...scope, syncGroupName }, options, body);
  }

  /** `DELETE .../syncGroups/{syncGroupName}` - delete a given SyncGroup. */
  async deleteSyncGroup(scope: ScopeParams, syncGroupName: string, options: RequestOptions = {}): Promise<OperationResult> {
    return this.action("DELETE", SG, { ...scope, syncGroupName }, options);
  }

  /** `GET .../syncGroups/{syncGroupName}/cloudEndpoints`. */
  async listCloudEndpoints(
    scope: ScopeParams,
    syncGroupName: string,
    options: RequestOptions = {}
  ): Promise<CloudEndpointArray> {
    return this.data<CloudEndpointArray>("GET", `${SG}/cloudEndpoints`, { ...scope, syncGroupName }, options);
  }

  /** `GET .../cloudEndpoints/{cloudEndpointName}` - get a CloudEndpoint. */
  async getCloudEndpoint(
    scope: ScopeParams,
    syncGroupName: string,
    cloudEndpointName: string,
    options: RequestOptions = {}
  ): Promise<CloudEndpoint> {
    return this.data<CloudEndpoint>("GET", CE, { ...scope, syncGroupName, cloudEndpointName }, options);
  }

  /** `PUT .../cloudEndpoints/{cloudEndpointName}` - create a new CloudEndpoint. */
  async createCloudEndpoint(
    scope: ScopeParams,
    syncGroupName: string,
    cloudEndpointName: string,
    body: CloudEndpointCreateParameters,
    options: RequestOptions = {}
  ): Promise<CloudEndpoint | OperationResult<CloudEndpoint>> {
    return this.resource<CloudEndpoint>("PUT", CE, { ...scope, syncGroupName, cloudEndpointName }, options, body);
  }

  /** `DELETE .../cloudEndpoints/{cloudEndpointName}` - delete a given CloudEndpoint. */
  async deleteCloudEndpoint(
    scope: ScopeParams,
    syncGroupName: string,
    cloudEndpointName: string,
    options: RequestOptions = {}
  ): Promise<OperationResult> {
    return this.action("DELETE", CE, { ...scope, syncGroupName, cloudEndpointName }, options);
  }

  /** `POST .../cloudEndpoints/{cloudEndpointName}/prebackup` - pre backup a CloudEndpoint. */
  async preBackup(
    scope: ScopeParams,
    syncGroupName: string,
    cloudEndpointName: string,
    body: BackupRequest = {},
    options: RequestOptions = {}
  ): Promise<OperationResult> {
    return this.action("POST", `${CE}/prebackup`, { ...scope, syncGroupName, cloudEndpointName }, options, body);
  }

  /** `POST .../cloudEndpoints/{cloudEndpointName}/postbackup` - post backup a CloudEndpoint. */
  async postBackup(
    scope: ScopeParams,
    syncGroupName: string,
    cloudEndpointName: string,
    body: BackupRequest = {},
    options: RequestOptions = {}
  ): Promise<OperationResult<PostBackupResponse>> {
    return this.action<PostBackupResponse>(
      "POST",
      `${CE}/postbackup`,
      { ...scope, syncGroupName, cloudEndpointName },
      options,
      body
    );
  }

  /** `POST .../cloudEndpoints/{cloudEndpointName}/prerestore` - pre restore a CloudEndpoint. */
  async preRestore(
    scope: ScopeParams,
    syncGroupName: string,
    cloudEndpointName: string,
    body: PreRestoreRequest,
    options: RequestOptions = {}
  ): Promise<OperationResult> {
    return this.action("POST", `${CE}/prerestore`, { ...scope, syncGroupName, cloudEndpointName }, options, body);
  }

  /** `POST .../cloudEndpoints/{cloudEndpointName}/postrestore` - post restore a CloudEndpoint. */
  async postRestore(
    scope: ScopeParams,
    syncGroupName: string,
    cloudEndpointName: string,
    body: PostRestoreRequest,
    options: RequestOptions = {}
  ): Promise<OperationResult> {
    return this.action("POST", `${CE}/postrestore`, { ...scope, syncGroupName, cloudEndpointName }, options, body);
  }

  /** `POST .../cloudEndpoints/{cloudEndpointName}/restoreheartbeat` - restore heartbeat. */
  async restoreHeartbeat(
    scope: ScopeParams,
    syncGroupName: string,
    cloudEndpointName: string,
    options: RequestOptions = {}
  ): Promise<OperationResult> {
    return this.action("POST", `${CE}/restoreheartbeat`, { ...scope, syncGroupName, cloudEndpointName }, options);
  }

  /** `GET .../syncGroups/{syncGroupName}/serverEndpoints`. */
  async listServerEndpoints(
    scope: ScopeParams,
    syncGroupName: string,
    options: RequestOptions = {}
  ): Promise<ServerEndpointArray> {
    return this.data<ServerEndpointArray>("GET", `${SG}/serverEndpoints`, { ...scope, syncGroupName }, options);
  }

  /** `GET .../serverEndpoints/{serverEndpointName}` - get a ServerEndpoint. */
  async getServerEndpoint(
    scope: ScopeParams,
    syncGroupName: string,
    serverEndpointName: string,
    options: RequestOptions = {}
  ): Promise<ServerEndpoint> {
    return this.data<ServerEndpoint>("GET", SE, { ...scope, syncGroupName, serverEndpointName }, options);
  }

  /** `PUT .../serverEndpoints/{serverEndpointName}` - create a new ServerEndpoint. */
  async createServerEndpoint(
    scope: ScopeParams,
    syncGroupName: string,
    serverEndpointName: string,
    body: ServerEndpointCreateParameters,
    options: RequestOptions = {}
  ): Promise<ServerEndpoint | OperationResult<ServerEndpoint>> {
    return this.resource<ServerEndpoint>(
      "PUT",
      SE,
      { ...scope, syncGroupName, serverEndpointName },
      options,
      body
    );
  }

  /** `PATCH .../serverEndpoints/{serverEndpointName}` - patch a ServerEndpoint. */
  async updateServerEndpoint(
    scope: ScopeParams,
    syncGroupName: string,
    serverEndpointName: string,
    body: ServerEndpointUpdateParameters = {},
    options: RequestOptions = {}
  ): Promise<ServerEndpoint | OperationResult<ServerEndpoint>> {
    return this.resource<ServerEndpoint>(
      "PATCH",
      SE,
      { ...scope, syncGroupName, serverEndpointName },
      options,
      body
    );
  }

  /** `DELETE .../serverEndpoints/{serverEndpointName}` - delete a ServerEndpoint. */
  async deleteServerEndpoint(
    scope: ScopeParams,
    syncGroupName: string,
    serverEndpointName: string,
    options: RequestOptions = {}
  ): Promise<OperationResult> {
    return this.action("DELETE", SE, { ...scope, syncGroupName, serverEndpointName }, options);
  }

  /** `POST .../serverEndpoints/{serverEndpointName}/recallAction` - recall a server endpoint. */
  async recallAction(
    scope: ScopeParams,
    syncGroupName: string,
    serverEndpointName: string,
    body: RecallActionParameters,
    options: RequestOptions = {}
  ): Promise<OperationResult> {
    return this.action("POST", `${SE}/recallAction`, { ...scope, syncGroupName, serverEndpointName }, options, body);
  }

  /** `GET .../storageSyncServices/{storageSyncServiceName}/workflows`. */
  async listWorkflows(scope: ScopeParams, options: RequestOptions = {}): Promise<WorkflowArray> {
    return this.data<WorkflowArray>("GET", `${SCOPE}/workflows`, scope, options);
  }

  /** `GET .../workflows/{workflowId}` - get a Workflow resource. */
  async getWorkflow(scope: ScopeParams, workflowId: string, options: RequestOptions = {}): Promise<Workflow> {
    return this.data<Workflow>("GET", WF, { ...scope, workflowId }, options);
  }

  /** `POST .../workflows/{workflowId}/abort` - abort the given workflow. */
  async abortWorkflow(scope: ScopeParams, workflowId: string, options: RequestOptions = {}): Promise<OperationResult> {
    return this.action("POST", `${WF}/abort`, { ...scope, workflowId }, options);
  }

  /** JSON-returning operation. */
  private async data<T>(
    method: string,
    template: string,
    params: object,
    options: RequestOptions,
    body?: unknown
  ): Promise<T> {
    const result = await this.sendRaw(method, fillPath(template, params), { body, signal: options.signal });
    return result.data as T;
  }

  /** Operation that answers either with the resource or with an async-operation receipt. */
  private async resource<T>(
    method: string,
    template: string,
    params: object,
    options: RequestOptions,
    body?: unknown
  ): Promise<T | OperationResult<T>> {
    const result = await this.sendRaw(method, fillPath(template, params), { body, signal: options.signal });
    if (result.status === 202 || result.data === undefined) {
      return toOperationResult<T>(result);
    }
    return result.data as T;
  }

  /** Header-only or long-running operation reduced to its receipt. */
  private async action<T = unknown>(
    method: string,
    template: string,
    params: object,
    options: RequestOptions,
    body?: unknown
  ): Promise<OperationResult<T>> {
    const raw = await this.sendRaw(method, fillPath(template, params), { body, signal: options.signal });
    return toOperationResult<T>(raw);
  }

  private async sendRaw(method: string, path: string, options: SendOptions): Promise<RawResult> {
    const url = this.buildUrl(path, { ...options.query, "api-version": this.apiVersion });
    const bodyText = options.body === undefined ? undefined : JSON.stringify(options.body);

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
        const parsed = parseBody(await response.text(), response.ok);

        if (response.ok) {
          return { status: response.status, headers: response.headers, data: parsed };
        }
        if ([429, 502, 503, 504].includes(response.status) && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          await sleep(
            Number.isFinite(retryAfter) && retryAfter > 0
              ? Math.min(retryAfter * 1000, 2_000)
              : this.baseDelayMs * (attempt + 1)
          );
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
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

    throw new Error(`Request failed: ${method} ${path}`);
  }
}

/** Convenience factory mirroring `new StorageSyncClient(options)`. */
export function createClient(options: ClientOptions = {}): StorageSyncClient {
  return new StorageSyncClient(options);
}
