/**
 * Zero-dependency TypeScript SDK for the Microsoft Storage Sync management API
 * (`apisguru-apis-azure.com-storagesync-2017-06-05-preview-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Every untrusted value (path segment, query value, header, JSON body) passes
 * through an explicit validation gate before it reaches the transport.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** A compact `[method, path, operationId]` operation row. */
type OperationRow = readonly [method: string, path: string, operationId: string];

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
const WORKFLOW = `${SERVICE}/workflows/{workflowId}`;

const OPERATION_ROWS: readonly OperationRow[] = [
  ["GET", OPERATIONS, "Operations_List"],
  ["GET", SUBSCRIPTION_SERVICES, "StorageSyncServices_ListBySubscription"],
  ["GET", SERVICES, "StorageSyncServices_ListByResourceGroup"],
  ["DELETE", SERVICE, "StorageSyncServices_Delete"],
  ["GET", SERVICE, "StorageSyncServices_Get"],
  ["PATCH", SERVICE, "StorageSyncServices_Update"],
  ["PUT", SERVICE, "StorageSyncServices_Create"],
  ["GET", REGISTERED_SERVERS, "RegisteredServers_ListByStorageSyncService"],
  ["DELETE", REGISTERED_SERVER, "RegisteredServers_Delete"],
  ["GET", REGISTERED_SERVER, "RegisteredServers_Get"],
  ["PUT", REGISTERED_SERVER, "RegisteredServers_Create"],
  ["GET", SYNC_GROUPS, "SyncGroups_ListByStorageSyncService"],
  ["DELETE", SYNC_GROUP, "SyncGroups_Delete"],
  ["GET", SYNC_GROUP, "SyncGroups_Get"],
  ["PUT", SYNC_GROUP, "SyncGroups_Create"],
  ["GET", CLOUD_ENDPOINTS, "CloudEndpoints_ListBySyncGroup"],
  ["DELETE", CLOUD_ENDPOINT, "CloudEndpoints_Delete"],
  ["GET", CLOUD_ENDPOINT, "CloudEndpoints_Get"],
  ["PUT", CLOUD_ENDPOINT, "CloudEndpoints_Create"],
  ["POST", `${CLOUD_ENDPOINT}/postbackup`, "CloudEndpoints_PostBackup"],
  ["POST", `${CLOUD_ENDPOINT}/postrestore`, "CloudEndpoints_PostRestore"],
  ["POST", `${CLOUD_ENDPOINT}/prebackup`, "CloudEndpoints_PreBackup"],
  ["POST", `${CLOUD_ENDPOINT}/prerestore`, "CloudEndpoints_PreRestore"],
  ["POST", `${CLOUD_ENDPOINT}/restoreheartbeat`, "CloudEndpoints_RestoreHeatbeat"],
  ["GET", SERVER_ENDPOINTS, "ServerEndpoints_ListBySyncGroup"],
  ["DELETE", SERVER_ENDPOINT, "ServerEndpoints_Delete"],
  ["GET", SERVER_ENDPOINT, "ServerEndpoints_Get"],
  ["PATCH", SERVER_ENDPOINT, "ServerEndpoints_Update"],
  ["PUT", SERVER_ENDPOINT, "ServerEndpoints_Create"],
  ["POST", `${SERVER_ENDPOINT}/recallAction`, "ServerEndpoints_Recall"],
  ["GET", WORKFLOW, "Workflows_Get"],
  ["POST", `${WORKFLOW}/abort`, "Workflows_Abort"],
];

/** 100% of the operations defined in the Storage Sync OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = OPERATION_ROWS.map(
  ([method, path, operationId]) => ({ method, path, operationId })
);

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
  /** Async bearer-token source; concurrent requests share a single in-flight refresh. */
  readonly tokenProvider?: () => Promise<string>;
  /** Extra headers merged into every request. */
  readonly headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  readonly timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  readonly maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  readonly baseDelayMs?: number;
  /** Maximum characters accepted from a response body (default 8000000). */
  readonly maxResponseChars?: number;
  /** Maximum characters accepted in a request body (default 2000000). */
  readonly maxRequestChars?: number;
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

