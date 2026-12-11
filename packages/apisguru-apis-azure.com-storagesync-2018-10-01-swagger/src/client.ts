/**
 * Zero-dependency TypeScript SDK for the Microsoft Storage Sync API
 * (`apisguru-apis-azure.com-storagesync-2018-10-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Every outbound request is hardened against hostile input: SSRF host
 * overrides, path traversal, prototype pollution, CRLF header injection and
 * oversized/deeply nested payloads.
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
/* Hardening limits                                                    */
/* ------------------------------------------------------------------ */

/** Maximum accepted length of a single path parameter value. */
export const MAX_PATH_PARAM_LENGTH = 1024;
/** Maximum accepted length of a request body once serialized. */
export const MAX_BODY_BYTES = 1_048_576;
/** Maximum accepted nesting depth of a request body. */
export const MAX_BODY_DEPTH = 32;
/** Maximum accepted length of a query-string value. */
export const MAX_QUERY_VALUE_LENGTH = 2048;

const TRAVERSAL_SEGMENT = /^(?:\.|%2e){1,2}$|(?:\.|%2e){2}/i;
const ENCODED_SLASH = /%2f|%5c/i;
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;
const FORBIDDEN_KEYS = new Set(["__proto__", "prototype", "constructor"]);

/**
 * Validate a single path parameter value.
 *
 * Rejects traversal sequences (`..`, `%2e%2e`), encoded slashes/backslashes,
 * control characters (CRLF), separators and oversized values.
 */
export function assertSafePathParam(name: string, value: string): string {
  if (value.length > MAX_PATH_PARAM_LENGTH) {
    throw new Error(`Path parameter too long: ${name}`);
  }
  if (CONTROL_CHARS.test(value)) {
    throw new Error(`Invalid control character in path parameter: ${name}`);
  }
  if (TRAVERSAL_SEGMENT.test(value) || value.includes("..")) {
    throw new Error(`Path traversal sequence in path parameter: ${name}`);
  }
  if (ENCODED_SLASH.test(value) || value.includes("/") || value.includes("\\")) {
    throw new Error(`Path separator in path parameter: ${name}`);
  }
  return value;
}

/**
 * Reject prototype-pollution keys inside an arbitrary value.
 *
 * Walks own enumerable properties only, so the real `Object.prototype` is
 * never touched. Throws on `__proto__`, `constructor` or `prototype` keys and
 * on values nested deeper than {@link MAX_BODY_DEPTH}.
 */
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
    if (FORBIDDEN_KEYS.has(key)) {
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
    .replace(/sig=[^&\s"',]+/gi, "sig=[redacted]")
    .replace(/access_token=[^&\s"',]+/gi, "access_token=[redacted]");
}

/* ------------------------------------------------------------------ */
/* Path templates (identical to the OpenAPI document)                  */
/* ------------------------------------------------------------------ */

const SUB = "/subscriptions/{subscriptionId}";
const RG = `${SUB}/resourceGroups/{resourceGroupName}`;
const PROV = "/providers/Microsoft.StorageSync";
const P_OPERATIONS = `${PROV}/operations`;
const P_CHECK_NAME_AVAILABILITY = `${SUB}${PROV}/locations/{locationName}/checkNameAvailability`;
const P_SERVICES_BY_SUBSCRIPTION = `${SUB}${PROV}/storageSyncServices`;
const P_SERVICES_BY_RESOURCE_GROUP = `${RG}${PROV}/storageSyncServices`;
const P_STORAGE_SYNC_SERVICE = `${P_SERVICES_BY_RESOURCE_GROUP}/{storageSyncServiceName}`;
const P_REGISTERED_SERVERS = `${P_STORAGE_SYNC_SERVICE}/registeredServers`;
const P_REGISTERED_SERVER = `${P_REGISTERED_SERVERS}/{serverId}`;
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
    ["POST", `${P_REGISTERED_SERVER}/triggerRollover`, "RegisteredServers_triggerRollover"],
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
).map(([m, p, o]) => ({ method: m, path: p, operationId: o }));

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
  /** API root, defaults to the ARM endpoint of the OpenAPI document. */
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
    super(redactSecrets(message));
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

const sleep = (ms: number): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, ms);
  });

const fillPath = (template: string, params: object): string =>
  template.replace(/\{([^}]+)\}/g, (_match: string, name: string): string => {
    const value = (params as Record<string, unknown>)[name];
    if (typeof value !== "string" || value.length === 0) {
      throw new Error(`Missing required path parameter: ${name}`);
    }
    return encodeURIComponent(assertSafePathParam(name, value));
  });

const safeHeader = (name: string, value: string): string => {
  if (/[\r\n\u0000]/.test(value)) {
    throw new Error(`Invalid CRLF sequence in header: ${name}`);
  }
  return value;
};

