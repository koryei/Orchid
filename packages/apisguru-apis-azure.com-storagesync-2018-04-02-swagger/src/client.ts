/**
 * Zero-dependency TypeScript SDK for the Microsoft Storage Sync API
 * (`apisguru-apis-azure.com-storagesync-2018-04-02-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/providers/Microsoft.StorageSync/operations", operationId: "Operations_List" },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.StorageSync/locations/{locationName}/checkNameAvailability",
    operationId: "StorageSyncServices_CheckNameAvailability",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.StorageSync/storageSyncServices",
    operationId: "StorageSyncServices_ListBySubscription",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.StorageSync/storageSyncServices",
    operationId: "StorageSyncServices_ListByResourceGroup",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.StorageSync/storageSyncServices/{storageSyncServiceName}",
    operationId: "StorageSyncServices_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.StorageSync/storageSyncServices/{storageSyncServiceName}",
    operationId: "StorageSyncServices_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.StorageSync/storageSyncServices/{storageSyncServiceName}",
    operationId: "StorageSyncServices_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.StorageSync/storageSyncServices/{storageSyncServiceName}",
    operationId: "StorageSyncServices_Create",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.StorageSync/storageSyncServices/{storageSyncServiceName}/registeredServers",
    operationId: "RegisteredServers_ListByStorageSyncService",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.StorageSync/storageSyncServices/{storageSyncServiceName}/registeredServers/{serverId}",
    operationId: "RegisteredServers_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.StorageSync/storageSyncServices/{storageSyncServiceName}/registeredServers/{serverId}",
    operationId: "RegisteredServers_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.StorageSync/storageSyncServices/{storageSyncServiceName}/registeredServers/{serverId}",
    operationId: "RegisteredServers_Create",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.StorageSync/storageSyncServices/{storageSyncServiceName}/syncGroups",
    operationId: "SyncGroups_ListByStorageSyncService",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.StorageSync/storageSyncServices/{storageSyncServiceName}/syncGroups/{syncGroupName}",
    operationId: "SyncGroups_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.StorageSync/storageSyncServices/{storageSyncServiceName}/syncGroups/{syncGroupName}",
    operationId: "SyncGroups_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.StorageSync/storageSyncServices/{storageSyncServiceName}/syncGroups/{syncGroupName}",
    operationId: "SyncGroups_Create",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.StorageSync/storageSyncServices/{storageSyncServiceName}/syncGroups/{syncGroupName}/cloudEndpoints",
    operationId: "CloudEndpoints_ListBySyncGroup",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.StorageSync/storageSyncServices/{storageSyncServiceName}/syncGroups/{syncGroupName}/cloudEndpoints/{cloudEndpointName}",
    operationId: "CloudEndpoints_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.StorageSync/storageSyncServices/{storageSyncServiceName}/syncGroups/{syncGroupName}/cloudEndpoints/{cloudEndpointName}",
    operationId: "CloudEndpoints_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.StorageSync/storageSyncServices/{storageSyncServiceName}/syncGroups/{syncGroupName}/cloudEndpoints/{cloudEndpointName}",
    operationId: "CloudEndpoints_Create",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.StorageSync/storageSyncServices/{storageSyncServiceName}/syncGroups/{syncGroupName}/cloudEndpoints/{cloudEndpointName}/postbackup",
    operationId: "CloudEndpoints_PostBackup",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.StorageSync/storageSyncServices/{storageSyncServiceName}/syncGroups/{syncGroupName}/cloudEndpoints/{cloudEndpointName}/postrestore",
    operationId: "CloudEndpoints_PostRestore",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.StorageSync/storageSyncServices/{storageSyncServiceName}/syncGroups/{syncGroupName}/cloudEndpoints/{cloudEndpointName}/prebackup",
    operationId: "CloudEndpoints_PreBackup",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.StorageSync/storageSyncServices/{storageSyncServiceName}/syncGroups/{syncGroupName}/cloudEndpoints/{cloudEndpointName}/prerestore",
    operationId: "CloudEndpoints_PreRestore",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.StorageSync/storageSyncServices/{storageSyncServiceName}/syncGroups/{syncGroupName}/cloudEndpoints/{cloudEndpointName}/restoreheartbeat",
    operationId: "CloudEndpoints_restoreheartbeat",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.StorageSync/storageSyncServices/{storageSyncServiceName}/syncGroups/{syncGroupName}/serverEndpoints",
    operationId: "ServerEndpoints_ListBySyncGroup",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.StorageSync/storageSyncServices/{storageSyncServiceName}/syncGroups/{syncGroupName}/serverEndpoints/{serverEndpointName}",
    operationId: "ServerEndpoints_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.StorageSync/storageSyncServices/{storageSyncServiceName}/syncGroups/{syncGroupName}/serverEndpoints/{serverEndpointName}",
    operationId: "ServerEndpoints_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.StorageSync/storageSyncServices/{storageSyncServiceName}/syncGroups/{syncGroupName}/serverEndpoints/{serverEndpointName}",
    operationId: "ServerEndpoints_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.StorageSync/storageSyncServices/{storageSyncServiceName}/syncGroups/{syncGroupName}/serverEndpoints/{serverEndpointName}",
    operationId: "ServerEndpoints_Create",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.StorageSync/storageSyncServices/{storageSyncServiceName}/syncGroups/{syncGroupName}/serverEndpoints/{serverEndpointName}/recallAction",
    operationId: "ServerEndpoints_recallAction",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.StorageSync/storageSyncServices/{storageSyncServiceName}/workflows/{workflowId}",
    operationId: "Workflows_Get",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.StorageSync/storageSyncServices/{storageSyncServiceName}/workflows/{workflowId}/abort",
    operationId: "Workflows_Abort",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** JSON object payload accepted by write operations. */
