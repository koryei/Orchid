/**
 * Zero-dependency TypeScript SDK for the Microsoft Storage Sync Service API
 * (`apisguru-apis-azure.com-storagesync-2019-06-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * All hostile-input defenses (SSRF, traversal, prototype pollution, CRLF,
 * token leakage, refresh races) live in `./security`.
 */

import {
  assertSafeJson,
  assertSafePath,
  assertSafePathParameter,
  redactSecret,
  sanitizeHeader,
  sanitizeQuery,
  type QueryPrimitive,
} from "./security";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Any JSON value returned by the service. */
export type Json = unknown;

/** Value accepted as a query-string parameter. */
export type QueryValue = QueryPrimitive;

/** Path parameters substituted into an operation path template. */
export type PathParams = { readonly [key: string]: string | undefined };

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Identity fields shared by every ARM resource. */
export interface ResourceIdentity {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/* ------------------------------------------------------------------ *
 * Scope types (path parameters)
 * ------------------------------------------------------------------ */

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

/* ------------------------------------------------------------------ *
 * Model types
 * ------------------------------------------------------------------ */

export interface StorageSyncServiceProperties {
  readonly storageSyncServiceStatus?: number;
  readonly storageSyncServiceUid?: string;
}

export interface StorageSyncService extends ResourceIdentity {
  readonly location: string;
  readonly tags?: Record<string, string>;
  readonly properties?: StorageSyncServiceProperties;
}

export interface StorageSyncServiceArray {
  readonly value?: StorageSyncService[];
}

export interface StorageSyncServiceCreateParameters {
  readonly location: string;
  readonly tags?: Record<string, string>;
  readonly properties?: Record<string, Json>;
}

export interface StorageSyncServiceUpdateParameters {
  readonly tags?: Record<string, string>;
  readonly properties?: Record<string, Json>;
}

export interface SyncGroupProperties {
  readonly syncGroupStatus?: string;
  readonly uniqueId?: string;
}

export interface SyncGroup extends ResourceIdentity {
  readonly properties?: SyncGroupProperties;
}

export interface SyncGroupArray {
  readonly value?: SyncGroup[];
}

export interface SyncGroupCreateParameters {
  readonly properties?: Record<string, Json>;
}

export interface CloudEndpointProperties {
  readonly azureFileShareName?: string;
  readonly backupEnabled?: string;
  readonly friendlyName?: string;
  readonly lastOperationName?: string;
  readonly lastWorkflowId?: string;
  readonly partnershipId?: string;
  readonly provisioningState?: string;
  readonly storageAccountResourceId?: string;
  readonly storageAccountTenantId?: string;
}

export interface CloudEndpoint extends ResourceIdentity {
  readonly properties?: CloudEndpointProperties;
}

export interface CloudEndpointArray {
  readonly value?: CloudEndpoint[];
}

export interface CloudEndpointCreateParameters {
  readonly properties?: CloudEndpointProperties;
}

export interface BackupRequest {
  readonly azureFileShare?: string;
}

export interface PostBackupResponseProperties {
  readonly cloudEndpointName?: string;
}

export interface PostBackupResponse {
  readonly backupMetadata?: PostBackupResponseProperties;
}

export interface RestoreFileSpec {
  readonly isdir?: boolean;
  readonly path?: string;
}

export interface PreRestoreRequest {
  readonly azureFileShareUri?: string;
  readonly backupMetadataPropertyBag?: string;
  readonly partition?: string;
  readonly pauseWaitForSyncDrainTimePeriodInSeconds?: number;
  readonly replicaGroup?: string;
  readonly requestId?: string;
  readonly restoreFileSpec?: RestoreFileSpec[];
  readonly sourceAzureFileShareUri?: string;
  readonly status?: string;
}

export interface PostRestoreRequest {
  readonly azureFileShareUri?: string;
  readonly failedFileList?: string;
  readonly partition?: string;
  readonly replicaGroup?: string;
  readonly requestId?: string;
  readonly restoreFileSpec?: RestoreFileSpec[];
  readonly sourceAzureFileShareUri?: string;
  readonly status?: string;
}

export interface TriggerChangeDetectionParameters {
  readonly changeDetectionMode?: "Default" | "Recursive";
  readonly directoryPath?: string;
  readonly paths?: string[];
}

export interface RecallActionParameters {
  readonly pattern?: string;
  readonly recallPath?: string;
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

export interface RegisteredServer extends ResourceIdentity {
  readonly properties?: RegisteredServerProperties;
}

export interface RegisteredServerArray {
  readonly value?: RegisteredServer[];
}

export interface RegisteredServerCreateParameters {
  readonly properties?: RegisteredServerProperties;
}

export interface TriggerRolloverRequest {
  readonly serverCertificate?: string;
}

export interface ServerEndpointProperties {
  readonly cloudTiering?: "on" | "off";
  readonly friendlyName?: string;
  readonly lastOperationName?: string;
  readonly lastWorkflowId?: string;
  readonly offlineDataTransfer?: "on" | "off";
  readonly offlineDataTransferShareName?: string;
  readonly offlineDataTransferStorageAccountResourceId?: string;
  readonly offlineDataTransferStorageAccountTenantId?: string;
  readonly provisioningState?: string;
  readonly serverLocalPath?: string;
  readonly serverResourceId?: string;
  readonly tierFilesOlderThanDays?: number;
  readonly volumeFreeSpacePercent?: number;
}

export interface ServerEndpoint extends ResourceIdentity {
  readonly properties?: ServerEndpointProperties;
}

export interface ServerEndpointArray {
  readonly value?: ServerEndpoint[];
}

export interface ServerEndpointCreateParameters {
  readonly properties?: ServerEndpointProperties;
}

export interface ServerEndpointUpdateParameters {
  readonly properties?: ServerEndpointProperties;
}

export interface WorkflowProperties {
  readonly lastOperationId?: string;
  readonly lastStepName?: string;
  readonly operation?: "do" | "undo" | "cancel";
  readonly status?: "active" | "expired" | "succeeded" | "aborted" | "failed";
  readonly steps?: string;
}

export interface Workflow extends ResourceIdentity {
  readonly properties?: WorkflowProperties;
}

export interface WorkflowArray {
  readonly value?: Workflow[];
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
  readonly value?: OperationEntity[];
}

export interface StorageSyncApiError {
  readonly code?: string;
  readonly message?: string;
  readonly target?: string;
  readonly details?: { code?: string; message?: string; target?: string };
}

export interface StorageSyncError {
  readonly error?: StorageSyncApiError;
  readonly innererror?: StorageSyncApiError;
}

export interface OperationStatus {
  readonly endTime?: string;
  readonly error?: StorageSyncApiError;
  readonly name?: string;
  readonly startTime?: string;
  readonly status?: string;
}

export interface CheckNameAvailabilityParameters {
  readonly name: string;
  readonly type: "Microsoft.StorageSync/storageSyncServices";
}

export interface CheckNameAvailabilityResult {
  readonly message?: string;
  readonly nameAvailable?: boolean;
  readonly reason?: "Invalid" | "AlreadyExists";
}

/* ------------------------------------------------------------------ *
 * Operation catalogue
 * ------------------------------------------------------------------ */

const SUB = "/subscriptions/{subscriptionId}";
const RG = `${SUB}/resourceGroups/{resourceGroupName}`;
const RP = `${RG}/providers/Microsoft.StorageSync`;
const SVC = `${RP}/storageSyncServices/{storageSyncServiceName}`;
const SYNC = `${SVC}/syncGroups/{syncGroupName}`;
const CLOUD = `${SYNC}/cloudEndpoints/{cloudEndpointName}`;
const SERVER = `${SYNC}/serverEndpoints/{serverEndpointName}`;
const REG = `${SVC}/registeredServers/{serverId}`;
const WF = `${SVC}/workflows/{workflowId}`;

/**
 * Every `(operationId, method, path)` triple of the OpenAPI document.
 * The order mirrors the document and covers 100% of its operations.
 */
export const OPERATIONS = [
  ["Operations_List", "GET", "/providers/Microsoft.StorageSync/operations"],
  ["StorageSyncServices_CheckNameAvailability", "POST", `${SUB}/providers/Microsoft.StorageSync/locations/{locationName}/checkNameAvailability`],
  ["StorageSyncServices_ListBySubscription", "GET", `${SUB}/providers/Microsoft.StorageSync/storageSyncServices`],
  ["OperationStatus_Get", "GET", `${RP}/locations/{locationName}/workflows/{workflowId}/operations/{operationId}`],
  ["StorageSyncServices_ListByResourceGroup", "GET", `${RP}/storageSyncServices`],
  ["StorageSyncServices_Delete", "DELETE", SVC],
  ["StorageSyncServices_Get", "GET", SVC],
  ["StorageSyncServices_Update", "PATCH", SVC],
  ["StorageSyncServices_Create", "PUT", SVC],
  ["RegisteredServers_ListByStorageSyncService", "GET", `${SVC}/registeredServers`],
  ["RegisteredServers_Delete", "DELETE", REG],
  ["RegisteredServers_Get", "GET", REG],
  ["RegisteredServers_Create", "PUT", REG],
  ["RegisteredServers_triggerRollover", "POST", `${REG}/triggerRollover`],
  ["SyncGroups_ListByStorageSyncService", "GET", `${SVC}/syncGroups`],
  ["SyncGroups_Delete", "DELETE", SYNC],
  ["SyncGroups_Get", "GET", SYNC],
  ["SyncGroups_Create", "PUT", SYNC],
  ["CloudEndpoints_ListBySyncGroup", "GET", `${SYNC}/cloudEndpoints`],
  ["CloudEndpoints_Delete", "DELETE", CLOUD],
  ["CloudEndpoints_Get", "GET", CLOUD],
  ["CloudEndpoints_Create", "PUT", CLOUD],
  ["CloudEndpoints_PostBackup", "POST", `${CLOUD}/postbackup`],
  ["CloudEndpoints_PostRestore", "POST", `${CLOUD}/postrestore`],
  ["CloudEndpoints_PreBackup", "POST", `${CLOUD}/prebackup`],
  ["CloudEndpoints_PreRestore", "POST", `${CLOUD}/prerestore`],
  ["CloudEndpoints_restoreheartbeat", "POST", `${CLOUD}/restoreheartbeat`],
  ["CloudEndpoints_TriggerChangeDetection", "POST", `${CLOUD}/triggerChangeDetection`],
  ["ServerEndpoints_ListBySyncGroup", "GET", `${SYNC}/serverEndpoints`],
  ["ServerEndpoints_Delete", "DELETE", SERVER],
  ["ServerEndpoints_Get", "GET", SERVER],
  ["ServerEndpoints_Update", "PATCH", SERVER],
  ["ServerEndpoints_Create", "PUT", SERVER],
  ["ServerEndpoints_recallAction", "POST", `${SERVER}/recallAction`],
  ["Workflows_ListByStorageSyncService", "GET", `${SVC}/workflows`],
  ["Workflows_Get", "GET", WF],
  ["Workflows_Abort", "POST", `${WF}/abort`],
] as const;

/** Identifier of a known operation. */
export type OperationId = (typeof OPERATIONS)[number][0];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = OPERATIONS.map(([operationId, method, path]) => ({
  method,
  path,
  operationId,
}));

const OPERATION_INDEX: ReadonlyMap<string, { method: string; path: string }> = new Map(
  OPERATIONS.map(([operationId, method, path]) => [operationId, { method, path }])
);

/* ------------------------------------------------------------------ *
 * Client
 * ------------------------------------------------------------------ */

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter (defaults to the spec version). */
  apiVersion?: string;
  /** Bearer token sent as an `Authorization` header. */
  accessToken?: string;
  /** Async token source; concurrent callers share a single in-flight refresh. */
  tokenProvider?: () => Promise<string | undefined>;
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
  readonly query?: Record<string, QueryValue>;
  readonly headers?: Record<string, string>;
}

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2019-06-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

/** Error thrown for non-2xx responses or malformed payloads. */
export class ApiError extends Error {
  readonly status: number;
  readonly body: Json;