/**
 * Typed client for the Microsoft Storage Sync API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const services = await client.storageSyncServicesListBySubscription({ subscriptionId: "sub" });
 */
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
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    if (/[\r\n]/.test(path)) {
      throw new Error("Invalid CRLF sequence in request path");
    }
    const base = this.baseUrl.replace(/\/$/, "");
    const origin = new URL(base).origin;
    const url = new URL(`${base}${path.startsWith("/") ? path : `/${path}`}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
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

  /** `GET /providers/Microsoft.StorageSync/operations` — list available operations. */
  operationsList(p: ApiVersionParams = {}, o?: RequestOptions): Promise<OperationEntityListResult> {
    return this.r("GET", P_OPERATIONS, p, o);
  }

  /** `POST .../locations/{locationName}/checkNameAvailability` — check namespace name availability. */
  storageSyncServicesCheckNameAvailability(
    p: CheckNameAvailabilityParams,
    body: CheckNameAvailabilityParameters,
    o?: RequestOptions
  ): Promise<CheckNameAvailabilityResult> {
    return this.r("POST", P_CHECK_NAME_AVAILABILITY, p, o, body);
  }

  /** `GET .../storageSyncServices` — list Storage Sync services in a subscription. */
  storageSyncServicesListBySubscription(
    p: SubscriptionParams,
    o?: RequestOptions
  ): Promise<StorageSyncServiceArray> {
    return this.r("GET", P_SERVICES_BY_SUBSCRIPTION, p, o);
  }

  /** `GET .../resourceGroups/{resourceGroupName}/.../storageSyncServices` — list by resource group. */
  storageSyncServicesListByResourceGroup(
    p: ResourceGroupParams,
    o?: RequestOptions
  ): Promise<StorageSyncServiceArray> {
    return this.r("GET", P_SERVICES_BY_RESOURCE_GROUP, p, o);
  }

  /** `DELETE .../storageSyncServices/{storageSyncServiceName}` — delete a Storage Sync service. */
  storageSyncServicesDelete(p: ServiceParams, o?: RequestOptions): Promise<void> {
    return this.r("DELETE", P_STORAGE_SYNC_SERVICE, p, o);
  }

  /** `GET .../storageSyncServices/{storageSyncServiceName}` — get a Storage Sync service. */
  storageSyncServicesGet(p: ServiceParams, o?: RequestOptions): Promise<StorageSyncService> {
    return this.r("GET", P_STORAGE_SYNC_SERVICE, p, o);
  }

  /** `PATCH .../storageSyncServices/{storageSyncServiceName}` — patch a Storage Sync service. */
  storageSyncServicesUpdate(
    p: ServiceParams,
    body: StorageSyncServiceUpdateParameters,
    o?: RequestOptions
  ): Promise<StorageSyncService> {
    return this.r("PATCH", P_STORAGE_SYNC_SERVICE, p, o, body);
  }

  /** `PUT .../storageSyncServices/{storageSyncServiceName}` — create a Storage Sync service. */
  storageSyncServicesCreate(
    p: ServiceParams,
    body: StorageSyncServiceCreateParameters,
    o?: RequestOptions
  ): Promise<StorageSyncService> {
    return this.r("PUT", P_STORAGE_SYNC_SERVICE, p, o, body);
  }

  /** `GET .../registeredServers` — list registered servers of a Storage Sync service. */
  registeredServersListByStorageSyncService(
    p: ServiceParams,
    o?: RequestOptions
  ): Promise<RegisteredServerArray> {
    return this.r("GET", P_REGISTERED_SERVERS, p, o);
  }

  /** `DELETE .../registeredServers/{serverId}` — delete a registered server. */
  registeredServersDelete(p: RegisteredServerParams, o?: RequestOptions): Promise<void> {
    return this.r("DELETE", P_REGISTERED_SERVER, p, o);
  }

  /** `GET .../registeredServers/{serverId}` — get a registered server. */
  registeredServersGet(p: RegisteredServerParams, o?: RequestOptions): Promise<RegisteredServer> {
    return this.r("GET", P_REGISTERED_SERVER, p, o);
  }

  /** `PUT .../registeredServers/{serverId}` — register a server. */
  registeredServersCreate(
    p: RegisteredServerParams,
    body: RegisteredServerCreateParameters,
    o?: RequestOptions
  ): Promise<RegisteredServer> {
    return this.r("PUT", P_REGISTERED_SERVER, p, o, body);
  }

  /** `POST .../registeredServers/{serverId}/triggerRollover` — trigger certificate rollover. */
  registeredServersTriggerRollover(
    p: RegisteredServerParams,
    body: TriggerRolloverRequest,
    o?: RequestOptions
  ): Promise<void> {
    return this.r("POST", `${P_REGISTERED_SERVER}/triggerRollover`, p, o, body);
  }

  /** `GET .../syncGroups` — list sync groups of a Storage Sync service. */
  syncGroupsListByStorageSyncService(p: ServiceParams, o?: RequestOptions): Promise<SyncGroupArray> {
    return this.r("GET", P_SYNC_GROUPS, p, o);
  }

  /** `DELETE .../syncGroups/{syncGroupName}` — delete a sync group. */
  syncGroupsDelete(p: SyncGroupParams, o?: RequestOptions): Promise<void> {
    return this.r("DELETE", P_SYNC_GROUP, p, o);
  }

  /** `GET .../syncGroups/{syncGroupName}` — get a sync group. */
  syncGroupsGet(p: SyncGroupParams, o?: RequestOptions): Promise<SyncGroup> {
    return this.r("GET", P_SYNC_GROUP, p, o);
  }

  /** `PUT .../syncGroups/{syncGroupName}` — create a sync group. */
  syncGroupsCreate(
    p: SyncGroupParams,
    body: SyncGroupCreateParameters,
    o?: RequestOptions
  ): Promise<SyncGroup> {
    return this.r("PUT", P_SYNC_GROUP, p, o, body);
  }

  /** `GET .../cloudEndpoints` — list cloud endpoints of a sync group. */
  cloudEndpointsListBySyncGroup(p: SyncGroupParams, o?: RequestOptions): Promise<CloudEndpointArray> {
    return this.r("GET", P_CLOUD_ENDPOINTS, p, o);
  }

  /** `DELETE .../cloudEndpoints/{cloudEndpointName}` — delete a cloud endpoint. */
  cloudEndpointsDelete(p: CloudEndpointParams, o?: RequestOptions): Promise<void> {
    return this.r("DELETE", P_CLOUD_ENDPOINT, p, o);
  }

  /** `GET .../cloudEndpoints/{cloudEndpointName}` — get a cloud endpoint. */
  cloudEndpointsGet(p: CloudEndpointParams, o?: RequestOptions): Promise<CloudEndpoint> {
    return this.r("GET", P_CLOUD_ENDPOINT, p, o);
  }

  /** `PUT .../cloudEndpoints/{cloudEndpointName}` — create a cloud endpoint. */
  cloudEndpointsCreate(
    p: CloudEndpointParams,
    body: CloudEndpointCreateParameters,
    o?: RequestOptions
  ): Promise<CloudEndpoint> {
    return this.r("PUT", P_CLOUD_ENDPOINT, p, o, body);
  }

  /** `POST .../cloudEndpoints/{cloudEndpointName}/postbackup` — post backup. */
  cloudEndpointsPostBackup(
    p: CloudEndpointParams,
    body: BackupRequest,
    o?: RequestOptions
  ): Promise<PostBackupResponse> {
    return this.r("POST", `${P_CLOUD_ENDPOINT}/postbackup`, p, o, body);
  }

  /** `POST .../cloudEndpoints/{cloudEndpointName}/postrestore` — post restore. */
  cloudEndpointsPostRestore(
    p: CloudEndpointParams,
    body: PostRestoreRequest,
    o?: RequestOptions
  ): Promise<void> {
    return this.r("POST", `${P_CLOUD_ENDPOINT}/postrestore`, p, o, body);
  }

  /** `POST .../cloudEndpoints/{cloudEndpointName}/prebackup` — pre backup. */
  cloudEndpointsPreBackup(
    p: CloudEndpointParams,
    body: BackupRequest,
    o?: RequestOptions
  ): Promise<void> {
    return this.r("POST", `${P_CLOUD_ENDPOINT}/prebackup`, p, o, body);
  }

  /** `POST .../cloudEndpoints/{cloudEndpointName}/prerestore` — pre restore. */
  cloudEndpointsPreRestore(
    p: CloudEndpointParams,
    body: PreRestoreRequest,
    o?: RequestOptions
  ): Promise<void> {
    return this.r("POST", `${P_CLOUD_ENDPOINT}/prerestore`, p, o, body);
  }

  /** `POST .../cloudEndpoints/{cloudEndpointName}/restoreheartbeat` — restore heartbeat. */
  cloudEndpointsRestoreHeartbeat(p: CloudEndpointParams, o?: RequestOptions): Promise<void> {
    return this.r("POST", `${P_CLOUD_ENDPOINT}/restoreheartbeat`, p, o);
  }

  /** `GET .../serverEndpoints` — list server endpoints of a sync group. */
  serverEndpointsListBySyncGroup(
    p: SyncGroupParams,
    o?: RequestOptions
  ): Promise<ServerEndpointArray> {
    return this.r("GET", P_SERVER_ENDPOINTS, p, o);
  }

  /** `DELETE .../serverEndpoints/{serverEndpointName}` — delete a server endpoint. */
  serverEndpointsDelete(p: ServerEndpointParams, o?: RequestOptions): Promise<void> {
    return this.r("DELETE", P_SERVER_ENDPOINT, p, o);
  }

  /** `GET .../serverEndpoints/{serverEndpointName}` — get a server endpoint. */
  serverEndpointsGet(p: ServerEndpointParams, o?: RequestOptions): Promise<ServerEndpoint> {
    return this.r("GET", P_SERVER_ENDPOINT, p, o);
  }

  /** `PATCH .../serverEndpoints/{serverEndpointName}` — patch a server endpoint. */
  serverEndpointsUpdate(
    p: ServerEndpointParams,
    body: ServerEndpointUpdateParameters,
    o?: RequestOptions
  ): Promise<ServerEndpoint> {
    return this.r("PATCH", P_SERVER_ENDPOINT, p, o, body);
  }

  /** `PUT .../serverEndpoints/{serverEndpointName}` — create a server endpoint. */
  serverEndpointsCreate(
    p: ServerEndpointParams,
    body: ServerEndpointCreateParameters,
    o?: RequestOptions
  ): Promise<ServerEndpoint> {
    return this.r("PUT", P_SERVER_ENDPOINT, p, o, body);
  }

  /** `POST .../serverEndpoints/{serverEndpointName}/recallAction` — recall a server endpoint. */
  serverEndpointsRecallAction(
    p: ServerEndpointParams,
    body: RecallActionParameters,
    o?: RequestOptions
  ): Promise<void> {
    return this.r("POST", `${P_SERVER_ENDPOINT}/recallAction`, p, o, body);
  }

  /** `GET .../workflows` — list workflows of a Storage Sync service. */
  workflowsListByStorageSyncService(p: ServiceParams, o?: RequestOptions): Promise<WorkflowArray> {
    return this.r("GET", P_WORKFLOWS, p, o);
  }

  /** `GET .../workflows/{workflowId}` — get a workflow. */
  workflowsGet(p: WorkflowParams, o?: RequestOptions): Promise<Workflow> {
    return this.r("GET", P_WORKFLOW, p, o);
  }

  /** `POST .../workflows/{workflowId}/abort` — abort a workflow. */
  workflowsAbort(p: WorkflowParams, o?: RequestOptions): Promise<void> {
    return this.r("POST", `${P_WORKFLOW}/abort`, p, o);
  }

  /**
   * Shared request pipeline: path interpolation, auth headers, timeout,
   * retry/backoff for 429/502/503/504 and transport failures.
   */
  private async r<T>(
    m: string,
    template: string,
    params: ApiVersionParams,
    options?: RequestOptions,
    body?: unknown,
    attempt = 0
  ): Promise<T> {
    const path = fillPath(template, params);
    const url = this.buildUrl(path, { "api-version": params.apiVersion ?? this.ver });
    const payload = body === undefined ? undefined : serializeBody(body);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeout);
    const abort = (): void => controller.abort();
    options?.signal?.addEventListener("abort", abort, { once: true });
    let backoff = -1;
    try {
      const headers: Record<string, string> = { ...this.hdr, Accept: "application/json" };
      if (this.token !== undefined) {
        headers.Authorization = `Bearer ${this.token}`;
      }
      if (payload !== undefined) {
        headers["Content-Type"] = "application/json";
      }
      for (const [key, value] of Object.entries(headers)) {
        headers[key] = safeHeader(key, value);
      }
      const init: RequestInit = { method: m, headers, signal: controller.signal };
      if (payload !== undefined) {
        init.body = payload;
      }

      const response = await this.f(url, init);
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
      const status = response.status;
      const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
      if (status === 429 || (status > 501 && status < 505)) {
        backoff = retryAfter > 0 ? Math.min(retryAfter * 1e3, 2e3) : this.delayMs * (attempt + 1);
      }
      if (backoff < 0 || attempt >= this.retries) {
        throw new ApiError(`HTTP ${status} for ${m} ${path}`, status, parsed);
      }
    } catch (error) {
      const message = redactSecrets(error instanceof Error ? error.message : "Unknown error");
      if (error instanceof ApiError || attempt >= this.retries) {
        if (error instanceof ApiError) {
          throw error;
        }
        throw new Error(message);
      }
      backoff = this.delayMs * (attempt + 1);
    } finally {
      clearTimeout(timer);
      options?.signal?.removeEventListener("abort", abort);
    }
    await sleep(backoff);
    return this.r<T>(m, template, params, options, body, attempt + 1);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