const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);
const DEFAULT_MAX_RESPONSE_CHARS = 8_000_000;
const DEFAULT_MAX_REQUEST_CHARS = 2_000_000;
const FORBIDDEN_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);
const HEADER_NAME_RE = /^[A-Za-z0-9!#$%&'*+.^_`|~-]+$/;
const DEFAULT_API_VERSION = /^[0-9]{4}-[0-9]{2}-[0-9]{2}(?:-preview)?$/;
const BEARER_PREFIX_RE = /^Bearer\s+/i;

/** Raw response returned by the internal transport. */
interface RawResult {
  readonly status: number;
  readonly headers: Headers;
  readonly data: unknown;
}

/** Decoded JSON without any attacker-controlled prototype keys. */
function stripUnsafeKeys(value: unknown, depth = 0): unknown {
  if (depth > 64) {
    throw new Error("JSON nesting depth exceeded");
  }
  if (Array.isArray(value)) {
    return value.map((entry) => stripUnsafeKeys(entry, depth + 1));
  }
  if (value !== null && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(value)) {
      if (FORBIDDEN_KEYS.has(key)) continue;
      out[key] = stripUnsafeKeys(entry, depth + 1);
    }
    return out;
  }
  return value;
}

/** Reject CRLF and every other control character in a header value. */
function sanitizeHeaderValue(value: string): string {
  if (/[\u0000-\u0008\u000a-\u001f\u007f]/.test(value)) {
    throw new Error("Invalid control character in header value");
  }
  return value;
}

/** Validate a header name so `Headers.set` can never split or inject. */
function sanitizeHeaderName(name: string): string {
  if (!HEADER_NAME_RE.test(name)) {
    throw new Error("Invalid header name");
  }
  return name;
}

/** Reject traversal-shaped path segments before they are encoded. */
function assertPathSegment(key: string, value: string): void {
  const decoded = (() => {
    try {
      return decodeURIComponent(value);
    } catch {
      return value;
    }
  })();
  const probes = [value, decoded];
  for (const probe of probes) {
    if (probe === "." || probe === "..") {
      throw new Error(`Path traversal segment rejected: ${key}`);
    }
    if (/[/\\\u0000-\u001f\u007f]/.test(probe)) {
      throw new Error(`Path traversal segment rejected: ${key}`);
    }
    if (probe.split(/[%]+/i).some((part) => part === "2e" || part === "2E")) {
      throw new Error(`Path traversal segment rejected: ${key}`);
    }
  }
}