  constructor(message: string, status: number, body: Json) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, ok: boolean): Json {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text) as Json;
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

/**
 * Typed client for the Microsoft Storage Sync Service API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const services = await client.storageSyncServicesListByResourceGroup({
 *   subscriptionId: "sub",
 *   resourceGroupName: "rg",
 * });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly accessToken: string | undefined;
  private readonly tokenProvider: (() => Promise<string | undefined>) | undefined;
  private tokenPromise: Promise<string | undefined> | null = null;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
    this.tokenProvider = options.tokenProvider;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /**
   * Build a same-origin URL for a known endpoint path.
   * Rejects non-HTTP protocols, origin overrides and traversal segments.
   */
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
    if (url.username.length > 0 || url.password.length > 0) {
      throw new Error("URL credentials blocked");
    }
    assertSafePath(url.pathname);
    for (const [key, value] of Object.entries(sanitizeQuery(query ?? {}))) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /**
   * Invoke any operation of the catalogue by its `operationId`.
   * Path parameters are validated and percent-encoded from `params`.
   */
  async call<T = Json>(
    operationId: OperationId | string,
    params: PathParams = {},
    options: RequestOptions & { body?: Json } = {}
  ): Promise<T> {
    const operation = OPERATION_INDEX.get(operationId);
    if (!operation) {
      throw new Error(`Unknown operation: ${operationId}`);
    }
    return this.request<T>(
      operation.method,
      this.expand(operation.path, params),
      { "api-version": this.apiVersion, ...options.query },
      options.body,
      options
    );
  }

