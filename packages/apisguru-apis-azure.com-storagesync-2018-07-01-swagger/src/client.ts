/**
 * Zero-dependency TypeScript SDK for the Microsoft Storage Sync API.
 *
 * Only Web Standards are used: `fetch`, `URL`, `Headers` and `AbortController`.
 * Every operation is one compact row of a route table, so the methods are built
 * in a loop instead of being written out one by one.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SUB = "/subscriptions/{subscriptionId}";
const SER = "/providers/Microsoft.StorageSync/storageSyncServices";
const SCO = `${SUB}/resourceGroups/{resourceGroupName}${SER}/{storageSyncServiceName}`;
const SG = `${SCO}/syncGroups/{syncGroupName}`;
const CE = `${SG}/cloudEndpoints/{cloudEndpointName}`;
const SE = `${SG}/serverEndpoints/{serverEndpointName}`;
const RS = `${SCO}/registeredServers/{serverId}`;
const WF = `${SCO}/workflows/{workflowId}`;

/*
 * `[method, path, operationId, method name, argument spec, result kind]` for
 * every operation. Argument spec letters: `S` spreads the resource scope, `b`
 * is the JSON body, every other letter is a path parameter (see PARAMS).
 */
type Route = readonly [string, string, string, string, string, string];

const PARAMS: Readonly<Record<string, string>> = {
  s: "subscriptionId",
  r: "resourceGroupName",
  l: "locationName",
  g: "syncGroupName",
  c: "cloudEndpointName",
  e: "serverEndpointName",
  i: "serverId",
  w: "workflowId",
};

