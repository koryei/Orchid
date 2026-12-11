/**
 * Zero-dependency TypeScript SDK for the Microsoft Storage Sync API.
 *
 * Web Standards only: `fetch`, `URL`, `Headers`, `AbortController`.
 * Every request is hardened against hostile input (SSRF host overrides, path
 * traversal, prototype pollution, CRLF header injection, oversized payloads).
 *
 * The whole operation surface is described once by the compact `ROUTES` table:
 * `SDK_ENDPOINTS`, the per-operation client methods and their path templates
 * are all derived from it, which keeps the minified bundle tiny.
 */

/* ------------------------------ public types ----------------------------- */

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

/* --------------------------- hardening constants -------------------------- */

export const MAX_PATH_PARAM_LENGTH = 1024;
export const MAX_BODY_BYTES = 1_048_576;
export const MAX_BODY_DEPTH = 32;
export const MAX_QUERY_VALUE_LENGTH = 2048;

/** Traversal segments, encoded separators, control characters, banned keys. */
const TRAV = /^(?:\.|%2e){1,2}$|(?:\.|%2e){2}/i;
const SLASH = /%2f|%5c/i;
const CTRL = /[\u0000-\u001f\u007f]/;
const BAD_KEYS = new Set(["__proto__", "prototype", "constructor"]);

/** Validate one path parameter value (length, CRLF, traversal, separators). */
export function assertSafePathParam(name: string, value: string): string {
  if (value.length > MAX_PATH_PARAM_LENGTH) {
    throw new Error(`Path parameter too long: ${name}`);
  }
  if (CTRL.test(value)) {
    throw new Error(`Invalid control character in path parameter: ${name}`);
  }
  if (TRAV.test(value) || value.includes("..")) {
    throw new Error(`Path traversal sequence in path parameter: ${name}`);
  }
  if (SLASH.test(value) || value.includes("/") || value.includes("\\")) {
    throw new Error(`Path separator in path parameter: ${name}`);
  }
  return value;
}

/** Reject prototype-pollution keys and over-deep payloads. */
export function assertNoPrototypePollution(value: unknown, depth = 0): void {
  if (depth > MAX_BODY_DEPTH) {
    throw new Error("Payload nesting too deep");
  }
  if (value === null || typeof value !== "object") {
    return;
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      assertNoPrototypePollution(item, depth + 1);
    }
    return;
  }
  for (const key of Object.keys(value)) {
    if (BAD_KEYS.has(key)) {
      throw new Error(`Prototype pollution key rejected: ${key}`);
    }
    assertNoPrototypePollution((value as Record<string, unknown>)[key], depth + 1);
  }
}

/** Serialize a body after enforcing depth, size and pollution limits. */
export function serializeBody(body: unknown): string {
  assertNoPrototypePollution(body);
  let text: string;
  try {
    text = JSON.stringify(body) ?? "null";
  } catch {
    throw new Error("Request body is not JSON serializable");
  }
  if (text.length > MAX_BODY_BYTES) {
    throw new Error("Request body too large");
  }
  return text;
}

