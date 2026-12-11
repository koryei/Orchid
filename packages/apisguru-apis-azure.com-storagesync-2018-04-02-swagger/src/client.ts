/**
 * Zero-dependency TypeScript SDK for the Microsoft Storage Sync API
 * (`apisguru-apis-azure.com-storagesync-2018-04-02-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Every hostile input (URL, path/query parameters, headers, JSON bodies) is
 * validated by `./security` before a request is dispatched.
 */
import { RETRYABLE_STATUS, describeFailure, retryDelay, sleep } from "./http";
import {
  assertSafeBaseUrl,
  assertSafePathParam,
  assertSafeQueryValue,
  sanitizeHeaderName,
  sanitizeHeaderValue,
  sanitizeJsonBody,
} from "./security";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

function ep(method: string, path: string, operationId: string): EndpointSpec {
  return { method, path, operationId };
}

const SUB = "/subscriptions/{subscriptionId}";
const RG = `${SUB}/resourceGroups/{resourceGroupName}`;
const SVC = `${RG}/providers/Microsoft.StorageSync/storageSyncServices/{storageSyncServiceName}`;
const SG = `${SVC}/syncGroups/{syncGroupName}`;
const CE = `${SG}/cloudEndpoints/{cloudEndpointName}`;
const SE = `${SG}/serverEndpoints/{serverEndpointName}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  ep("GET", "/providers/Microsoft.StorageSync/operations", "Operations_List"),
  ep("POST", `${SUB}/providers/Microsoft.StorageSync/locations/{locationName}/checkNameAvailability`, "StorageSyncServices_CheckNameAvailability"),
  ep("GET", `${SUB}/providers/Microsoft.StorageSync/storageSyncServices`, "StorageSyncServices_ListBySubscription"),
  ep("GET", `${RG}/providers/Microsoft.StorageSync/storageSyncServices`, "StorageSyncServices_ListByResourceGroup"),
  ep("DELETE", SVC, "StorageSyncServices_Delete"),
  ep("GET", SVC, "StorageSyncServices_Get"),
  ep("PATCH", SVC, "StorageSyncServices_Update"),
  ep("PUT", SVC, "StorageSyncServices_Create"),
  ep("GET", `${SVC}/registeredServers`, "RegisteredServers_ListByStorageSyncService"),
  ep("DELETE", `${SVC}/registeredServers/{serverId}`, "RegisteredServers_Delete"),
  ep("GET", `${SVC}/registeredServers/{serverId}`, "RegisteredServers_Get"),
  ep("PUT", `${SVC}/registeredServers/{serverId}`, "RegisteredServers_Create"),
  ep("GET", `${SVC}/syncGroups`, "SyncGroups_ListByStorageSyncService"),
  ep("DELETE", SG, "SyncGroups_Delete"),
  ep("GET", SG, "SyncGroups_Get"),
  ep("PUT", SG, "SyncGroups_Create"),
  ep("GET", `${SG}/cloudEndpoints`, "CloudEndpoints_ListBySyncGroup"),
  ep("DELETE", CE, "CloudEndpoints_Delete"),
  ep("GET", CE, "CloudEndpoints_Get"),
  ep("PUT", CE, "CloudEndpoints_Create"),
  ep("POST", `${CE}/postbackup`, "CloudEndpoints_PostBackup"),
  ep("POST", `${CE}/postrestore`, "CloudEndpoints_PostRestore"),
  ep("POST", `${CE}/prebackup`, "CloudEndpoints_PreBackup"),
  ep("POST", `${CE}/prerestore`, "CloudEndpoints_PreRestore"),
  ep("POST", `${CE}/restoreheartbeat`, "CloudEndpoints_restoreheartbeat"),
  ep("GET", `${SG}/serverEndpoints`, "ServerEndpoints_ListBySyncGroup"),
  ep("DELETE", SE, "ServerEndpoints_Delete"),
  ep("GET", SE, "ServerEndpoints_Get"),
  ep("PATCH", SE, "ServerEndpoints_Update"),
  ep("PUT", SE, "ServerEndpoints_Create"),
  ep("POST", `${SE}/recallAction`, "ServerEndpoints_recallAction"),
  ep("GET", `${SVC}/workflows/{workflowId}`, "Workflows_Get"),
  ep("POST", `${SVC}/workflows/{workflowId}/abort`, "Workflows_Abort"),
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
    return encodeURIComponent(assertSafePathParam(key, value));
  });
}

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
  private readonly origin: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    const base = assertSafeBaseUrl(options.baseUrl ?? DEFAULT_BASE_URL);
    this.origin = base.origin;
    this.baseUrl = `${base.origin}${base.pathname.replace(/\/+$/, "")}`;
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
    if (!template.startsWith("/") || template.startsWith("//")) {
      throw new Error("Endpoint path must be a rooted absolute path");
    }
    const url = new URL(`${this.baseUrl}${fillPath(template, pathParams)}`);
    if (url.origin !== this.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    if (url.username.length > 0 || url.password.length > 0) {
      throw new Error("URL must not contain credentials (SSRF blocked)");
    }
    url.searchParams.set("api-version", assertSafeQueryValue("api-version", this.apiVersion));
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, assertSafeQueryValue(key, String(value)));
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
      `${SUB}/providers/Microsoft.StorageSync/locations/{locationName}/checkNameAvailability`,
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
      `${SUB}/providers/Microsoft.StorageSync/storageSyncServices`,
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
      `${RG}/providers/Microsoft.StorageSync/storageSyncServices`,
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
    return this.request("DELETE", SVC, this.servicePath(params), {}, undefined, options);
  }

  /** `GET .../storageSyncServices/{storageSyncServiceName}` */
  storageSyncServices_Get(
    params: StorageSyncServicePathParams,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request("GET", SVC, this.servicePath(params), {}, undefined, options);
  }

  /** `PATCH .../storageSyncServices/{storageSyncServiceName}` */
  storageSyncServices_Update(
    params: StorageSyncServicePathParams,
    body: JsonBody,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request("PATCH", SVC, this.servicePath(params), {}, body, options);
  }

  /** `PUT .../storageSyncServices/{storageSyncServiceName}` */
  storageSyncServices_Create(
    params: StorageSyncServicePathParams,
    body: JsonBody,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request("PUT", SVC, this.servicePath(params), {}, body, options);
  }

  /** `GET .../storageSyncServices/{storageSyncServiceName}/registeredServers` */
  registeredServers_ListByStorageSyncService(
    params: StorageSyncServicePathParams,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request("GET", `${SVC}/registeredServers`, this.servicePath(params), {}, undefined, options);
  }

  /** `DELETE .../registeredServers/{serverId}` */
  registeredServers_Delete(
    params: RegisteredServerPathParams,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request("DELETE", `${SVC}/registeredServers/{serverId}`, this.serverPath(params), {}, undefined, options);
  }

  /** `GET .../registeredServers/{serverId}` */
  registeredServers_Get(
    params: RegisteredServerPathParams,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request("GET", `${SVC}/registeredServers/{serverId}`, this.serverPath(params), {}, undefined, options);
  }

  /** `PUT .../registeredServers/{serverId}` */
  registeredServers_Create(
    params: RegisteredServerPathParams,
    body: JsonBody,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request("PUT", `${SVC}/registeredServers/{serverId}`, this.serverPath(params), {}, body, options);
  }

  /** `GET .../storageSyncServices/{storageSyncServiceName}/syncGroups` */
  syncGroups_ListByStorageSyncService(
    params: StorageSyncServicePathParams,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request("GET", `${SVC}/syncGroups`, this.servicePath(params), {}, undefined, options);
  }

  /** `DELETE .../syncGroups/{syncGroupName}` */
  syncGroups_Delete(params: SyncGroupPathParams, options: RequestOptions = {}): Promise<unknown> {
    return this.request("DELETE", SG, this.syncGroupPath(params), {}, undefined, options);
  }

  /** `GET .../syncGroups/{syncGroupName}` */
  syncGroups_Get(params: SyncGroupPathParams, options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", SG, this.syncGroupPath(params), {}, undefined, options);
  }

  /** `PUT .../syncGroups/{syncGroupName}` */
  syncGroups_Create(
    params: SyncGroupPathParams,
    body: JsonBody,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request("PUT", SG, this.syncGroupPath(params), {}, body, options);
  }

  /** `GET .../syncGroups/{syncGroupName}/cloudEndpoints` */
  cloudEndpoints_ListBySyncGroup(
    params: SyncGroupPathParams,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request("GET", `${SG}/cloudEndpoints`, this.syncGroupPath(params), {}, undefined, options);
  }

  /** `DELETE .../cloudEndpoints/{cloudEndpointName}` */
  cloudEndpoints_Delete(
    params: CloudEndpointPathParams,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request("DELETE", CE, this.cloudEndpointPath(params), {}, undefined, options);
  }

  /** `GET .../cloudEndpoints/{cloudEndpointName}` */
  cloudEndpoints_Get(
    params: CloudEndpointPathParams,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request("GET", CE, this.cloudEndpointPath(params), {}, undefined, options);
  }

  /** `PUT .../cloudEndpoints/{cloudEndpointName}` */
  cloudEndpoints_Create(
    params: CloudEndpointPathParams,
    body: JsonBody,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request("PUT", CE, this.cloudEndpointPath(params), {}, body, options);
  }

  /** `POST .../cloudEndpoints/{cloudEndpointName}/postbackup` */
  cloudEndpoints_PostBackup(
    params: CloudEndpointPathParams,
    body: JsonBody,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request("POST", `${CE}/postbackup`, this.cloudEndpointPath(params), {}, body, options);
  }

  /** `POST .../cloudEndpoints/{cloudEndpointName}/postrestore` */
  cloudEndpoints_PostRestore(
    params: CloudEndpointPathParams,
    body: JsonBody,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request("POST", `${CE}/postrestore`, this.cloudEndpointPath(params), {}, body, options);
  }

  /** `POST .../cloudEndpoints/{cloudEndpointName}/prebackup` */
  cloudEndpoints_PreBackup(
    params: CloudEndpointPathParams,
    body: JsonBody,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request("POST", `${CE}/prebackup`, this.cloudEndpointPath(params), {}, body, options);
  }

  /** `POST .../cloudEndpoints/{cloudEndpointName}/prerestore` */
  cloudEndpoints_PreRestore(
    params: CloudEndpointPathParams,
    body: JsonBody,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request("POST", `${CE}/prerestore`, this.cloudEndpointPath(params), {}, body, options);
  }

  /** `POST .../cloudEndpoints/{cloudEndpointName}/restoreheartbeat` */
  cloudEndpoints_restoreheartbeat(
    params: CloudEndpointPathParams,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request("POST", `${CE}/restoreheartbeat`, this.cloudEndpointPath(params), {}, undefined, options);
  }

  /** `GET .../syncGroups/{syncGroupName}/serverEndpoints` */
  serverEndpoints_ListBySyncGroup(
    params: SyncGroupPathParams,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request("GET", `${SG}/serverEndpoints`, this.syncGroupPath(params), {}, undefined, options);
  }

  /** `DELETE .../serverEndpoints/{serverEndpointName}` */
  serverEndpoints_Delete(
    params: ServerEndpointPathParams,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request("DELETE", SE, this.serverEndpointPath(params), {}, undefined, options);
  }

  /** `GET .../serverEndpoints/{serverEndpointName}` */
  serverEndpoints_Get(
    params: ServerEndpointPathParams,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request("GET", SE, this.serverEndpointPath(params), {}, undefined, options);
  }

  /** `PATCH .../serverEndpoints/{serverEndpointName}` */
  serverEndpoints_Update(
    params: ServerEndpointPathParams,
    body: JsonBody,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request("PATCH", SE, this.serverEndpointPath(params), {}, body, options);
  }

  /** `PUT .../serverEndpoints/{serverEndpointName}` */
  serverEndpoints_Create(
    params: ServerEndpointPathParams,
    body: JsonBody,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request("PUT", SE, this.serverEndpointPath(params), {}, body, options);
  }

  /** `POST .../serverEndpoints/{serverEndpointName}/recallAction` */
  serverEndpoints_recallAction(
    params: ServerEndpointPathParams,
    body: JsonBody,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request("POST", `${SE}/recallAction`, this.serverEndpointPath(params), {}, body, options);
  }

  /** `GET .../storageSyncServices/{storageSyncServiceName}/workflows/{workflowId}` */
  workflows_Get(params: WorkflowPathParams, options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", `${SVC}/workflows/{workflowId}`, this.workflowPath(params), {}, undefined, options);
  }

  /** `POST .../workflows/{workflowId}/abort` */
  workflows_Abort(params: WorkflowPathParams, options: RequestOptions = {}): Promise<unknown> {
    return this.request("POST", `${SVC}/workflows/{workflowId}/abort`, this.workflowPath(params), {}, undefined, options);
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

  private buildHeaders(body: JsonBody | undefined): Headers {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(sanitizeHeaderName(key), sanitizeHeaderValue(value));
    }
    headers.set("Accept", "application/json");
    if (this.accessToken !== undefined) {
      headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
    }
    if (body !== undefined) {
      headers.set("Content-Type", "application/json");
    }
    return headers;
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
    const payload = body === undefined ? undefined : JSON.stringify(sanitizeJsonBody(body));
    const headers = this.buildHeaders(body);

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(retryDelay(response.headers.get("Retry-After"), attempt, this.baseDelayMs));
          continue;
        }
        throw new ApiError(
          describeFailure(new Error(`HTTP ${response.status}`), method, path, this.accessToken),
          response.status,
          parsed
        );
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw new Error(describeFailure(error, method, path, this.accessToken));
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    throw new Error(`Request failed: ${method} ${path}`);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