const ROUTES: readonly Route[] = [
  ["GET", "/providers/Microsoft.StorageSync/operations", "Operations_List", "listOperations", "", "d"],
  ["POST", `${SUB}/providers/Microsoft.StorageSync/locations/{locationName}/checkNameAvailability`, "StorageSyncServices_CheckNameAvailability", "checkNameAvailability", "slb", "d"],
  ["GET", `${SUB}${SER}`, "StorageSyncServices_ListBySubscription", "listStorageSyncServicesBySubscription", "s", "d"],
  ["GET", `${SUB}/resourceGroups/{resourceGroupName}${SER}`, "StorageSyncServices_ListByResourceGroup", "listStorageSyncServicesByResourceGroup", "sr", "d"],
  ["DELETE", SCO, "StorageSyncServices_Delete", "deleteStorageSyncService", "S", "a"],
  ["GET", SCO, "StorageSyncServices_Get", "getStorageSyncService", "S", "d"],
  ["PATCH", SCO, "StorageSyncServices_Update", "updateStorageSyncService", "Sb", "d"],
  ["PUT", SCO, "StorageSyncServices_Create", "createStorageSyncService", "Sb", "r"],
  ["GET", `${SCO}/registeredServers`, "RegisteredServers_ListByStorageSyncService", "listRegisteredServers", "S", "d"],
  ["DELETE", RS, "RegisteredServers_Delete", "deleteRegisteredServer", "Si", "a"],
  ["GET", RS, "RegisteredServers_Get", "getRegisteredServer", "Si", "d"],
  ["PUT", RS, "RegisteredServers_Create", "createRegisteredServer", "Sib", "r"],
  ["POST", `${RS}/triggerRollover`, "RegisteredServers_triggerRollover", "triggerRollover", "Sib", "a"],
  ["GET", `${SCO}/syncGroups`, "SyncGroups_ListByStorageSyncService", "listSyncGroups", "S", "d"],
  ["DELETE", SG, "SyncGroups_Delete", "deleteSyncGroup", "Sg", "a"],
  ["GET", SG, "SyncGroups_Get", "getSyncGroup", "Sg", "d"],
  ["PUT", SG, "SyncGroups_Create", "createSyncGroup", "Sgb", "d"],
  ["GET", `${SG}/cloudEndpoints`, "CloudEndpoints_ListBySyncGroup", "listCloudEndpoints", "Sg", "d"],
  ["DELETE", CE, "CloudEndpoints_Delete", "deleteCloudEndpoint", "Sgc", "a"],
  ["GET", CE, "CloudEndpoints_Get", "getCloudEndpoint", "Sgc", "d"],
  ["PUT", CE, "CloudEndpoints_Create", "createCloudEndpoint", "Sgcb", "r"],
  ["POST", `${CE}/postbackup`, "CloudEndpoints_PostBackup", "postBackup", "Sgcb", "a"],
  ["POST", `${CE}/postrestore`, "CloudEndpoints_PostRestore", "postRestore", "Sgcb", "a"],
  ["POST", `${CE}/prebackup`, "CloudEndpoints_PreBackup", "preBackup", "Sgcb", "a"],
  ["POST", `${CE}/prerestore`, "CloudEndpoints_PreRestore", "preRestore", "Sgcb", "a"],
  ["POST", `${CE}/restoreheartbeat`, "CloudEndpoints_restoreheartbeat", "restoreHeartbeat", "Sgc", "a"],
  ["GET", `${SG}/serverEndpoints`, "ServerEndpoints_ListBySyncGroup", "listServerEndpoints", "Sg", "d"],
  ["DELETE", SE, "ServerEndpoints_Delete", "deleteServerEndpoint", "Sge", "a"],
  ["GET", SE, "ServerEndpoints_Get", "getServerEndpoint", "Sge", "d"],
  ["PATCH", SE, "ServerEndpoints_Update", "updateServerEndpoint", "Sgeb", "r"],
  ["PUT", SE, "ServerEndpoints_Create", "createServerEndpoint", "Sgeb", "r"],
  ["POST", `${SE}/recallAction`, "ServerEndpoints_recallAction", "recallAction", "Sgeb", "a"],
  ["GET", `${SCO}/workflows`, "Workflows_ListByStorageSyncService", "listWorkflows", "S", "d"],
  ["GET", WF, "Workflows_Get", "getWorkflow", "Sw", "d"],
  ["POST", `${WF}/abort`, "Workflows_Abort", "abortWorkflow", "Sw", "a"],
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

/** Path parameters shared by every resource-scoped operation. */
export interface ScopeParams {
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
  readonly storageSyncServiceName: string;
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

interface RawResult {
  readonly status: number;
  readonly headers: Headers;
  readonly data: unknown;
}

interface SendOptions {
  readonly body?: unknown;
  readonly signal?: AbortSignal;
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

function fillPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = params[key] ?? "";
    if (value === "." || value === "..") {
      throw new Error("Path traversal segment rejected");
    }
    const encoded = encodeURIComponent(value);
    if (encoded.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encoded;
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

/** Runtime shape of every route-table-generated method. */
type Method = (...input: unknown[]) => Promise<unknown>;

/**
 * Typed view of the route-table-generated methods (declaration merging keeps
 * the signatures free of runtime cost).
 */
export interface StorageSyncClient {
  listOperations(options?: RequestOptions): Promise<OperationEntityListResult>;
  checkNameAvailability(
    subscriptionId: string,
    locationName: string,
    body: CheckNameAvailabilityParameters,
    options?: RequestOptions
  ): Promise<CheckNameAvailabilityResult>;
  listStorageSyncServicesBySubscription(
    subscriptionId: string,
    options?: RequestOptions
  ): Promise<StorageSyncServiceArray>;
  listStorageSyncServicesByResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    options?: RequestOptions
  ): Promise<StorageSyncServiceArray>;
  getStorageSyncService(scope: ScopeParams, options?: RequestOptions): Promise<StorageSyncService>;
  createStorageSyncService(
    scope: ScopeParams,
    body: StorageSyncServiceCreateParameters,
    options?: RequestOptions
  ): Promise<StorageSyncService | OperationResult<StorageSyncService>>;
  updateStorageSyncService(
    scope: ScopeParams,
    body?: StorageSyncServiceUpdateParameters,
    options?: RequestOptions
  ): Promise<StorageSyncService>;
  deleteStorageSyncService(scope: ScopeParams, options?: RequestOptions): Promise<OperationResult>;
  listRegisteredServers(scope: ScopeParams, options?: RequestOptions): Promise<RegisteredServerArray>;
  getRegisteredServer(
    scope: ScopeParams,
    serverId: string,
    options?: RequestOptions
  ): Promise<RegisteredServer>;
  createRegisteredServer(
    scope: ScopeParams,
    serverId: string,
    body: RegisteredServerCreateParameters,
    options?: RequestOptions
  ): Promise<RegisteredServer | OperationResult<RegisteredServer>>;
  deleteRegisteredServer(
    scope: ScopeParams,
    serverId: string,
    options?: RequestOptions
  ): Promise<OperationResult>;
  triggerRollover(
    scope: ScopeParams,
    serverId: string,
    body: TriggerRolloverRequest,
    options?: RequestOptions
  ): Promise<OperationResult>;
  listSyncGroups(scope: ScopeParams, options?: RequestOptions): Promise<SyncGroupArray>;
  getSyncGroup(scope: ScopeParams, syncGroupName: string, options?: RequestOptions): Promise<SyncGroup>;
  createSyncGroup(
    scope: ScopeParams,
    syncGroupName: string,
    body: SyncGroupCreateParameters,
    options?: RequestOptions
  ): Promise<SyncGroup>;
  deleteSyncGroup(
    scope: ScopeParams,
    syncGroupName: string,
    options?: RequestOptions
  ): Promise<OperationResult>;
  listCloudEndpoints(
    scope: ScopeParams,
    syncGroupName: string,
    options?: RequestOptions
  ): Promise<CloudEndpointArray>;
  getCloudEndpoint(
    scope: ScopeParams,
    syncGroupName: string,
    cloudEndpointName: string,
    options?: RequestOptions
  ): Promise<CloudEndpoint>;
  createCloudEndpoint(
    scope: ScopeParams,
    syncGroupName: string,
    cloudEndpointName: string,
    body: CloudEndpointCreateParameters,
    options?: RequestOptions
  ): Promise<CloudEndpoint | OperationResult<CloudEndpoint>>;
  deleteCloudEndpoint(
    scope: ScopeParams,
    syncGroupName: string,
    cloudEndpointName: string,
    options?: RequestOptions
  ): Promise<OperationResult>;
  preBackup(
    scope: ScopeParams,
    syncGroupName: string,
    cloudEndpointName: string,
    body?: BackupRequest,
    options?: RequestOptions
  ): Promise<OperationResult>;
  postBackup(
    scope: ScopeParams,
    syncGroupName: string,
    cloudEndpointName: string,
    body?: BackupRequest,
    options?: RequestOptions
  ): Promise<OperationResult<PostBackupResponse>>;
  preRestore(
    scope: ScopeParams,
    syncGroupName: string,
    cloudEndpointName: string,
    body: PreRestoreRequest,
    options?: RequestOptions
  ): Promise<OperationResult>;
  postRestore(
    scope: ScopeParams,
    syncGroupName: string,
    cloudEndpointName: string,
    body: PostRestoreRequest,
    options?: RequestOptions
  ): Promise<OperationResult>;
  restoreHeartbeat(
    scope: ScopeParams,
    syncGroupName: string,
    cloudEndpointName: string,
    options?: RequestOptions
  ): Promise<OperationResult>;
  listServerEndpoints(
    scope: ScopeParams,
    syncGroupName: string,
    options?: RequestOptions
  ): Promise<ServerEndpointArray>;
  getServerEndpoint(
    scope: ScopeParams,
    syncGroupName: string,
    serverEndpointName: string,
    options?: RequestOptions
  ): Promise<ServerEndpoint>;
  createServerEndpoint(
    scope: ScopeParams,
    syncGroupName: string,
    serverEndpointName: string,
    body: ServerEndpointCreateParameters,
    options?: RequestOptions
  ): Promise<ServerEndpoint | OperationResult<ServerEndpoint>>;
  updateServerEndpoint(
    scope: ScopeParams,
    syncGroupName: string,
    serverEndpointName: string,
    body?: ServerEndpointUpdateParameters,
    options?: RequestOptions
  ): Promise<ServerEndpoint | OperationResult<ServerEndpoint>>;
  deleteServerEndpoint(
    scope: ScopeParams,
    syncGroupName: string,
    serverEndpointName: string,
    options?: RequestOptions
  ): Promise<OperationResult>;
  recallAction(
    scope: ScopeParams,
    syncGroupName: string,
    serverEndpointName: string,
    body: RecallActionParameters,
    options?: RequestOptions
  ): Promise<OperationResult>;
  listWorkflows(scope: ScopeParams, options?: RequestOptions): Promise<WorkflowArray>;
  getWorkflow(scope: ScopeParams, workflowId: string, options?: RequestOptions): Promise<Workflow>;
  abortWorkflow(scope: ScopeParams, workflowId: string, options?: RequestOptions): Promise<OperationResult>;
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
    const table = this as unknown as Record<string, Method>;
    for (const [method, path, operationId, name, spec, kind] of ROUTES) {
      table[name] = (...input: unknown[]) =>
        this.dispatch(method, path, spec, kind, input);
    }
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

  /** Execute one route-table row with its positional arguments. */
  private async dispatch(
    method: string,
    template: string,
    spec: string,
    kind: string,
    input: readonly unknown[]
  ): Promise<unknown> {
    const params: Record<string, string> = {};
    let body: unknown;
    let index = 0;
    for (const letter of spec) {
      const value = input[index];
      if (letter === "S") {
        Object.assign(params, value as Record<string, string>);
      } else if (letter === "b") {
        body = value;
      } else {
        params[PARAMS[letter] ?? letter] = String(value);
      }
      index += 1;
    }
    const extra = input[index];
    const signal =
      extra !== null && typeof extra === "object" && "signal" in extra
        ? (extra as RequestOptions).signal
        : undefined;
    const raw = await this.sendRaw(method, fillPath(template, params), { body, signal });
    if (kind === "d") {
      return raw.data;
    }
    if (kind === "r" && raw.status !== 202 && raw.data !== undefined) {
      return raw.data;
    }
    return {
      status: raw.status,
      data: raw.data,
      location: raw.headers.get("Location") ?? undefined,
      azureAsyncOperation: raw.headers.get("Azure-AsyncOperation") ?? undefined,
      retryAfter: raw.headers.get("Retry-After") ?? undefined,
    } satisfies OperationResult;
  }

  private async sendRaw(method: string, path: string, options: SendOptions): Promise<RawResult> {
    const url = this.buildUrl(path, { "api-version": this.apiVersion });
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