/** Reject prototype-pollution keys in a query map. */
function assertSafeQueryEntries(query: Record<string, QueryValue>): void {
  for (const key of Object.keys(query)) {
    if (FORBIDDEN_KEYS.has(key)) {
      throw new Error(`Unsafe query parameter rejected: ${key}`);
    }
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/** Fill an OpenAPI path template from positional values in template order. */
function fillPath(template: string, values: readonly string[]): string {
  let index = 0;
  return template.replace(/\{([^}]+)\}/g, (_match, rawKey: string) => {
    const key = rawKey.trim();
    const value = values[index++];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    assertPathSegment(key, value);
    return encodeURIComponent(value);
  });
}

function parseBody(text: string, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return stripUnsafeKeys(JSON.parse(text));
  } catch (error) {
    if (error instanceof Error && error.message === "JSON nesting depth exceeded") {
      throw error;
    }
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

function serializeBody(body: unknown, maxChars: number): string | undefined {
  if (body === undefined) {
    return undefined;
  }
  const text = JSON.stringify(body);
  if (text === undefined) {
    return undefined;
  }
  if (text.length > maxChars) {
    throw new Error("Request body exceeds maximum allowed size");
  }
  return text;
}

function toOperation<T>(raw: RawResult): OperationResult<T> {
  if (raw.status === 202) {
    return {
      kind: "accepted",
      status: raw.status,
      location: raw.headers.get("Location") ?? undefined,
      azureAsyncOperation: raw.headers.get("Azure-AsyncOperation") ?? undefined,
      retryAfter: raw.headers.get("Retry-After") ?? undefined,
    };
  }
  return { kind: "completed", status: raw.status, value: raw.data as T | undefined };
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
  private readonly tokenProvider: (() => Promise<string>) | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly maxResponseChars: number;
  private readonly maxRequestChars: number;
  private readonly fetchFn: FetchLike;
  private cachedToken: string | undefined;
  private inflightRefresh: Promise<string> | undefined;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? "https://management.azure.com";
    this.apiVersion = options.apiVersion ?? "2017-06-05-preview";
    if (!DEFAULT_API_VERSION.test(this.apiVersion)) {
      throw new Error("Invalid api-version value");
    }
    this.token = options.token === undefined ? undefined : sanitizeHeaderValue(options.token.replace(BEARER_PREFIX_RE, ""));
    this.tokenProvider = options.tokenProvider;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.maxResponseChars = options.maxResponseChars ?? DEFAULT_MAX_RESPONSE_CHARS;
    this.maxRequestChars = options.maxRequestChars ?? DEFAULT_MAX_REQUEST_CHARS;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const url = new URL(`${base}${path.startsWith("/") ? path : `/${path}`}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.username !== "" || url.password !== "") {
      throw new Error("URL credentials are not allowed");
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    assertSafeQueryEntries(query ?? {});
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Resolve the bearer token, de-duplicating concurrent refreshes. */
  private async resolveToken(): Promise<string | undefined> {
    if (this.cachedToken !== undefined) {
      return this.cachedToken;
    }
    if (this.tokenProvider === undefined) {
      return this.token;
    }
    if (this.inflightRefresh === undefined) {
      this.inflightRefresh = this.tokenProvider()
        .then((token) => {
          const cleaned = sanitizeHeaderValue(token.replace(BEARER_PREFIX_RE, ""));
          this.cachedToken = cleaned;
          return cleaned;
        })
        .finally(() => {
          this.inflightRefresh = undefined;
        });
    }
    return this.inflightRefresh;
  }

  /** `GET /providers/Microsoft.StorageSync/operations` - list every Storage Sync REST operation. */
  async listOperations(options: RequestOptions = {}): Promise<OperationEntityListResult> {
    return this.get<OperationEntityListResult>(OPERATIONS, [], options);
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.StorageSync/storageSyncServices`. */
  async listStorageSyncServicesBySubscription(
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<StorageSyncServiceArray> {
    return this.get<StorageSyncServiceArray>(SUBSCRIPTION_SERVICES, [subscriptionId], options);
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.StorageSync/storageSyncServices`. */
  async listStorageSyncServicesByResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<StorageSyncServiceArray> {
    return this.get<StorageSyncServiceArray>(SERVICES, [subscriptionId, resourceGroupName], options);
  }

  /** `DELETE .../storageSyncServices/{storageSyncServiceName}`. */
  async deleteStorageSyncService(
    subscriptionId: string,
    resourceGroupName: string,
    storageSyncServiceName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.send<void>("DELETE", SERVICE, [subscriptionId, resourceGroupName, storageSyncServiceName], options);
  }

  /** `GET .../storageSyncServices/{storageSyncServiceName}`. */
  async getStorageSyncService(
    subscriptionId: string,
    resourceGroupName: string,
    storageSyncServiceName: string,
    options: RequestOptions = {}
  ): Promise<StorageSyncService> {
    return this.get<StorageSyncService>(
      SERVICE,
      [subscriptionId, resourceGroupName, storageSyncServiceName],
      options
    );
  }

  /** `PATCH .../storageSyncServices/{storageSyncServiceName}`. */
  async updateStorageSyncService(
    subscriptionId: string,
    resourceGroupName: string,
    storageSyncServiceName: string,
    body: StorageSyncService,
    options: RequestOptions = {}
  ): Promise<StorageSyncService> {
    return this.send<StorageSyncService>(
      "PATCH",
      SERVICE,
      [subscriptionId, resourceGroupName, storageSyncServiceName],
      options,
      body
    );
  }

  /** `PUT .../storageSyncServices/{storageSyncServiceName}`. */
  async createStorageSyncService(
    subscriptionId: string,
    resourceGroupName: string,
    storageSyncServiceName: string,
    body: StorageSyncService,
    options: RequestOptions = {}
  ): Promise<StorageSyncService> {
    return this.send<StorageSyncService>(
      "PUT",
      SERVICE,
      [subscriptionId, resourceGroupName, storageSyncServiceName],
      options,
      body
    );
  }

  /** `GET .../storageSyncServices/{name}/registeredServers`. */
  async listRegisteredServers(
    subscriptionId: string,
    resourceGroupName: string,
    storageSyncServiceName: string,
    options: RequestOptions = {}
  ): Promise<RegisteredServerArray> {
    return this.get<RegisteredServerArray>(
      REGISTERED_SERVERS,
      [subscriptionId, resourceGroupName, storageSyncServiceName],
      options
    );
  }

  /** `DELETE .../registeredServers/{serverId}`. */
  async deleteRegisteredServer(
    subscriptionId: string,
    resourceGroupName: string,
    storageSyncServiceName: string,
    serverId: string,
    options: RequestOptions = {}
  ): Promise<OperationResult<null>> {
    return this.lro<null>(
      "DELETE",
      REGISTERED_SERVER,
      [subscriptionId, resourceGroupName, storageSyncServiceName, serverId],
      options
    );
  }

  /** `GET .../registeredServers/{serverId}`. */
  async getRegisteredServer(
    subscriptionId: string,
    resourceGroupName: string,
    storageSyncServiceName: string,
    serverId: string,
    options: RequestOptions = {}
  ): Promise<RegisteredServer> {
    return this.get<RegisteredServer>(
      REGISTERED_SERVER,
      [subscriptionId, resourceGroupName, storageSyncServiceName, serverId],
      options
    );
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
    return this.lro<RegisteredServer>(
      "PUT",
      REGISTERED_SERVER,
      [subscriptionId, resourceGroupName, storageSyncServiceName, serverId],
      options,
      body
    );
  }

  /** `GET .../storageSyncServices/{name}/syncGroups`. */
  async listSyncGroups(
    subscriptionId: string,
    resourceGroupName: string,
    storageSyncServiceName: string,
    options: RequestOptions = {}
  ): Promise<SyncGroupArray> {
    return this.get<SyncGroupArray>(
      SYNC_GROUPS,
      [subscriptionId, resourceGroupName, storageSyncServiceName],
      options
    );
  }

  /** `DELETE .../syncGroups/{syncGroupName}`. */
  async deleteSyncGroup(
    subscriptionId: string,
    resourceGroupName: string,
    storageSyncServiceName: string,
    syncGroupName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.send<void>(
      "DELETE",
      SYNC_GROUP,
      [subscriptionId, resourceGroupName, storageSyncServiceName, syncGroupName],
      options
    );
  }

  /** `GET .../syncGroups/{syncGroupName}`. */
  async getSyncGroup(
    subscriptionId: string,
    resourceGroupName: string,
    storageSyncServiceName: string,
    syncGroupName: string,
    options: RequestOptions = {}
  ): Promise<SyncGroup> {
    return this.get<SyncGroup>(
      SYNC_GROUP,
      [subscriptionId, resourceGroupName, storageSyncServiceName, syncGroupName],
      options
    );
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
    return this.send<SyncGroup>(
      "PUT",
      SYNC_GROUP,
      [subscriptionId, resourceGroupName, storageSyncServiceName, syncGroupName],
      options,
      body
    );
  }

  /** `GET .../syncGroups/{syncGroupName}/cloudEndpoints`. */
  async listCloudEndpoints(
    subscriptionId: string,
    resourceGroupName: string,
    storageSyncServiceName: string,
    syncGroupName: string,
    options: RequestOptions = {}
  ): Promise<CloudEndpointArray> {
    return this.get<CloudEndpointArray>(
      CLOUD_ENDPOINTS,
      [subscriptionId, resourceGroupName, storageSyncServiceName, syncGroupName],
      options
    );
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
    return this.lro<null>(
      "DELETE",
      CLOUD_ENDPOINT,
      [subscriptionId, resourceGroupName, storageSyncServiceName, syncGroupName, cloudEndpointName],
      options
    );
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
    return this.get<CloudEndpoint>(
      CLOUD_ENDPOINT,
      [subscriptionId, resourceGroupName, storageSyncServiceName, syncGroupName, cloudEndpointName],
      options
    );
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
    return this.lro<CloudEndpoint>(
      "PUT",
      CLOUD_ENDPOINT,
      [subscriptionId, resourceGroupName, storageSyncServiceName, syncGroupName, cloudEndpointName],
      options,
      body
    );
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
    return this.lro<PostBackupResponse>(
      "POST",
      `${CLOUD_ENDPOINT}/postbackup`,
      [subscriptionId, resourceGroupName, storageSyncServiceName, syncGroupName, cloudEndpointName],
      options,
      body
    );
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
    return this.lro<null>(
      "POST",
      `${CLOUD_ENDPOINT}/postrestore`,
      [subscriptionId, resourceGroupName, storageSyncServiceName, syncGroupName, cloudEndpointName],
      options,
      body
    );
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
    return this.lro<null>(
      "POST",
      `${CLOUD_ENDPOINT}/prebackup`,
      [subscriptionId, resourceGroupName, storageSyncServiceName, syncGroupName, cloudEndpointName],
      options,
      body
    );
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
    return this.lro<null>(
      "POST",
      `${CLOUD_ENDPOINT}/prerestore`,
      [subscriptionId, resourceGroupName, storageSyncServiceName, syncGroupName, cloudEndpointName],
      options,
      body
    );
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
    await this.send<void>(
      "POST",
      `${CLOUD_ENDPOINT}/restoreheartbeat`,
      [subscriptionId, resourceGroupName, storageSyncServiceName, syncGroupName, cloudEndpointName],
      options
    );
  }

  /** `GET .../syncGroups/{syncGroupName}/serverEndpoints`. */
  async listServerEndpoints(
    subscriptionId: string,
    resourceGroupName: string,
    storageSyncServiceName: string,
    syncGroupName: string,
    options: RequestOptions = {}
  ): Promise<ServerEndpointArray> {
    return this.get<ServerEndpointArray>(
      SERVER_ENDPOINTS,
      [subscriptionId, resourceGroupName, storageSyncServiceName, syncGroupName],
      options
    );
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
    return this.lro<null>(
      "DELETE",
      SERVER_ENDPOINT,
      [subscriptionId, resourceGroupName, storageSyncServiceName, syncGroupName, serverEndpointName],
      options
    );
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
    return this.get<ServerEndpoint>(
      SERVER_ENDPOINT,
      [subscriptionId, resourceGroupName, storageSyncServiceName, syncGroupName, serverEndpointName],
      options
    );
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
    return this.lro<ServerEndpoint>(
      "PATCH",
      SERVER_ENDPOINT,
      [subscriptionId, resourceGroupName, storageSyncServiceName, syncGroupName, serverEndpointName],
      options,
      body
    );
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
    return this.lro<ServerEndpoint>(
      "PUT",
      SERVER_ENDPOINT,
      [subscriptionId, resourceGroupName, storageSyncServiceName, syncGroupName, serverEndpointName],
      options,
      body
    );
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
    return this.lro<null>(
      "POST",
      `${SERVER_ENDPOINT}/recallAction`,
      [subscriptionId, resourceGroupName, storageSyncServiceName, syncGroupName, serverEndpointName],
      options
    );
  }

  /** `GET .../workflows/{workflowId}`. */
  async getWorkflow(
    subscriptionId: string,
    resourceGroupName: string,
    storageSyncServiceName: string,
    workflowId: string,
    options: RequestOptions = {}
  ): Promise<Workflow> {
    return this.get<Workflow>(
      WORKFLOW,
      [subscriptionId, resourceGroupName, storageSyncServiceName, workflowId],
      options
    );
  }

  /** `POST .../workflows/{workflowId}/abort`. */
  async abortWorkflow(
    subscriptionId: string,
    resourceGroupName: string,
    storageSyncServiceName: string,
    workflowId: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.send<void>(
      "POST",
      `${WORKFLOW}/abort`,
      [subscriptionId, resourceGroupName, storageSyncServiceName, workflowId],
      options
    );
  }

  private async get<T>(template: string, values: readonly string[], options: RequestOptions): Promise<T> {
    return this.send<T>("GET", template, values, options);
  }

  private async send<T>(
    method: string,
    template: string,
    values: readonly string[],
    options: RequestOptions,
    body?: unknown
  ): Promise<T> {
    const result = await this.raw(method, template, values, options, body);
    return result.data as T;
  }

  private async lro<T>(
    method: string,
    template: string,
    values: readonly string[],
    options: RequestOptions,
    body?: unknown
  ): Promise<OperationResult<T>> {
    return toOperation<T>(await this.raw(method, template, values, options, body));
  }

  private async raw(
    method: string,
    template: string,
    values: readonly string[],
    options: RequestOptions,
    body?: unknown
  ): Promise<RawResult> {
    return this.transport(method, fillPath(template, values), body, options.signal);
  }

  private async transport(
    method: string,
    path: string,
    body: unknown,
    signal: AbortSignal | undefined
  ): Promise<RawResult> {
    const url = this.buildUrl(path, { "api-version": this.apiVersion });
    const bodyText = serializeBody(body, this.maxRequestChars);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(sanitizeHeaderName(key), sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (bodyText !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        const token = await this.resolveToken();
        if (token !== undefined && token.length > 0) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(token)}`);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: bodyText,
          signal: controller.signal,
        });
        const text = await response.text();
        if (text.length > this.maxResponseChars) {
          throw new ApiError("Response body exceeds maximum allowed size", response.status, undefined);
        }
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return { status: response.status, headers: response.headers, data: parsed };
        }
        const retryable = RETRYABLE_STATUS.has(response.status);
        if (retryable && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const delay =
            Number.isFinite(retryAfter) && retryAfter > 0
              ? Math.min(retryAfter * 1000, 2_000)
              : this.baseDelayMs * (attempt + 1);
          await sleep(delay);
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
        signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${method} ${path}`);
  }
}

/** Convenience factory mirroring `new StorageSyncClient(options)`. */
export function createClient(options: ClientOptions = {}): StorageSyncClient {
  return new StorageSyncClient(options);
}