export type JsonBody = Record<string, unknown>;

/** Path parameters shared by every subscription-scoped operation. */
export interface SubscriptionPathParams {
  subscriptionId: string;
}

/** Path parameters addressing a resource group. */
export interface ResourceGroupPathParams extends SubscriptionPathParams {
  resourceGroupName: string;
}

/** Path parameters addressing a single Storage Sync Service. */
export interface StorageSyncServicePathParams extends ResourceGroupPathParams {
  storageSyncServiceName: string;
}

/** Path parameters addressing a single registered server. */
export interface RegisteredServerPathParams extends StorageSyncServicePathParams {
  serverId: string;
}

/** Path parameters addressing a single sync group. */
export interface SyncGroupPathParams extends StorageSyncServicePathParams {
  syncGroupName: string;
}

/** Path parameters addressing a single cloud endpoint. */
export interface CloudEndpointPathParams extends SyncGroupPathParams {
  cloudEndpointName: string;
}

/** Path parameters addressing a single server endpoint. */
export interface ServerEndpointPathParams extends SyncGroupPathParams {
  serverEndpointName: string;
}

/** Path parameters addressing a workflow. */
export interface WorkflowPathParams extends StorageSyncServicePathParams {
  workflowId: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Static `api-version` query value (default `2018-04-02`). */
  apiVersion?: string;
  /** Bearer token sent as the `Authorization` header. */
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
const DEFAULT_API_VERSION = "2018-04-02";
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

function fillPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeURIComponent(value);
  });
}

const SERVICE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.StorageSync/storageSyncServices/{storageSyncServiceName}";
const SYNC_GROUP_PATH = `${SERVICE_PATH}/syncGroups/{syncGroupName}`;
const CLOUD_ENDPOINT_PATH = `${SYNC_GROUP_PATH}/cloudEndpoints/{cloudEndpointName}`;
const SERVER_ENDPOINT_PATH = `${SYNC_GROUP_PATH}/serverEndpoints/{serverEndpointName}`;