/** Redact bearer credentials and SAS-style secrets from a message. */
export function redactSecrets(message: string): string {
  return message
    .replace(/Bearer\s+[^\s"',;]+/gi, "Bearer [redacted]")
    .replace(/sig=[^&\s"',]+/gi, "sig=[redacted]");
}

/* ------------------------------ model types ------------------------------ */

/** Common ARM resource envelope fields. */
export interface AzureResourceBase {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

export interface OperationDisplayInfo {
  readonly description?: string;
  readonly operation?: string;
  readonly provider?: string;
  readonly resource?: string;
}

export interface OperationEntity {
  readonly display?: OperationDisplayInfo;
  readonly name?: string;
  readonly origin?: string;
}

export interface OperationEntityListResult {
  readonly nextLink?: string;
  readonly value?: readonly OperationEntity[];
}

export interface CheckNameAvailabilityParameters {
  name: string;
  type: "Microsoft.StorageSync/storageSyncServices";
}

export interface CheckNameAvailabilityResult {
  readonly message?: string;
  readonly nameAvailable?: boolean;
  readonly reason?: "Invalid" | "AlreadyExists";
}

export interface StorageSyncErrorDetails {
  readonly code?: string;
  readonly message?: string;
  readonly target?: string;
}

export interface StorageSyncApiError {
  readonly code?: string;
  readonly details?: StorageSyncErrorDetails;
  readonly message?: string;
  readonly target?: string;
}

export interface StorageSyncError {
  readonly error?: StorageSyncApiError;
  readonly innererror?: StorageSyncApiError;
}

export interface StorageSyncServiceProperties {
  readonly storageSyncServiceStatus?: number;
  readonly storageSyncServiceUid?: string;
}

export interface StorageSyncService extends AzureResourceBase {
  readonly location?: string;
  readonly properties?: StorageSyncServiceProperties;
  readonly tags?: Record<string, string>;
}

export interface StorageSyncServiceArray {
  readonly value?: readonly StorageSyncService[];
}

export interface StorageSyncServiceCreateParameters {
  location: string;
  properties?: JsonObject;
  tags?: Record<string, string>;
}

export interface StorageSyncServiceUpdateParameters {
  properties?: JsonObject;
  tags?: Record<string, string>;
}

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

export interface RegisteredServer extends AzureResourceBase {
  readonly properties?: RegisteredServerProperties;
}

export interface RegisteredServerArray {
  readonly value?: readonly RegisteredServer[];
}

export interface RegisteredServerCreateParameters {
  properties?: JsonObject;
}

export interface TriggerRolloverRequest {
  serverCertificate?: string;
}

export interface SyncGroupProperties {
  readonly syncGroupStatus?: string;
  readonly uniqueId?: string;
}

export interface SyncGroup extends AzureResourceBase {
  readonly properties?: SyncGroupProperties;
}

export interface SyncGroupArray {
  readonly value?: readonly SyncGroup[];
}

export interface SyncGroupCreateParameters {
  properties?: JsonObject;
}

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

export interface CloudEndpoint extends AzureResourceBase {
  readonly properties?: CloudEndpointProperties;
}

export interface CloudEndpointArray {
  readonly value?: readonly CloudEndpoint[];
}

export interface CloudEndpointCreateParameters {
  properties?: {
    storageAccountResourceId?: string;
    storageAccountShareName?: string;
    storageAccountTenantId?: string;
  };
}

export interface BackupRequest {
  azureFileShare?: string;
}

export interface PostBackupResponseProperties {
  readonly cloudEndpointName?: string;
}

export interface PostBackupResponse {
  readonly backupMetadata?: PostBackupResponseProperties;
}

export interface RestoreFileSpec {
  readonly isdir?: boolean;
  path?: string;
}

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

export interface RecallActionParameters {
  pattern?: string;
  recallPath?: string;
}

export type FeatureStatus = "on" | "off";

export type HealthState =
  | "Healthy"
  | "Error"
  | "SyncBlockedForRestore"
  | "SyncBlockedForChangeDetectionPostRestore"
  | "NoActivity";

export type ProgressType = "none" | "initialize" | "download" | "upload" | "recall";

export type OperationDirection = "do" | "undo" | "cancel";

export type WorkflowStatus = "active" | "expired" | "succeeded" | "aborted" | "failed";

export type OfflineDataTransferState = "InProgress" | "Stopping" | "NotRunning" | "Complete";

export interface SyncSessionStatus {
  readonly lastSyncPerItemErrorCount?: number;
  readonly lastSyncResult?: number;
  readonly lastSyncSuccessTimestamp?: string;
  readonly lastSyncTimestamp?: string;
}

export interface SyncProgressStatus {
  readonly appliedBytes?: number;
  readonly appliedItemCount?: number;
  readonly perItemErrorCount?: number;
  readonly progressTimestamp?: string;
  readonly syncDirection?: ProgressType;
  readonly totalBytes?: number;
  readonly totalItemCount?: number;
}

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

export interface ServerEndpoint extends AzureResourceBase {
  readonly properties?: ServerEndpointProperties;
}

export interface ServerEndpointArray {
  readonly value?: readonly ServerEndpoint[];
}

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

export interface ServerEndpointUpdateParameters {
  properties?: {
    cloudTiering?: FeatureStatus;
    offlineDataTransfer?: FeatureStatus;
    offlineDataTransferShareName?: string;
    tierFilesOlderThanDays?: number;
    volumeFreeSpacePercent?: number;
  };
}

export interface WorkflowProperties {
  readonly lastOperationId?: string;
  readonly lastStepName?: string;
  readonly operation?: OperationDirection;
  readonly status?: WorkflowStatus;
  readonly steps?: string;
}

export interface Workflow extends AzureResourceBase {
  readonly properties?: WorkflowProperties;
}

export interface WorkflowArray {
  readonly value?: readonly Workflow[];
}

/* ------------------------- request parameter types ------------------------ */

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Every operation accepts an `api-version` override. */
export interface ApiVersionParams {
  apiVersion?: string;
}

export interface SubscriptionParams extends ApiVersionParams {
  subscriptionId: string;
}

export interface ResourceGroupParams extends SubscriptionParams {
  resourceGroupName: string;
}

export interface ServiceParams extends ResourceGroupParams {
  storageSyncServiceName: string;
}

export interface RegisteredServerParams extends ServiceParams {
  serverId: string;
}

export interface SyncGroupParams extends ServiceParams {
  syncGroupName: string;
}

export interface CloudEndpointParams extends SyncGroupParams {
  cloudEndpointName: string;
}

export interface ServerEndpointParams extends SyncGroupParams {
  serverEndpointName: string;
}

export interface WorkflowParams extends ServiceParams {
  workflowId: string;
}

export interface CheckNameAvailabilityParams extends SubscriptionParams {
  locationName: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  baseUrl?: string;
  apiVersion?: string;
  accessToken?: string;
  headers?: Record<string, string>;
  timeoutMs?: number;
  maxRetries?: number;
  baseDelayMs?: number;
  fetch?: FetchLike;
}

/** Error thrown for non-2xx responses or malformed payloads. */
export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(redactSecrets(message));
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

/* ------------------------------- shared bits ------------------------------ */

const sleep = (ms: number): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, ms);
  });

/** Interpolate `{param}` placeholders, validating every value. */
export function fillPath(template: string, params: object): string {
  return template.replace(/\{([^}]+)\}/g, (_m: string, name: string): string => {
    const value = (params as Record<string, unknown>)[name];
    if (typeof value !== "string" || value.length === 0) {
      throw new Error(`Missing required path parameter: ${name}`);
    }
    return encodeURIComponent(assertSafePathParam(name, value));
  });
}

const safeHeader = (name: string, value: string): string => {
  if (/[\r\n\u0000]/.test(value)) {
    throw new Error(`Invalid CRLF sequence in header: ${name}`);
  }
  return value;
};

/* --------------------------------- routes -------------------------------- */

const SUB = "/subscriptions/{subscriptionId}";
const RG = `${SUB}/resourceGroups/{resourceGroupName}`;
const PROV = "/providers/Microsoft.StorageSync";
const SVC = `${RG}${PROV}/storageSyncServices/{storageSyncServiceName}`;
const SRV = `${SVC}/registeredServers/{serverId}`;
const SG = `${SVC}/syncGroups/{syncGroupName}`;
const CEP = `${SG}/cloudEndpoints/{cloudEndpointName}`;
const SEP = `${SG}/serverEndpoints/{serverEndpointName}`;
const WF = `${SVC}/workflows/{workflowId}`;

/** One row per OpenAPI operation: `"METHOD template operationId"`. */
const ROUTES: readonly string[] = [
  `GET ${PROV}/operations Operations_List`,
  `POST ${SUB}${PROV}/locations/{locationName}/checkNameAvailability StorageSyncServices_CheckNameAvailability`,
  `GET ${SUB}${PROV}/storageSyncServices StorageSyncServices_ListBySubscription`,
  `GET ${RG}${PROV}/storageSyncServices StorageSyncServices_ListByResourceGroup`,
  `DELETE ${SVC} StorageSyncServices_Delete`,
  `GET ${SVC} StorageSyncServices_Get`,
  `PATCH ${SVC} StorageSyncServices_Update`,
  `PUT ${SVC} StorageSyncServices_Create`,
  `GET ${SVC}/registeredServers RegisteredServers_ListByStorageSyncService`,
  `DELETE ${SRV} RegisteredServers_Delete`,
  `GET ${SRV} RegisteredServers_Get`,
  `PUT ${SRV} RegisteredServers_Create`,
  `POST ${SRV}/triggerRollover RegisteredServers_triggerRollover`,
  `GET ${SVC}/syncGroups SyncGroups_ListByStorageSyncService`,
  `DELETE ${SG} SyncGroups_Delete`,
  `GET ${SG} SyncGroups_Get`,
  `PUT ${SG} SyncGroups_Create`,
  `GET ${SG}/cloudEndpoints CloudEndpoints_ListBySyncGroup`,
  `DELETE ${CEP} CloudEndpoints_Delete`,
  `GET ${CEP} CloudEndpoints_Get`,
  `PUT ${CEP} CloudEndpoints_Create`,
  `POST ${CEP}/postbackup CloudEndpoints_PostBackup`,
  `POST ${CEP}/postrestore CloudEndpoints_PostRestore`,
  `POST ${CEP}/prebackup CloudEndpoints_PreBackup`,
  `POST ${CEP}/prerestore CloudEndpoints_PreRestore`,
  `POST ${CEP}/restoreheartbeat CloudEndpoints_restoreheartbeat`,
  `GET ${SG}/serverEndpoints ServerEndpoints_ListBySyncGroup`,
  `DELETE ${SEP} ServerEndpoints_Delete`,
  `GET ${SEP} ServerEndpoints_Get`,
  `PATCH ${SEP} ServerEndpoints_Update`,
  `PUT ${SEP} ServerEndpoints_Create`,
  `POST ${SEP}/recallAction ServerEndpoints_recallAction`,
  `GET ${SVC}/workflows Workflows_ListByStorageSyncService`,
  `GET ${WF} Workflows_Get`,
  `POST ${WF}/abort Workflows_Abort`,
];

const parse = (row: string): [string, string, string] => {
  const [m = "", t = "", id = ""] = row.split(" ");
  return [m, t, id];
};

/** Operations that carry a JSON request body. */
const hasBody = (m: string, t: string): boolean =>
  m === "PUT" || m === "PATCH" || (m === "POST" && !/heartbeat|abort/.test(t));

/** `StorageSyncServices_CheckNameAvailability` -> `storageSyncServicesCheckNameAvailability`. */
const opName = (id: string): string =>
  id
    .split("_")
    .map((part, i) => (i === 0 ? part.charAt(0).toLowerCase() : part.charAt(0).toUpperCase()) + part.slice(1))
    .join("");

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.map((row) => {
  const [method, path, operationId] = parse(row);
  return { method, path, operationId };
});

/* --------------------------------- client -------------------------------- */

/**
 * Typed client for the Microsoft Storage Sync API.
 *
 * Every operation method is generated from the route table; the declarations
 * below are the typed surface they are installed under.
 */
export interface OrchidClient {
  operationsList(p?: ApiVersionParams, o?: RequestOptions): Promise<OperationEntityListResult>;
  storageSyncServicesCheckNameAvailability(
    p: CheckNameAvailabilityParams,
    body: CheckNameAvailabilityParameters,
    o?: RequestOptions
  ): Promise<CheckNameAvailabilityResult>;
  storageSyncServicesListBySubscription(p: SubscriptionParams, o?: RequestOptions): Promise<StorageSyncServiceArray>;
  storageSyncServicesListByResourceGroup(
    p: ResourceGroupParams,
    o?: RequestOptions
  ): Promise<StorageSyncServiceArray>;
  storageSyncServicesDelete(p: ServiceParams, o?: RequestOptions): Promise<void>;
  storageSyncServicesGet(p: ServiceParams, o?: RequestOptions): Promise<StorageSyncService>;
  storageSyncServicesUpdate(
    p: ServiceParams,
    body: StorageSyncServiceUpdateParameters,
    o?: RequestOptions
  ): Promise<StorageSyncService>;
  storageSyncServicesCreate(
    p: ServiceParams,
    body: StorageSyncServiceCreateParameters,
    o?: RequestOptions
  ): Promise<StorageSyncService>;
  registeredServersListByStorageSyncService(p: ServiceParams, o?: RequestOptions): Promise<RegisteredServerArray>;
  registeredServersDelete(p: RegisteredServerParams, o?: RequestOptions): Promise<void>;
  registeredServersGet(p: RegisteredServerParams, o?: RequestOptions): Promise<RegisteredServer>;
  registeredServersCreate(
    p: RegisteredServerParams,
    body: RegisteredServerCreateParameters,
    o?: RequestOptions
  ): Promise<RegisteredServer>;
  registeredServersTriggerRollover(
    p: RegisteredServerParams,
    body: TriggerRolloverRequest,
    o?: RequestOptions
  ): Promise<void>;
  syncGroupsListByStorageSyncService(p: ServiceParams, o?: RequestOptions): Promise<SyncGroupArray>;
  syncGroupsDelete(p: SyncGroupParams, o?: RequestOptions): Promise<void>;
  syncGroupsGet(p: SyncGroupParams, o?: RequestOptions): Promise<SyncGroup>;
  syncGroupsCreate(p: SyncGroupParams, body: SyncGroupCreateParameters, o?: RequestOptions): Promise<SyncGroup>;
  cloudEndpointsListBySyncGroup(p: SyncGroupParams, o?: RequestOptions): Promise<CloudEndpointArray>;
  cloudEndpointsDelete(p: CloudEndpointParams, o?: RequestOptions): Promise<void>;
  cloudEndpointsGet(p: CloudEndpointParams, o?: RequestOptions): Promise<CloudEndpoint>;
  cloudEndpointsCreate(
    p: CloudEndpointParams,
    body: CloudEndpointCreateParameters,
    o?: RequestOptions
  ): Promise<CloudEndpoint>;
  cloudEndpointsPostBackup(
    p: CloudEndpointParams,
    body: BackupRequest,
    o?: RequestOptions
  ): Promise<PostBackupResponse>;
  cloudEndpointsPostRestore(p: CloudEndpointParams, body: PostRestoreRequest, o?: RequestOptions): Promise<void>;
  cloudEndpointsPreBackup(p: CloudEndpointParams, body: BackupRequest, o?: RequestOptions): Promise<void>;
  cloudEndpointsPreRestore(p: CloudEndpointParams, body: PreRestoreRequest, o?: RequestOptions): Promise<void>;
  cloudEndpointsRestoreheartbeat(p: CloudEndpointParams, o?: RequestOptions): Promise<void>;
  serverEndpointsListBySyncGroup(p: SyncGroupParams, o?: RequestOptions): Promise<ServerEndpointArray>;
  serverEndpointsDelete(p: ServerEndpointParams, o?: RequestOptions): Promise<void>;
  serverEndpointsGet(p: ServerEndpointParams, o?: RequestOptions): Promise<ServerEndpoint>;
  serverEndpointsUpdate(
    p: ServerEndpointParams,
    body: ServerEndpointUpdateParameters,
    o?: RequestOptions
  ): Promise<ServerEndpoint>;
  serverEndpointsCreate(
    p: ServerEndpointParams,
    body: ServerEndpointCreateParameters,
    o?: RequestOptions
  ): Promise<ServerEndpoint>;
  serverEndpointsRecallAction(
    p: ServerEndpointParams,
    body: RecallActionParameters,
    o?: RequestOptions
  ): Promise<void>;
  workflowsListByStorageSyncService(p: ServiceParams, o?: RequestOptions): Promise<WorkflowArray>;
  workflowsGet(p: WorkflowParams, o?: RequestOptions): Promise<Workflow>;
  workflowsAbort(p: WorkflowParams, o?: RequestOptions): Promise<void>;
}

export class OrchidClient {
  readonly baseUrl: string;
  private readonly ver: string;
  private readonly token: string | undefined;
  private readonly hdr: Readonly<Record<string, string>>;
  private readonly timeout: number;
  private readonly retries: number;
  private readonly delayMs: number;
  private readonly f: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? "https://management.azure.com";
    this.ver = options.apiVersion ?? "2018-10-01";
    this.token = options.accessToken;
    this.hdr = options.headers ?? {};
    this.timeout = options.timeoutMs ?? 15_000;
    this.retries = options.maxRetries ?? 2;
    this.delayMs = options.baseDelayMs ?? 50;
    this.f = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query: Record<string, QueryValue> = {}): URL {
    if (/[\r\n]/.test(path)) {
      throw new Error("Invalid CRLF sequence in request path");
    }
    const base = this.baseUrl.replace(/\/$/, "");
    const url = new URL(base + (path[0] === "/" ? path : `/${path}`));
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value === undefined || value === null || value === "") {
        continue;
      }
      const text = String(value);
      if (text.length > MAX_QUERY_VALUE_LENGTH) {
        throw new Error(`Query parameter too long: ${key}`);
      }
      if (/[\r\n\u0000]/.test(text)) {
        throw new Error(`Invalid CRLF sequence in query parameter: ${key}`);
      }
      url.searchParams.set(key, text);
    }
    return url;
  }

  /** Shared pipeline: URL build, auth headers, timeout, retry/backoff. */
  async req<T>(
    m: string,
    path: string,
    params: ApiVersionParams,
    options?: RequestOptions,
    body?: unknown,
    attempt = 0
  ): Promise<T> {
    const url = this.buildUrl(path, { "api-version": params.apiVersion ?? this.ver });
    const payload = body === undefined ? undefined : serializeBody(body);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeout);
    const abort = (): void => controller.abort();
    options?.signal?.addEventListener("abort", abort, { once: true });
    let wait = -1;
    try {
      const headers: Record<string, string> = { ...this.hdr, Accept: "application/json" };
      if (this.token !== undefined) {
        headers.Authorization = `Bearer ${this.token}`;
      }
      if (payload !== undefined) {
        headers["Content-Type"] = "application/json";
      }
      for (const key of Object.keys(headers)) {
        headers[key] = safeHeader(key, headers[key] ?? "");
      }
      const init: RequestInit = { method: m, headers, signal: controller.signal };
      if (payload !== undefined) {
        init.body = payload;
      }

      const response = await this.f(url, init);
      const text = await response.text();
      let data: unknown = text;
      if (text.length === 0) {
        data = undefined;
      } else {
        try {
          data = JSON.parse(text);
        } catch {
          if (response.ok) {
            throw new ApiError("Malformed JSON response", 200, text);
          }
        }
      }

      if (response.ok) {
        return data as T;
      }
      const status = response.status;
      const after = Number(response.headers.get("Retry-After") ?? "0");
      if (status === 429 || (status > 501 && status < 505)) {
        wait = after > 0 ? Math.min(after * 1e3, 2e3) : this.delayMs * (attempt + 1);
      }
      if (wait < 0 || attempt >= this.retries) {
        throw new ApiError(`HTTP ${status} for ${m} ${path}`, status, data);
      }
    } catch (error) {
      if (error instanceof ApiError || attempt >= this.retries) {
        if (error instanceof ApiError) {
          throw error;
        }
        throw new Error(redactSecrets(error instanceof Error ? error.message : "Unknown error"));
      }
      wait = this.delayMs * (attempt + 1);
    } finally {
      clearTimeout(timer);
      options?.signal?.removeEventListener("abort", abort);
    }
    await sleep(wait);
    return this.req<T>(m, path, params, options, body, attempt + 1);
  }
}

type OperationFn = (
  this: OrchidClient,
  params?: ApiVersionParams,
  second?: unknown,
  third?: RequestOptions
) => Promise<unknown>;

const proto = OrchidClient.prototype as unknown as Record<string, OperationFn>;

for (const row of ROUTES) {
  const [method, template, operationId] = parse(row);
  const withBody = hasBody(method, template);
  proto[opName(operationId)] = function (params = {}, second, third) {
    return this.req(
      method,
      fillPath(template, params),
      params,
      withBody ? third : (second as RequestOptions | undefined),
      withBody ? second : undefined
    );
  };
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