  private expand(template: string, params: PathParams): string {
    return template.replace(/\{(\w+)\}/g, (_match, name: string) => {
      const value = params[name];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${name}`);
      }
      assertSafePathParameter(name, value);
      return encodeURIComponent(value);
    });
  }

  /** Single-flight token resolution so concurrent callers never race a refresh. */
  private async resolveToken(forceRefresh = false): Promise<string | undefined> {
    if (this.accessToken !== undefined) {
      return this.accessToken;
    }
    const provider = this.tokenProvider;
    if (provider === undefined) {
      return undefined;
    }
    if (forceRefresh) {
      this.tokenPromise = null;
    }
    if (this.tokenPromise === null) {
      this.tokenPromise = Promise.resolve()
        .then(() => provider())
        .catch((error: unknown) => {
          this.tokenPromise = null;
          throw error;
        });
    }
    return this.tokenPromise;
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: Json,
    options: RequestOptions
  ): Promise<T> {
    if (body !== undefined) {
      assertSafeJson(body);
    }
    const url = this.buildUrl(path, query);
    let lastError: unknown = null;
    let refreshed = false;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      const token = await this.resolveToken(refreshed);
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeader(key, value));
        }
        for (const [key, value] of Object.entries(options.headers ?? {})) {
          headers.set(key, sanitizeHeader(key, value));
        }
        headers.set("Accept", "application/json");
        if (token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeader("Authorization", token)}`);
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
        if (response.status === 401 && !refreshed && this.accessToken === undefined && this.tokenProvider) {
          refreshed = true;
          attempt -= 1;
          continue;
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
        throw this.scrub(error, token);
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw this.scrub(lastError, undefined);
    }
    throw new Error(`Request failed: ${method} ${path}`);
  }

  /** Strip bearer credentials from anything that may reach a log or error surface. */
  private scrub(error: unknown, token: string | undefined): unknown {
    if (!(error instanceof Error)) {
      return error;
    }
    let message = redactSecret(error.message, token);
    message = message.replace(/Bearer\s+[A-Za-z0-9._~+/-]+=*/gi, "Bearer [REDACTED]");
    if (message === error.message) {
      return error;
    }
    return new Error(message);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }

  /* ---------------------------------------------------------------- *
   * Resource provider
   * ---------------------------------------------------------------- */

  /** `GET /providers/Microsoft.StorageSync/operations` */
  operationsList(options: RequestOptions = {}): Promise<OperationEntityListResult> {
    return this.call("Operations_List", {}, options);
  }

  /* ---------------------------------------------------------------- *
   * StorageSyncServices
   * ---------------------------------------------------------------- */

  /** `POST .../locations/{locationName}/checkNameAvailability` */
  storageSyncServicesCheckNameAvailability(
    params: LocationScope,
    body: CheckNameAvailabilityParameters,
    options: RequestOptions = {}
  ): Promise<CheckNameAvailabilityResult> {
    return this.call("StorageSyncServices_CheckNameAvailability", params, { ...options, body });
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.StorageSync/storageSyncServices` */
  storageSyncServicesListBySubscription(
    params: SubscriptionScope,
    options: RequestOptions = {}
  ): Promise<StorageSyncServiceArray> {
    return this.call("StorageSyncServices_ListBySubscription", params, options);
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.StorageSync/storageSyncServices` */
  storageSyncServicesListByResourceGroup(
    params: ResourceGroupScope,
    options: RequestOptions = {}
  ): Promise<StorageSyncServiceArray> {
    return this.call("StorageSyncServices_ListByResourceGroup", params, options);
  }

  /** `GET .../storageSyncServices/{storageSyncServiceName}` */
  storageSyncServicesGet(params: ServiceScope, options: RequestOptions = {}): Promise<StorageSyncService> {
    return this.call("StorageSyncServices_Get", params, options);
  }

  /** `PUT .../storageSyncServices/{storageSyncServiceName}` */
  storageSyncServicesCreate(
    params: ServiceScope,
    body: StorageSyncServiceCreateParameters,
    options: RequestOptions = {}
  ): Promise<StorageSyncService> {
    return this.call("StorageSyncServices_Create", params, { ...options, body });
  }

  /** `PATCH .../storageSyncServices/{storageSyncServiceName}` */
  storageSyncServicesUpdate(
    params: ServiceScope,
    body: StorageSyncServiceUpdateParameters,
    options: RequestOptions = {}
  ): Promise<StorageSyncService> {
    return this.call("StorageSyncServices_Update", params, { ...options, body });
  }

  /** `DELETE .../storageSyncServices/{storageSyncServiceName}` */
  storageSyncServicesDelete(params: ServiceScope, options: RequestOptions = {}): Promise<void> {
    return this.call("StorageSyncServices_Delete", params, options);
  }

  /* ---------------------------------------------------------------- *
   * RegisteredServers
   * ---------------------------------------------------------------- */

  /** `GET .../storageSyncServices/{storageSyncServiceName}/registeredServers` */
  registeredServersList(
    params: ServiceScope,
    options: RequestOptions = {}
  ): Promise<RegisteredServerArray> {
    return this.call("RegisteredServers_ListByStorageSyncService", params, options);
  }

  /** `GET .../registeredServers/{serverId}` */
  registeredServersGet(params: RegisteredServerScope, options: RequestOptions = {}): Promise<RegisteredServer> {
    return this.call("RegisteredServers_Get", params, options);
  }

  /** `PUT .../registeredServers/{serverId}` */
  registeredServersCreate(
    params: RegisteredServerScope,
    body: RegisteredServerCreateParameters,
    options: RequestOptions = {}
  ): Promise<RegisteredServer> {
    return this.call("RegisteredServers_Create", params, { ...options, body });
  }

  /** `DELETE .../registeredServers/{serverId}` */
  registeredServersDelete(params: RegisteredServerScope, options: RequestOptions = {}): Promise<void> {
    return this.call("RegisteredServers_Delete", params, options);
  }

  /** `POST .../registeredServers/{serverId}/triggerRollover` */
  registeredServersTriggerRollover(
    params: RegisteredServerScope,
    body: TriggerRolloverRequest,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.call("RegisteredServers_triggerRollover", params, { ...options, body });
  }

  /* ---------------------------------------------------------------- *
   * SyncGroups
   * ---------------------------------------------------------------- */

  /** `GET .../storageSyncServices/{storageSyncServiceName}/syncGroups` */
  syncGroupsList(params: ServiceScope, options: RequestOptions = {}): Promise<SyncGroupArray> {
    return this.call("SyncGroups_ListByStorageSyncService", params, options);
  }

  /** `GET .../syncGroups/{syncGroupName}` */
  syncGroupsGet(params: SyncGroupScope, options: RequestOptions = {}): Promise<SyncGroup> {
    return this.call("SyncGroups_Get", params, options);
  }

  /** `PUT .../syncGroups/{syncGroupName}` */
  syncGroupsCreate(
    params: SyncGroupScope,
    body: SyncGroupCreateParameters,
    options: RequestOptions = {}
  ): Promise<SyncGroup> {
    return this.call("SyncGroups_Create", params, { ...options, body });
  }

  /** `DELETE .../syncGroups/{syncGroupName}` */
  syncGroupsDelete(params: SyncGroupScope, options: RequestOptions = {}): Promise<void> {
    return this.call("SyncGroups_Delete", params, options);
  }

  /* ---------------------------------------------------------------- *
   * CloudEndpoints
   * ---------------------------------------------------------------- */

  /** `GET .../syncGroups/{syncGroupName}/cloudEndpoints` */
  cloudEndpointsList(params: SyncGroupScope, options: RequestOptions = {}): Promise<CloudEndpointArray> {
    return this.call("CloudEndpoints_ListBySyncGroup", params, options);
  }

  /** `GET .../cloudEndpoints/{cloudEndpointName}` */
  cloudEndpointsGet(params: CloudEndpointScope, options: RequestOptions = {}): Promise<CloudEndpoint> {
    return this.call("CloudEndpoints_Get", params, options);
  }

  /** `PUT .../cloudEndpoints/{cloudEndpointName}` */
  cloudEndpointsCreate(
    params: CloudEndpointScope,
    body: CloudEndpointCreateParameters,
    options: RequestOptions = {}
  ): Promise<CloudEndpoint> {
    return this.call("CloudEndpoints_Create", params, { ...options, body });
  }

  /** `DELETE .../cloudEndpoints/{cloudEndpointName}` */
  cloudEndpointsDelete(params: CloudEndpointScope, options: RequestOptions = {}): Promise<void> {
    return this.call("CloudEndpoints_Delete", params, options);
  }

  /** `POST .../cloudEndpoints/{cloudEndpointName}/prebackup` */
  cloudEndpointsPreBackup(
    params: CloudEndpointScope,
    body: BackupRequest,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.call("CloudEndpoints_PreBackup", params, { ...options, body });
  }

  /** `POST .../cloudEndpoints/{cloudEndpointName}/postbackup` */
  cloudEndpointsPostBackup(
    params: CloudEndpointScope,
    body: BackupRequest,
    options: RequestOptions = {}
  ): Promise<PostBackupResponse> {
    return this.call("CloudEndpoints_PostBackup", params, { ...options, body });
  }

  /** `POST .../cloudEndpoints/{cloudEndpointName}/prerestore` */
  cloudEndpointsPreRestore(
    params: CloudEndpointScope,
    body: PreRestoreRequest,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.call("CloudEndpoints_PreRestore", params, { ...options, body });
  }

  /** `POST .../cloudEndpoints/{cloudEndpointName}/postrestore` */
  cloudEndpointsPostRestore(
    params: CloudEndpointScope,
    body: PostRestoreRequest,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.call("CloudEndpoints_PostRestore", params, { ...options, body });
  }

  /** `POST .../cloudEndpoints/{cloudEndpointName}/restoreheartbeat` */
  cloudEndpointsRestoreHeartbeat(params: CloudEndpointScope, options: RequestOptions = {}): Promise<void> {
    return this.call("CloudEndpoints_restoreheartbeat", params, options);
  }

  /** `POST .../cloudEndpoints/{cloudEndpointName}/triggerChangeDetection` */
  cloudEndpointsTriggerChangeDetection(
    params: CloudEndpointScope,
    body: TriggerChangeDetectionParameters,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.call("CloudEndpoints_TriggerChangeDetection", params, { ...options, body });
  }

  /* ---------------------------------------------------------------- *
   * ServerEndpoints
   * ---------------------------------------------------------------- */

  /** `GET .../syncGroups/{syncGroupName}/serverEndpoints` */
  serverEndpointsList(params: SyncGroupScope, options: RequestOptions = {}): Promise<ServerEndpointArray> {
    return this.call("ServerEndpoints_ListBySyncGroup", params, options);
  }

  /** `GET .../serverEndpoints/{serverEndpointName}` */
  serverEndpointsGet(params: ServerEndpointScope, options: RequestOptions = {}): Promise<ServerEndpoint> {
    return this.call("ServerEndpoints_Get", params, options);
  }

  /** `PUT .../serverEndpoints/{serverEndpointName}` */
  serverEndpointsCreate(
    params: ServerEndpointScope,
    body: ServerEndpointCreateParameters,
    options: RequestOptions = {}
  ): Promise<ServerEndpoint> {
    return this.call("ServerEndpoints_Create", params, { ...options, body });
  }

  /** `PATCH .../serverEndpoints/{serverEndpointName}` */
  serverEndpointsUpdate(
    params: ServerEndpointScope,
    body: ServerEndpointUpdateParameters,
    options: RequestOptions = {}
  ): Promise<ServerEndpoint> {
    return this.call("ServerEndpoints_Update", params, { ...options, body });
  }

  /** `DELETE .../serverEndpoints/{serverEndpointName}` */
  serverEndpointsDelete(params: ServerEndpointScope, options: RequestOptions = {}): Promise<void> {
    return this.call("ServerEndpoints_Delete", params, options);
  }

  /** `POST .../serverEndpoints/{serverEndpointName}/recallAction` */
  serverEndpointsRecallAction(
    params: ServerEndpointScope,
    body: RecallActionParameters,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.call("ServerEndpoints_recallAction", params, { ...options, body });
  }

  /* ---------------------------------------------------------------- *
   * Workflows & operation status
   * ---------------------------------------------------------------- */

  /** `GET .../storageSyncServices/{storageSyncServiceName}/workflows` */
  workflowsList(params: ServiceScope, options: RequestOptions = {}): Promise<WorkflowArray> {
    return this.call("Workflows_ListByStorageSyncService", params, options);
  }

  /** `GET .../workflows/{workflowId}` */
  workflowsGet(params: WorkflowScope, options: RequestOptions = {}): Promise<Workflow> {
    return this.call("Workflows_Get", params, options);
  }

  /** `POST .../workflows/{workflowId}/abort` */
  workflowsAbort(params: WorkflowScope, options: RequestOptions = {}): Promise<void> {
    return this.call("Workflows_Abort", params, options);
  }

  /** `GET .../workflows/{workflowId}/operations/{operationId}` */
  operationStatusGet(params: OperationScope, options: RequestOptions = {}): Promise<OperationStatus> {
    return this.call("OperationStatus_Get", params, options);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