/**
 * Typed client for the Microsoft Storage Sync API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.TOKEN });
 * const services = await client.storageSyncServices_ListByResourceGroup({
 *   subscriptionId: "sub",
 *   resourceGroupName: "rg",
 * });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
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

  /** Build a same-origin URL for a known endpoint path, filling path parameters. */
  buildUrl(
    template: string,
    pathParams: Record<string, string> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const resolved = fillPath(template, pathParams);
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    url.searchParams.set("api-version", this.apiVersion);
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /providers/Microsoft.StorageSync/operations` */
  operationsList(options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/providers/Microsoft.StorageSync/operations", {}, {}, undefined, options);
  }

  /** `POST .../locations/{locationName}/checkNameAvailability` */
  storageSyncServices_CheckNameAvailability(
    params: SubscriptionPathParams & { locationName: string },
    body: JsonBody,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request(
      "POST",
      "/subscriptions/{subscriptionId}/providers/Microsoft.StorageSync/locations/{locationName}/checkNameAvailability",
      { subscriptionId: params.subscriptionId, locationName: params.locationName },
      {},
      body,
      options
    );
  }

  /** `GET .../storageSyncServices` (by subscription) */
  storageSyncServices_ListBySubscription(
    params: SubscriptionPathParams,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request(
      "GET",
      "/subscriptions/{subscriptionId}/providers/Microsoft.StorageSync/storageSyncServices",
      { subscriptionId: params.subscriptionId },
      {},
      undefined,
      options
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/.../storageSyncServices` */
  storageSyncServices_ListByResourceGroup(
    params: ResourceGroupPathParams,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request(
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.StorageSync/storageSyncServices",
      { subscriptionId: params.subscriptionId, resourceGroupName: params.resourceGroupName },
      {},
      undefined,
      options
    );
  }

  /** `DELETE .../storageSyncServices/{storageSyncServiceName}` */
  storageSyncServices_Delete(
    params: StorageSyncServicePathParams,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request("DELETE", SERVICE_PATH, this.servicePath(params), {}, undefined, options);
  }

  /** `GET .../storageSyncServices/{storageSyncServiceName}` */
  storageSyncServices_Get(
    params: StorageSyncServicePathParams,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request("GET", SERVICE_PATH, this.servicePath(params), {}, undefined, options);
  }

  /** `PATCH .../storageSyncServices/{storageSyncServiceName}` */
  storageSyncServices_Update(
    params: StorageSyncServicePathParams,
    body: JsonBody,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request("PATCH", SERVICE_PATH, this.servicePath(params), {}, body, options);
  }

  /** `PUT .../storageSyncServices/{storageSyncServiceName}` */
  storageSyncServices_Create(
    params: StorageSyncServicePathParams,
    body: JsonBody,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request("PUT", SERVICE_PATH, this.servicePath(params), {}, body, options);
  }

  /** `GET .../storageSyncServices/{storageSyncServiceName}/registeredServers` */
  registeredServers_ListByStorageSyncService(
    params: StorageSyncServicePathParams,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request(
      "GET",
      `${SERVICE_PATH}/registeredServers`,
      this.servicePath(params),
      {},
      undefined,
      options
    );
  }

  /** `DELETE .../registeredServers/{serverId}` */
  registeredServers_Delete(
    params: RegisteredServerPathParams,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request(
      "DELETE",
      `${SERVICE_PATH}/registeredServers/{serverId}`,
      this.serverPath(params),
      {},
      undefined,
      options
    );
  }

  /** `GET .../registeredServers/{serverId}` */
  registeredServers_Get(
    params: RegisteredServerPathParams,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request(
      "GET",
      `${SERVICE_PATH}/registeredServers/{serverId}`,
      this.serverPath(params),
      {},
      undefined,
      options
    );
  }

  /** `PUT .../registeredServers/{serverId}` */
  registeredServers_Create(
    params: RegisteredServerPathParams,
    body: JsonBody,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request(
      "PUT",
      `${SERVICE_PATH}/registeredServers/{serverId}`,
      this.serverPath(params),
      {},
      body,
      options
    );
  }

  /** `GET .../storageSyncServices/{storageSyncServiceName}/syncGroups` */
  syncGroups_ListByStorageSyncService(
    params: StorageSyncServicePathParams,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request("GET", `${SERVICE_PATH}/syncGroups`, this.servicePath(params), {}, undefined, options);
  }

  /** `DELETE .../syncGroups/{syncGroupName}` */
  syncGroups_Delete(params: SyncGroupPathParams, options: RequestOptions = {}): Promise<unknown> {
    return this.request("DELETE", SYNC_GROUP_PATH, this.syncGroupPath(params), {}, undefined, options);
  }

  /** `GET .../syncGroups/{syncGroupName}` */
  syncGroups_Get(params: SyncGroupPathParams, options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", SYNC_GROUP_PATH, this.syncGroupPath(params), {}, undefined, options);
  }

  /** `PUT .../syncGroups/{syncGroupName}` */
  syncGroups_Create(
    params: SyncGroupPathParams,
    body: JsonBody,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request("PUT", SYNC_GROUP_PATH, this.syncGroupPath(params), {}, body, options);
  }

  /** `GET .../syncGroups/{syncGroupName}/cloudEndpoints` */
  cloudEndpoints_ListBySyncGroup(
    params: SyncGroupPathParams,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request(
      "GET",
      `${SYNC_GROUP_PATH}/cloudEndpoints`,
      this.syncGroupPath(params),
      {},
      undefined,
      options
    );
  }

  /** `DELETE .../cloudEndpoints/{cloudEndpointName}` */
  cloudEndpoints_Delete(
    params: CloudEndpointPathParams,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request("DELETE", CLOUD_ENDPOINT_PATH, this.cloudEndpointPath(params), {}, undefined, options);
  }

  /** `GET .../cloudEndpoints/{cloudEndpointName}` */
  cloudEndpoints_Get(
    params: CloudEndpointPathParams,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request("GET", CLOUD_ENDPOINT_PATH, this.cloudEndpointPath(params), {}, undefined, options);
  }

  /** `PUT .../cloudEndpoints/{cloudEndpointName}` */
  cloudEndpoints_Create(
    params: CloudEndpointPathParams,
    body: JsonBody,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request("PUT", CLOUD_ENDPOINT_PATH, this.cloudEndpointPath(params), {}, body, options);
  }

  /** `POST .../cloudEndpoints/{cloudEndpointName}/postbackup` */
  cloudEndpoints_PostBackup(
    params: CloudEndpointPathParams,
    body: JsonBody,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request(
      "POST",
      `${CLOUD_ENDPOINT_PATH}/postbackup`,
      this.cloudEndpointPath(params),
      {},
      body,
      options
    );
  }

  /** `POST .../cloudEndpoints/{cloudEndpointName}/postrestore` */
  cloudEndpoints_PostRestore(
    params: CloudEndpointPathParams,
    body: JsonBody,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request(
      "POST",
      `${CLOUD_ENDPOINT_PATH}/postrestore`,
      this.cloudEndpointPath(params),
      {},
      body,
      options
    );
  }

  /** `POST .../cloudEndpoints/{cloudEndpointName}/prebackup` */
  cloudEndpoints_PreBackup(
    params: CloudEndpointPathParams,
    body: JsonBody,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request(
      "POST",
      `${CLOUD_ENDPOINT_PATH}/prebackup`,
      this.cloudEndpointPath(params),
      {},
      body,
      options
    );
  }

  /** `POST .../cloudEndpoints/{cloudEndpointName}/prerestore` */
  cloudEndpoints_PreRestore(
    params: CloudEndpointPathParams,
    body: JsonBody,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request(
      "POST",
      `${CLOUD_ENDPOINT_PATH}/prerestore`,
      this.cloudEndpointPath(params),
      {},
      body,
      options
    );
  }

  /** `POST .../cloudEndpoints/{cloudEndpointName}/restoreheartbeat` */
  cloudEndpoints_restoreheartbeat(
    params: CloudEndpointPathParams,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request(
      "POST",
      `${CLOUD_ENDPOINT_PATH}/restoreheartbeat`,
      this.cloudEndpointPath(params),
      {},
      undefined,
      options
    );
  }

  /** `GET .../syncGroups/{syncGroupName}/serverEndpoints` */
  serverEndpoints_ListBySyncGroup(
    params: SyncGroupPathParams,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request(
      "GET",
      `${SYNC_GROUP_PATH}/serverEndpoints`,
      this.syncGroupPath(params),
      {},
      undefined,
      options
    );
  }

  /** `DELETE .../serverEndpoints/{serverEndpointName}` */
  serverEndpoints_Delete(
    params: ServerEndpointPathParams,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request("DELETE", SERVER_ENDPOINT_PATH, this.serverEndpointPath(params), {}, undefined, options);
  }

  /** `GET .../serverEndpoints/{serverEndpointName}` */
  serverEndpoints_Get(
    params: ServerEndpointPathParams,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request("GET", SERVER_ENDPOINT_PATH, this.serverEndpointPath(params), {}, undefined, options);
  }

  /** `PATCH .../serverEndpoints/{serverEndpointName}` */
  serverEndpoints_Update(
    params: ServerEndpointPathParams,
    body: JsonBody,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request("PATCH", SERVER_ENDPOINT_PATH, this.serverEndpointPath(params), {}, body, options);
  }

  /** `PUT .../serverEndpoints/{serverEndpointName}` */
  serverEndpoints_Create(
    params: ServerEndpointPathParams,
    body: JsonBody,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request("PUT", SERVER_ENDPOINT_PATH, this.serverEndpointPath(params), {}, body, options);
  }

  /** `POST .../serverEndpoints/{serverEndpointName}/recallAction` */
  serverEndpoints_recallAction(
    params: ServerEndpointPathParams,
    body: JsonBody,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request(
      "POST",
      `${SERVER_ENDPOINT_PATH}/recallAction`,
      this.serverEndpointPath(params),
      {},
      body,
      options
    );
  }

  /** `GET .../storageSyncServices/{storageSyncServiceName}/workflows/{workflowId}` */
  workflows_Get(params: WorkflowPathParams, options: RequestOptions = {}): Promise<unknown> {
    return this.request(
      "GET",
      `${SERVICE_PATH}/workflows/{workflowId}`,
      this.workflowPath(params),
      {},
      undefined,
      options
    );
  }

  /** `POST .../workflows/{workflowId}/abort` */
  workflows_Abort(params: WorkflowPathParams, options: RequestOptions = {}): Promise<unknown> {
    return this.request(
      "POST",
      `${SERVICE_PATH}/workflows/{workflowId}/abort`,
      this.workflowPath(params),
      {},
      undefined,
      options
    );
  }

  private servicePath(params: StorageSyncServicePathParams): Record<string, string> {
    return {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      storageSyncServiceName: params.storageSyncServiceName,
    };
  }

  private serverPath(params: RegisteredServerPathParams): Record<string, string> {
    return { ...this.servicePath(params), serverId: params.serverId };
  }

  private syncGroupPath(params: SyncGroupPathParams): Record<string, string> {
    return { ...this.servicePath(params), syncGroupName: params.syncGroupName };
  }

  private cloudEndpointPath(params: CloudEndpointPathParams): Record<string, string> {
    return { ...this.syncGroupPath(params), cloudEndpointName: params.cloudEndpointName };
  }

  private serverEndpointPath(params: ServerEndpointPathParams): Record<string, string> {
    return { ...this.syncGroupPath(params), serverEndpointName: params.serverEndpointName };
  }

  private workflowPath(params: WorkflowPathParams): Record<string, string> {
    return { ...this.servicePath(params), workflowId: params.workflowId };
  }

  private async request<T>(
    method: string,
    path: string,
    pathParams: Record<string, string>,
    query: Record<string, QueryValue>,
    body: JsonBody | undefined,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, pathParams, query);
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
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: body === undefined ? undefined : JSON.stringify(body),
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
