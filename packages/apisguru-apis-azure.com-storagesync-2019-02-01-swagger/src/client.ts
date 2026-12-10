/**
 * Zero-dependency TypeScript SDK for the Microsoft Storage Sync API
 * (`apisguru-apis-azure.com-storagesync-2019-02-01-swagger`, Azure Resource Manager
 * REST surface, api-version 2019-02-01).
 *
 * Only Web Standards are used at runtime: `fetch`, `URL`, `Headers`, `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const OPERATIONS = "/providers/Microsoft.StorageSync/operations";
const CHECK_NAME_AVAILABILITY =
  "/subscriptions/{subscriptionId}/providers/Microsoft.StorageSync/locations/{locationName}/checkNameAvailability";
const SUBSCRIPTION_SERVICES =
  "/subscriptions/{subscriptionId}/providers/Microsoft.StorageSync/storageSyncServices";
const RESOURCE_GROUP_SERVICES =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.StorageSync/storageSyncServices";
const SERVICE = `${RESOURCE_GROUP_SERVICES}/{storageSyncServiceName}`;
const REGISTERED_SERVER = `${SERVICE}/registeredServers/{serverId}`;
const SYNC_GROUP = `${SERVICE}/syncGroups/{syncGroupName}`;
const CLOUD_ENDPOINT = `${SYNC_GROUP}/cloudEndpoints/{cloudEndpointName}`;
const SERVER_ENDPOINT = `${SYNC_GROUP}/serverEndpoints/{serverEndpointName}`;
const WORKFLOW = `${SERVICE}/workflows/{workflowId}`;

/** 100% of the operations defined in the OpenAPI document (35 operations). */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: OPERATIONS, operationId: "Operations_List" },
  {
    method: "POST",
    path: CHECK_NAME_AVAILABILITY,
    operationId: "StorageSyncServices_CheckNameAvailability",
  },
  {
    method: "GET",
    path: SUBSCRIPTION_SERVICES,
    operationId: "StorageSyncServices_ListBySubscription",
  },
  {
    method: "GET",
    path: RESOURCE_GROUP_SERVICES,
    operationId: "StorageSyncServices_ListByResourceGroup",
  },
  { method: "DELETE", path: SERVICE, operationId: "StorageSyncServices_Delete" },
  { method: "GET", path: SERVICE, operationId: "StorageSyncServices_Get" },
  { method: "PATCH", path: SERVICE, operationId: "StorageSyncServices_Update" },
  { method: "PUT", path: SERVICE, operationId: "StorageSyncServices_Create" },
  {
    method: "GET",
    path: `${SERVICE}/registeredServers`,
    operationId: "RegisteredServers_ListByStorageSyncService",
  },
  { method: "DELETE", path: REGISTERED_SERVER, operationId: "RegisteredServers_Delete" },
  { method: "GET", path: REGISTERED_SERVER, operationId: "RegisteredServers_Get" },
  { method: "PUT", path: REGISTERED_SERVER, operationId: "RegisteredServers_Create" },
  {
    method: "POST",
    path: `${REGISTERED_SERVER}/triggerRollover`,
    operationId: "RegisteredServers_triggerRollover",
  },
  { method: "GET", path: `${SERVICE}/syncGroups`, operationId: "SyncGroups_ListByStorageSyncService" },
  { method: "DELETE", path: SYNC_GROUP, operationId: "SyncGroups_Delete" },
  { method: "GET", path: SYNC_GROUP, operationId: "SyncGroups_Get" },
  { method: "PUT", path: SYNC_GROUP, operationId: "SyncGroups_Create" },
  {
    method: "GET",
    path: `${SYNC_GROUP}/cloudEndpoints`,
    operationId: "CloudEndpoints_ListBySyncGroup",
  },
  { method: "DELETE", path: CLOUD_ENDPOINT, operationId: "CloudEndpoints_Delete" },
  { method: "GET", path: CLOUD_ENDPOINT, operationId: "CloudEndpoints_Get" },
  { method: "PUT", path: CLOUD_ENDPOINT, operationId: "CloudEndpoints_Create" },
  { method: "POST", path: `${CLOUD_ENDPOINT}/postbackup`, operationId: "CloudEndpoints_PostBackup" },
  { method: "POST", path: `${CLOUD_ENDPOINT}/postrestore`, operationId: "CloudEndpoints_PostRestore" },
  { method: "POST", path: `${CLOUD_ENDPOINT}/prebackup`, operationId: "CloudEndpoints_PreBackup" },
  { method: "POST", path: `${CLOUD_ENDPOINT}/prerestore`, operationId: "CloudEndpoints_PreRestore" },
  {
    method: "POST",
    path: `${CLOUD_ENDPOINT}/restoreheartbeat`,
    operationId: "CloudEndpoints_restoreheartbeat",
  },
  {
    method: "GET",
    path: `${SYNC_GROUP}/serverEndpoints`,
    operationId: "ServerEndpoints_ListBySyncGroup",
  },
  { method: "DELETE", path: SERVER_ENDPOINT, operationId: "ServerEndpoints_Delete" },
  { method: "GET", path: SERVER_ENDPOINT, operationId: "ServerEndpoints_Get" },
  { method: "PATCH", path: SERVER_ENDPOINT, operationId: "ServerEndpoints_Update" },
  { method: "PUT", path: SERVER_ENDPOINT, operationId: "ServerEndpoints_Create" },
  {
    method: "POST",
    path: `${SERVER_ENDPOINT}/recallAction`,
    operationId: "ServerEndpoints_recallAction",
  },
  { method: "GET", path: `${SERVICE}/workflows`, operationId: "Workflows_ListByStorageSyncService" },
  { method: "GET", path: WORKFLOW, operationId: "Workflows_Get" },
  { method: "POST", path: `${WORKFLOW}/abort`, operationId: "Workflows_Abort" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Any JSON value returned by the service. */
export type Json = null | boolean | number | string | Json[] | { [key: string]: Json };

/** Common ARM resource envelope. */
export interface ArmResource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** ARM collection envelope. */
export interface ListResult<T> {
  readonly value?: readonly T[];
  readonly nextLink?: string;
}

/** Storage Sync Service resource. */
export interface StorageSyncService extends ArmResource {
  readonly location?: string;
  readonly tags?: Record<string, string>;
  readonly properties?: {
    readonly storageSyncServiceStatus?: number;
    readonly storageSyncServiceUid?: string;
  };
}

/** Result of a name-availability probe. */
export interface CheckNameAvailabilityResult {
  readonly nameAvailable?: boolean;
  readonly reason?: string;
  readonly message?: string;
}

/** An operation advertised by the resource provider. */
export interface OperationEntity {
  readonly name?: string;
  readonly origin?: string;
  readonly display?: {
    readonly provider?: string;
    readonly resource?: string;
    readonly operation?: string;
    readonly description?: string;
  };
}

/** Registered server resource. */
export interface RegisteredServer extends ArmResource {
  readonly properties?: {
    readonly serverId?: string;
    readonly serverOSVersion?: string;
    readonly serverRole?: string;
    readonly agentVersion?: string;
    readonly clusterId?: string;
    readonly clusterName?: string;
    readonly friendlyName?: string;
    readonly lastHeartBeat?: string;
    readonly provisioningState?: string;
    readonly resourceLocation?: string;
    readonly serviceLocation?: string;
  };
}

/** Sync group resource. */
export interface SyncGroup extends ArmResource {
  readonly properties?: {
    readonly syncGroupStatus?: string;
    readonly uniqueId?: string;
  };
}

/** Cloud endpoint resource. */
export interface CloudEndpoint extends ArmResource {
  readonly properties?: {
    readonly azureFileShareName?: string;
    readonly backupEnabled?: string;
    readonly friendlyName?: string;
    readonly lastOperationName?: string;
    readonly lastWorkflowId?: string;
    readonly partnershipId?: string;
    readonly provisioningState?: string;
    readonly storageAccountResourceId?: string;
    readonly storageAccountTenantId?: string;
  };
}

/** Server endpoint resource. */
export interface ServerEndpoint extends ArmResource {
  readonly properties?: {
    readonly cloudTiering?: string;
    readonly friendlyName?: string;
    readonly offlineDataTransfer?: string;
    readonly offlineDataTransferShareName?: string;
    readonly provisioningState?: string;
    readonly serverLocalPath?: string;
    readonly serverResourceId?: string;
    readonly tierFilesOlderThanDays?: number;
    readonly volumeFreeSpacePercent?: number;
    readonly syncStatus?: {
      readonly combinedHealth?: string;
      readonly downloadHealth?: string;
      readonly uploadHealth?: string;
      readonly syncActivity?: string;
      readonly offlineDataTransferStatus?: string;
      readonly lastUpdatedTimestamp?: string;
    };
  };
}

/** Workflow (long running operation) resource. */
export interface Workflow extends ArmResource {
  readonly properties?: {
    readonly lastOperationId?: string;
    readonly lastStepName?: string;
    readonly operation?: string;
    readonly status?: string;
    readonly steps?: string;
  };
}

/** Response of `POST .../postbackup`. */
export interface PostBackupResponse {
  readonly backupMetadata?: {
    readonly cloudEndpointName?: string;
  };
}

/** Per-call options shared by every SDK method. */
export interface CallOptions {
  /** Value of the mandatory `api-version` query parameter (default `2019-02-01`). */
  readonly apiVersion?: string;
  /** JSON request body, serialized with `JSON.stringify`. */
  readonly body?: unknown;
  /** Extra query-string parameters. */
  readonly query?: Record<string, QueryValue>;
  /** Caller cancellation signal, forwarded to the request. */
  readonly signal?: AbortSignal;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the ARM endpoint of the OpenAPI document. */
  readonly baseUrl?: string;
  /** OAuth2 bearer token sent in the `Authorization` header. */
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
const DEFAULT_API_VERSION = "2019-02-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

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

function fillPath(template: string, values: readonly string[]): string {
  let index = 0;
  return template.replace(/\{[^}]+\}/g, () => {
    const value = values[index];
    index += 1;
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter #${index} for ${template}`);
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

/**
 * Typed client for the Microsoft Storage Sync ARM API.
 *
 * @example
 * const client = new OrchidClient({ token: process.env.AZURE_TOKEN });
 * const services = await client.storageSyncServicesListBySubscription(subscriptionId);
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.token = options.token;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query: Record<string, QueryValue> = {}): URL {
    const base = this.baseUrl.replace(/\/+$/, "");
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Invoke any endpoint of {@link SDK_ENDPOINTS} by method and path template. */
  async request<T = unknown>(
    method: string,
    pathTemplate: string,
    pathParams: readonly string[] = [],
    options: CallOptions = {}
  ): Promise<T> {
    const path = fillPath(pathTemplate, pathParams);
    const query: Record<string, QueryValue> = {
      ...options.query,
      "api-version": options.apiVersion ?? DEFAULT_API_VERSION,
    };
    const url = this.buildUrl(path, query);
    const bodyText = options.body === undefined ? undefined : JSON.stringify(options.body);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", onAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
        }
        if (bodyText !== undefined) {
          headers.set("Content-Type", "application/json");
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
        options.signal?.removeEventListener("abort", onAbort);
      }
    }

    throw lastError instanceof Error ? lastError : new Error(`Request failed: ${method} ${path}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }

  // ---- Operations -------------------------------------------------------

  /** `GET /providers/Microsoft.StorageSync/operations` */
  operationsList(options: CallOptions = {}): Promise<ListResult<OperationEntity>> {
    return this.request("GET", OPERATIONS, [], options);
  }

  // ---- Storage Sync Services -------------------------------------------

  /** `POST .../locations/{locationName}/checkNameAvailability` */
  storageSyncServicesCheckNameAvailability(
    subscriptionId: string,
    locationName: string,
    options: CallOptions = {}
  ): Promise<CheckNameAvailabilityResult> {
    return this.request("POST", CHECK_NAME_AVAILABILITY, [subscriptionId, locationName], options);
  }

  /** `GET .../storageSyncServices` (by subscription) */
  storageSyncServicesListBySubscription(
    subscriptionId: string,
    options: CallOptions = {}
  ): Promise<ListResult<StorageSyncService>> {
    return this.request("GET", SUBSCRIPTION_SERVICES, [subscriptionId], options);
  }

  /** `GET .../resourceGroups/{resourceGroupName}/.../storageSyncServices` */
  storageSyncServicesListByResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    options: CallOptions = {}
  ): Promise<ListResult<StorageSyncService>> {
    return this.request("GET", RESOURCE_GROUP_SERVICES, [subscriptionId, resourceGroupName], options);
  }

  /** `DELETE .../storageSyncServices/{storageSyncServiceName}` */
  storageSyncServicesDelete(
    subscriptionId: string,
    resourceGroupName: string,
    storageSyncServiceName: string,
    options: CallOptions = {}
  ): Promise<void> {
    return this.request("DELETE", SERVICE, [subscriptionId, resourceGroupName, storageSyncServiceName], options);
  }

  /** `GET .../storageSyncServices/{storageSyncServiceName}` */
  storageSyncServicesGet(
    subscriptionId: string,
    resourceGroupName: string,
    storageSyncServiceName: string,
    options: CallOptions = {}
  ): Promise<StorageSyncService> {
    return this.request("GET", SERVICE, [subscriptionId, resourceGroupName, storageSyncServiceName], options);
  }

  /** `PATCH .../storageSyncServices/{storageSyncServiceName}` */
  storageSyncServicesUpdate(
    subscriptionId: string,
    resourceGroupName: string,
    storageSyncServiceName: string,
    options: CallOptions = {}
  ): Promise<StorageSyncService> {
    return this.request("PATCH", SERVICE, [subscriptionId, resourceGroupName, storageSyncServiceName], options);
  }

  /** `PUT .../storageSyncServices/{storageSyncServiceName}` */
  storageSyncServicesCreate(
    subscriptionId: string,
    resourceGroupName: string,
    storageSyncServiceName: string,
    options: CallOptions = {}
  ): Promise<StorageSyncService> {
    return this.request("PUT", SERVICE, [subscriptionId, resourceGroupName, storageSyncServiceName], options);
  }

  // ---- Registered Servers ----------------------------------------------

  /** `GET .../storageSyncServices/{storageSyncServiceName}/registeredServers` */
  registeredServersListByStorageSyncService(
    subscriptionId: string,
    resourceGroupName: string,
    storageSyncServiceName: string,
    options: CallOptions = {}
  ): Promise<ListResult<RegisteredServer>> {
    return this.request(
      "GET",
      `${SERVICE}/registeredServers`,
      [subscriptionId, resourceGroupName, storageSyncServiceName],
      options
    );
  }

  /** `DELETE .../registeredServers/{serverId}` */
  registeredServersDelete(
    subscriptionId: string,
    resourceGroupName: string,
    storageSyncServiceName: string,
    serverId: string,
    options: CallOptions = {}
  ): Promise<void> {
    return this.request(
      "DELETE",
      REGISTERED_SERVER,
      [subscriptionId, resourceGroupName, storageSyncServiceName, serverId],
      options
    );
  }

  /** `GET .../registeredServers/{serverId}` */
  registeredServersGet(
    subscriptionId: string,
    resourceGroupName: string,
    storageSyncServiceName: string,
    serverId: string,
    options: CallOptions = {}
  ): Promise<RegisteredServer> {
    return this.request(
      "GET",
      REGISTERED_SERVER,
      [subscriptionId, resourceGroupName, storageSyncServiceName, serverId],
      options
    );
  }

  /** `PUT .../registeredServers/{serverId}` */
  registeredServersCreate(
    subscriptionId: string,
    resourceGroupName: string,
    storageSyncServiceName: string,
    serverId: string,
    options: CallOptions = {}
  ): Promise<RegisteredServer> {
    return this.request(
      "PUT",
      REGISTERED_SERVER,
      [subscriptionId, resourceGroupName, storageSyncServiceName, serverId],
      options
    );
  }

  /** `POST .../registeredServers/{serverId}/triggerRollover` */
  registeredServersTriggerRollover(
    subscriptionId: string,
    resourceGroupName: string,
    storageSyncServiceName: string,
    serverId: string,
    options: CallOptions = {}
  ): Promise<void> {
    return this.request(
      "POST",
      `${REGISTERED_SERVER}/triggerRollover`,
      [subscriptionId, resourceGroupName, storageSyncServiceName, serverId],
      options
    );
  }

  // ---- Sync Groups ------------------------------------------------------

  /** `GET .../storageSyncServices/{storageSyncServiceName}/syncGroups` */
  syncGroupsListByStorageSyncService(
    subscriptionId: string,
    resourceGroupName: string,
    storageSyncServiceName: string,
    options: CallOptions = {}
  ): Promise<ListResult<SyncGroup>> {
    return this.request("GET", `${SERVICE}/syncGroups`, [subscriptionId, resourceGroupName, storageSyncServiceName], options);
  }

  /** `DELETE .../syncGroups/{syncGroupName}` */
  syncGroupsDelete(
    subscriptionId: string,
    resourceGroupName: string,
    storageSyncServiceName: string,
    syncGroupName: string,
    options: CallOptions = {}
  ): Promise<void> {
    return this.request(
      "DELETE",
      SYNC_GROUP,
      [subscriptionId, resourceGroupName, storageSyncServiceName, syncGroupName],
      options
    );
  }

  /** `GET .../syncGroups/{syncGroupName}` */
  syncGroupsGet(
    subscriptionId: string,
    resourceGroupName: string,
    storageSyncServiceName: string,
    syncGroupName: string,
    options: CallOptions = {}
  ): Promise<SyncGroup> {
    return this.request(
      "GET",
      SYNC_GROUP,
      [subscriptionId, resourceGroupName, storageSyncServiceName, syncGroupName],
      options
    );
  }

  /** `PUT .../syncGroups/{syncGroupName}` */
  syncGroupsCreate(
    subscriptionId: string,
    resourceGroupName: string,
    storageSyncServiceName: string,
    syncGroupName: string,
    options: CallOptions = {}
  ): Promise<SyncGroup> {
    return this.request(
      "PUT",
      SYNC_GROUP,
      [subscriptionId, resourceGroupName, storageSyncServiceName, syncGroupName],
      options
    );
  }

  // ---- Cloud Endpoints --------------------------------------------------

  /** `GET .../syncGroups/{syncGroupName}/cloudEndpoints` */
  cloudEndpointsListBySyncGroup(
    subscriptionId: string,
    resourceGroupName: string,
    storageSyncServiceName: string,
    syncGroupName: string,
    options: CallOptions = {}
  ): Promise<ListResult<CloudEndpoint>> {
    return this.request(
      "GET",
      `${SYNC_GROUP}/cloudEndpoints`,
      [subscriptionId, resourceGroupName, storageSyncServiceName, syncGroupName],
      options
    );
  }

  /** `DELETE .../cloudEndpoints/{cloudEndpointName}` */
  cloudEndpointsDelete(
    subscriptionId: string,
    resourceGroupName: string,
    storageSyncServiceName: string,
    syncGroupName: string,
    cloudEndpointName: string,
    options: CallOptions = {}
  ): Promise<void> {
    return this.request(
      "DELETE",
      CLOUD_ENDPOINT,
      [subscriptionId, resourceGroupName, storageSyncServiceName, syncGroupName, cloudEndpointName],
      options
    );
  }

  /** `GET .../cloudEndpoints/{cloudEndpointName}` */
  cloudEndpointsGet(
    subscriptionId: string,
    resourceGroupName: string,
    storageSyncServiceName: string,
    syncGroupName: string,
    cloudEndpointName: string,
    options: CallOptions = {}
  ): Promise<CloudEndpoint> {
    return this.request(
      "GET",
      CLOUD_ENDPOINT,
      [subscriptionId, resourceGroupName, storageSyncServiceName, syncGroupName, cloudEndpointName],
      options
    );
  }

  /** `PUT .../cloudEndpoints/{cloudEndpointName}` */
  cloudEndpointsCreate(
    subscriptionId: string,
    resourceGroupName: string,
    storageSyncServiceName: string,
    syncGroupName: string,
    cloudEndpointName: string,
    options: CallOptions = {}
  ): Promise<CloudEndpoint> {
    return this.request(
      "PUT",
      CLOUD_ENDPOINT,
      [subscriptionId, resourceGroupName, storageSyncServiceName, syncGroupName, cloudEndpointName],
      options
    );
  }

  /** `POST .../cloudEndpoints/{cloudEndpointName}/postbackup` */
  cloudEndpointsPostBackup(
    subscriptionId: string,
    resourceGroupName: string,
    storageSyncServiceName: string,
    syncGroupName: string,
    cloudEndpointName: string,
    options: CallOptions = {}
  ): Promise<PostBackupResponse> {
    return this.request(
      "POST",
      `${CLOUD_ENDPOINT}/postbackup`,
      [subscriptionId, resourceGroupName, storageSyncServiceName, syncGroupName, cloudEndpointName],
      options
    );
  }

  /** `POST .../cloudEndpoints/{cloudEndpointName}/postrestore` */
  cloudEndpointsPostRestore(
    subscriptionId: string,
    resourceGroupName: string,
    storageSyncServiceName: string,
    syncGroupName: string,
    cloudEndpointName: string,
    options: CallOptions = {}
  ): Promise<void> {
    return this.request(
      "POST",
      `${CLOUD_ENDPOINT}/postrestore`,
      [subscriptionId, resourceGroupName, storageSyncServiceName, syncGroupName, cloudEndpointName],
      options
    );
  }

  /** `POST .../cloudEndpoints/{cloudEndpointName}/prebackup` */
  cloudEndpointsPreBackup(
    subscriptionId: string,
    resourceGroupName: string,
    storageSyncServiceName: string,
    syncGroupName: string,
    cloudEndpointName: string,
    options: CallOptions = {}
  ): Promise<void> {
    return this.request(
      "POST",
      `${CLOUD_ENDPOINT}/prebackup`,
      [subscriptionId, resourceGroupName, storageSyncServiceName, syncGroupName, cloudEndpointName],
      options
    );
  }

  /** `POST .../cloudEndpoints/{cloudEndpointName}/prerestore` */
  cloudEndpointsPreRestore(
    subscriptionId: string,
    resourceGroupName: string,
    storageSyncServiceName: string,
    syncGroupName: string,
    cloudEndpointName: string,
    options: CallOptions = {}
  ): Promise<void> {
    return this.request(
      "POST",
      `${CLOUD_ENDPOINT}/prerestore`,
      [subscriptionId, resourceGroupName, storageSyncServiceName, syncGroupName, cloudEndpointName],
      options
    );
  }

  /** `POST .../cloudEndpoints/{cloudEndpointName}/restoreheartbeat` */
  cloudEndpointsRestoreHeartbeat(
    subscriptionId: string,
    resourceGroupName: string,
    storageSyncServiceName: string,
    syncGroupName: string,
    cloudEndpointName: string,
    options: CallOptions = {}
  ): Promise<void> {
    return this.request(
      "POST",
      `${CLOUD_ENDPOINT}/restoreheartbeat`,
      [subscriptionId, resourceGroupName, storageSyncServiceName, syncGroupName, cloudEndpointName],
      options
    );
  }

  // ---- Server Endpoints -------------------------------------------------

  /** `GET .../syncGroups/{syncGroupName}/serverEndpoints` */
  serverEndpointsListBySyncGroup(
    subscriptionId: string,
    resourceGroupName: string,
    storageSyncServiceName: string,
    syncGroupName: string,
    options: CallOptions = {}
  ): Promise<ListResult<ServerEndpoint>> {
    return this.request(
      "GET",
      `${SYNC_GROUP}/serverEndpoints`,
      [subscriptionId, resourceGroupName, storageSyncServiceName, syncGroupName],
      options
    );
  }

  /** `DELETE .../serverEndpoints/{serverEndpointName}` */
  serverEndpointsDelete(
    subscriptionId: string,
    resourceGroupName: string,
    storageSyncServiceName: string,
    syncGroupName: string,
    serverEndpointName: string,
    options: CallOptions = {}
  ): Promise<void> {
    return this.request(
      "DELETE",
      SERVER_ENDPOINT,
      [subscriptionId, resourceGroupName, storageSyncServiceName, syncGroupName, serverEndpointName],
      options
    );
  }

  /** `GET .../serverEndpoints/{serverEndpointName}` */
  serverEndpointsGet(
    subscriptionId: string,
    resourceGroupName: string,
    storageSyncServiceName: string,
    syncGroupName: string,
    serverEndpointName: string,
    options: CallOptions = {}
  ): Promise<ServerEndpoint> {
    return this.request(
      "GET",
      SERVER_ENDPOINT,
      [subscriptionId, resourceGroupName, storageSyncServiceName, syncGroupName, serverEndpointName],
      options
    );
  }

  /** `PATCH .../serverEndpoints/{serverEndpointName}` */
  serverEndpointsUpdate(
    subscriptionId: string,
    resourceGroupName: string,
    storageSyncServiceName: string,
    syncGroupName: string,
    serverEndpointName: string,
    options: CallOptions = {}
  ): Promise<ServerEndpoint> {
    return this.request(
      "PATCH",
      SERVER_ENDPOINT,
      [subscriptionId, resourceGroupName, storageSyncServiceName, syncGroupName, serverEndpointName],
      options
    );
  }

  /** `PUT .../serverEndpoints/{serverEndpointName}` */
  serverEndpointsCreate(
    subscriptionId: string,
    resourceGroupName: string,
    storageSyncServiceName: string,
    syncGroupName: string,
    serverEndpointName: string,
    options: CallOptions = {}
  ): Promise<ServerEndpoint> {
    return this.request(
      "PUT",
      SERVER_ENDPOINT,
      [subscriptionId, resourceGroupName, storageSyncServiceName, syncGroupName, serverEndpointName],
      options
    );
  }

  /** `POST .../serverEndpoints/{serverEndpointName}/recallAction` */
  serverEndpointsRecallAction(
    subscriptionId: string,
    resourceGroupName: string,
    storageSyncServiceName: string,
    syncGroupName: string,
    serverEndpointName: string,
    options: CallOptions = {}
  ): Promise<void> {
    return this.request(
      "POST",
      `${SERVER_ENDPOINT}/recallAction`,
      [subscriptionId, resourceGroupName, storageSyncServiceName, syncGroupName, serverEndpointName],
      options
    );
  }

  // ---- Workflows --------------------------------------------------------

  /** `GET .../storageSyncServices/{storageSyncServiceName}/workflows` */
  workflowsListByStorageSyncService(
    subscriptionId: string,
    resourceGroupName: string,
    storageSyncServiceName: string,
    options: CallOptions = {}
  ): Promise<ListResult<Workflow>> {
    return this.request("GET", `${SERVICE}/workflows`, [subscriptionId, resourceGroupName, storageSyncServiceName], options);
  }

  /** `GET .../workflows/{workflowId}` */
  workflowsGet(
    subscriptionId: string,
    resourceGroupName: string,
    storageSyncServiceName: string,
    workflowId: string,
    options: CallOptions = {}
  ): Promise<Workflow> {
    return this.request(
      "GET",
      WORKFLOW,
      [subscriptionId, resourceGroupName, storageSyncServiceName, workflowId],
      options
    );
  }

  /** `POST .../workflows/{workflowId}/abort` */
  workflowsAbort(
    subscriptionId: string,
    resourceGroupName: string,
    storageSyncServiceName: string,
    workflowId: string,
    options: CallOptions = {}
  ): Promise<void> {
    return this.request(
      "POST",
      `${WORKFLOW}/abort`,
      [subscriptionId, resourceGroupName, storageSyncServiceName, workflowId],
      options
    );
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
