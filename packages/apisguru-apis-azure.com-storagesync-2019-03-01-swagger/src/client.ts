/**
 * Zero-dependency TypeScript SDK for the Microsoft Storage Sync service
 * (`apisguru-apis-azure.com-storagesync-2019-03-01-swagger`, API version 2019-03-01).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Public types live in `./types` and are re-exported here.
 */
import * as R from "./routes";
import * as G from "./guard";
import { buildHeaders, fillPath } from "./request";
import { redactBodyValue } from "./redact";
import {
  DEFAULT_API_VERSION,
  DEFAULT_BASE_DELAY_MS,
  DEFAULT_BASE_URL,
  DEFAULT_MAX_RETRIES,
  DEFAULT_TIMEOUT_MS,
  isRetryable,
  retryDelay,
} from "./retry";
import { ApiError, type ApiVersionParam, type ClientOptions, type EndpointSpec, type FetchLike } from "./types";
import type {
  BackupRequest,
  CheckNameAvailabilityParameters,
  CheckNameAvailabilityParams,
  CheckNameAvailabilityResult,
  CloudEndpoint,
  CloudEndpointArray,
  CloudEndpointCreateParameters,
  CloudEndpointParams,
  OperationEntityListResult,
  OperationStatus,
  OperationStatusParams,
  PostBackupResponse,
  PostRestoreRequest,
  PreRestoreRequest,
  QueryValue,
  RecallActionParameters,
  RegisteredServer,
  RegisteredServerArray,
  RegisteredServerCreateParameters,
  RegisteredServerParams,
  RequestOptions,
  ResourceGroupParams,
  ServerEndpoint,
  ServerEndpointArray,
  ServerEndpointCreateParameters,
  ServerEndpointParams,
  ServerEndpointUpdateParameters,
  StorageSyncService,
  StorageSyncServiceArray,
  StorageSyncServiceCreateParameters,
  StorageSyncServiceParams,
  StorageSyncServiceUpdateParameters,
  SubscriptionParams,
  SyncGroup,
  SyncGroupArray,
  SyncGroupCreateParameters,
  SyncGroupParams,
  TriggerChangeDetectionParameters,
  TriggerRolloverRequest,
  Workflow,
  WorkflowArray,
  WorkflowParams,
} from "./types";

export * from "./types";

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = R.ROUTES.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

/**
 * Typed client for the Microsoft Storage Sync service.
 *
 * Every request path is checked for traversal, every header for injection,
 * every body for prototype pollution and oversized nesting, and every error
 * message is scrubbed of the access token.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const services = await client.storageSyncServicesListBySubscription({ subscriptionId: sub });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly origin: string | null;
  private readonly apiVersion: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = (options.baseUrl ?? DEFAULT_BASE_URL).replace(/\/$/, "");
    this.origin = OrchidClient.originOf(this.baseUrl);
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
    this.maxRetries = options.maxRetries ?? DEFAULT_MAX_RETRIES;
    this.baseDelayMs = options.baseDelayMs ?? DEFAULT_BASE_DELAY_MS;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Origin of a base URL, or `null` when its scheme is not http(s). */
  private static originOf(base: string): string | null {
    try {
      const parsed = new URL(base);
      return parsed.protocol === "https:" || parsed.protocol === "http:" ? parsed.origin : null;
    } catch {
      return null;
    }
  }

  /** Remove the access token from any message before it escapes the client. */
  private redact(message: string): string {
    return G.redactSecret(message, this.accessToken);
  }

  /**
   * Build a same-origin URL for a known endpoint path.
   *
   * Rejects traversal segments, protocol tricks and any path whose resolved
   * origin differs from the configured base URL (SSRF / origin override).
   */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    G.assertSafePath(path);
    let url: URL;
    try {
      url = new URL(this.baseUrl + path);
    } catch {
      throw new Error("Invalid request URL");
    }
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (this.origin === null || url.origin !== this.origin || url.username || url.password) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (G.isUnsafeKey(key)) {
        continue;
      }
      if (value != null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /providers/Microsoft.StorageSync/operations` — list available operations. */
  operationsList(params: ApiVersionParam = {}, options: RequestOptions = {}): Promise<OperationEntityListResult> {
    return this.send("GET", R.OPERATIONS, params, undefined, options);
  }

  /** `POST .../locations/{locationName}/checkNameAvailability` — check namespace name availability. */
  storageSyncServicesCheckNameAvailability(
    params: CheckNameAvailabilityParams,
    body: CheckNameAvailabilityParameters,
    options: RequestOptions = {}
  ): Promise<CheckNameAvailabilityResult> {
    return this.send("POST", R.CHECK_NAME, params, body, options);
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.StorageSync/storageSyncServices`. */
  storageSyncServicesListBySubscription(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<StorageSyncServiceArray> {
    return this.send("GET", R.SERVICES_BY_SUB, params, undefined, options);
  }

  /** `GET .../workflows/{workflowId}/operations/{operationId}` — get operation status. */
  operationStatusGet(params: OperationStatusParams, options: RequestOptions = {}): Promise<OperationStatus> {
    return this.send("GET", R.OPERATION_STATUS, params, undefined, options);
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.StorageSync/storageSyncServices`. */
  storageSyncServicesListByResourceGroup(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<StorageSyncServiceArray> {
    return this.send("GET", R.SERVICES_BY_RG, params, undefined, options);
  }

  /** `DELETE .../storageSyncServices/{storageSyncServiceName}`. */
  storageSyncServicesDelete(params: StorageSyncServiceParams, options: RequestOptions = {}): Promise<void> {
    return this.send("DELETE", R.SSS, params, undefined, options);
  }

  /** `GET .../storageSyncServices/{storageSyncServiceName}`. */
  storageSyncServicesGet(params: StorageSyncServiceParams, options: RequestOptions = {}): Promise<StorageSyncService> {
    return this.send("GET", R.SSS, params, undefined, options);
  }

  /** `PATCH .../storageSyncServices/{storageSyncServiceName}`. */
  storageSyncServicesUpdate(
    params: StorageSyncServiceParams,
    body: StorageSyncServiceUpdateParameters = {},
    options: RequestOptions = {}
  ): Promise<StorageSyncService> {
    return this.send("PATCH", R.SSS, params, body, options);
  }

  /** `PUT .../storageSyncServices/{storageSyncServiceName}`. */
  storageSyncServicesCreate(
    params: StorageSyncServiceParams,
    body: StorageSyncServiceCreateParameters,
    options: RequestOptions = {}
  ): Promise<StorageSyncService> {
    return this.send("PUT", R.SSS, params, body, options);
  }

  /** `GET .../storageSyncServices/{storageSyncServiceName}/registeredServers`. */
  registeredServersListByStorageSyncService(
    params: StorageSyncServiceParams,
    options: RequestOptions = {}
  ): Promise<RegisteredServerArray> {
    return this.send("GET", R.REGISTERED_SERVERS, params, undefined, options);
  }

  /** `DELETE .../registeredServers/{serverId}`. */
  registeredServersDelete(params: RegisteredServerParams, options: RequestOptions = {}): Promise<void> {
    return this.send("DELETE", R.RS, params, undefined, options);
  }

  /** `GET .../registeredServers/{serverId}`. */
  registeredServersGet(params: RegisteredServerParams, options: RequestOptions = {}): Promise<RegisteredServer> {
    return this.send("GET", R.RS, params, undefined, options);
  }

  /** `PUT .../registeredServers/{serverId}`. */
  registeredServersCreate(
    params: RegisteredServerParams,
    body: RegisteredServerCreateParameters,
    options: RequestOptions = {}
  ): Promise<RegisteredServer> {
    return this.send("PUT", R.RS, params, body, options);
  }

  /** `POST .../registeredServers/{serverId}/triggerRollover` — trigger certificate rollover. */
  registeredServersTriggerRollover(
    params: RegisteredServerParams,
    body: TriggerRolloverRequest,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.send("POST", R.REGISTERED_SERVER_ROLLOVER, params, body, options);
  }

  /** `GET .../storageSyncServices/{storageSyncServiceName}/syncGroups`. */
  syncGroupsListByStorageSyncService(
    params: StorageSyncServiceParams,
    options: RequestOptions = {}
  ): Promise<SyncGroupArray> {
    return this.send("GET", R.SYNC_GROUPS, params, undefined, options);
  }

  /** `DELETE .../syncGroups/{syncGroupName}`. */
  syncGroupsDelete(params: SyncGroupParams, options: RequestOptions = {}): Promise<void> {
    return this.send("DELETE", R.SG, params, undefined, options);
  }

  /** `GET .../syncGroups/{syncGroupName}`. */
  syncGroupsGet(params: SyncGroupParams, options: RequestOptions = {}): Promise<SyncGroup> {
    return this.send("GET", R.SG, params, undefined, options);
  }

  /** `PUT .../syncGroups/{syncGroupName}`. */
  syncGroupsCreate(
    params: SyncGroupParams,
    body: SyncGroupCreateParameters,
    options: RequestOptions = {}
  ): Promise<SyncGroup> {
    return this.send("PUT", R.SG, params, body, options);
  }

  /** `GET .../syncGroups/{syncGroupName}/cloudEndpoints`. */
  cloudEndpointsListBySyncGroup(
    params: SyncGroupParams,
    options: RequestOptions = {}
  ): Promise<CloudEndpointArray> {
    return this.send("GET", R.CLOUD_ENDPOINTS, params, undefined, options);
  }

  /** `DELETE .../cloudEndpoints/{cloudEndpointName}`. */
  cloudEndpointsDelete(params: CloudEndpointParams, options: RequestOptions = {}): Promise<void> {
    return this.send("DELETE", R.CE, params, undefined, options);
  }

  /** `GET .../cloudEndpoints/{cloudEndpointName}`. */
  cloudEndpointsGet(params: CloudEndpointParams, options: RequestOptions = {}): Promise<CloudEndpoint> {
    return this.send("GET", R.CE, params, undefined, options);
  }

  /** `PUT .../cloudEndpoints/{cloudEndpointName}`. */
  cloudEndpointsCreate(
    params: CloudEndpointParams,
    body: CloudEndpointCreateParameters,
    options: RequestOptions = {}
  ): Promise<CloudEndpoint> {
    return this.send("PUT", R.CE, params, body, options);
  }

  /** `POST .../cloudEndpoints/{cloudEndpointName}/postbackup`. */
  cloudEndpointsPostBackup(
    params: CloudEndpointParams,
    body: BackupRequest,
    options: RequestOptions = {}
  ): Promise<PostBackupResponse | undefined> {
    return this.send("POST", R.CE_POST_BACKUP, params, body, options);
  }

  /** `POST .../cloudEndpoints/{cloudEndpointName}/postrestore`. */
  cloudEndpointsPostRestore(
    params: CloudEndpointParams,
    body: PostRestoreRequest,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.send("POST", R.CE_POST_RESTORE, params, body, options);
  }

  /** `POST .../cloudEndpoints/{cloudEndpointName}/prebackup`. */
  cloudEndpointsPreBackup(
    params: CloudEndpointParams,
    body: BackupRequest,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.send("POST", R.CE_PRE_BACKUP, params, body, options);
  }

  /** `POST .../cloudEndpoints/{cloudEndpointName}/prerestore`. */
  cloudEndpointsPreRestore(
    params: CloudEndpointParams,
    body: PreRestoreRequest,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.send("POST", R.CE_PRE_RESTORE, params, body, options);
  }

  /** `POST .../cloudEndpoints/{cloudEndpointName}/restoreheartbeat`. */
  cloudEndpointsRestoreHeartbeat(params: CloudEndpointParams, options: RequestOptions = {}): Promise<void> {
    return this.send("POST", R.CE_RESTORE_HEARTBEAT, params, undefined, options);
  }

  /** `POST .../cloudEndpoints/{cloudEndpointName}/triggerChangeDetection`. */
  cloudEndpointsTriggerChangeDetection(
    params: CloudEndpointParams,
    body: TriggerChangeDetectionParameters,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.send("POST", R.CE_CHANGE_DETECTION, params, body, options);
  }

  /** `GET .../syncGroups/{syncGroupName}/serverEndpoints`. */
  serverEndpointsListBySyncGroup(
    params: SyncGroupParams,
    options: RequestOptions = {}
  ): Promise<ServerEndpointArray> {
    return this.send("GET", R.SERVER_ENDPOINTS, params, undefined, options);
  }

  /** `DELETE .../serverEndpoints/{serverEndpointName}`. */
  serverEndpointsDelete(params: ServerEndpointParams, options: RequestOptions = {}): Promise<void> {
    return this.send("DELETE", R.SE, params, undefined, options);
  }

  /** `GET .../serverEndpoints/{serverEndpointName}`. */
  serverEndpointsGet(params: ServerEndpointParams, options: RequestOptions = {}): Promise<ServerEndpoint> {
    return this.send("GET", R.SE, params, undefined, options);
  }

  /** `PATCH .../serverEndpoints/{serverEndpointName}`. */
  serverEndpointsUpdate(
    params: ServerEndpointParams,
    body: ServerEndpointUpdateParameters = {},
    options: RequestOptions = {}
  ): Promise<ServerEndpoint> {
    return this.send("PATCH", R.SE, params, body, options);
  }

  /** `PUT .../serverEndpoints/{serverEndpointName}`. */
  serverEndpointsCreate(
    params: ServerEndpointParams,
    body: ServerEndpointCreateParameters,
    options: RequestOptions = {}
  ): Promise<ServerEndpoint> {
    return this.send("PUT", R.SE, params, body, options);
  }

  /** `POST .../serverEndpoints/{serverEndpointName}/recallAction`. */
  serverEndpointsRecallAction(
    params: ServerEndpointParams,
    body: RecallActionParameters,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.send("POST", R.SE_RECALL, params, body, options);
  }

  /** `GET .../storageSyncServices/{storageSyncServiceName}/workflows`. */
  workflowsListByStorageSyncService(
    params: StorageSyncServiceParams,
    options: RequestOptions = {}
  ): Promise<WorkflowArray> {
    return this.send("GET", R.WORKFLOWS, params, undefined, options);
  }

  /** `GET .../storageSyncServices/{storageSyncServiceName}/workflows/{workflowId}`. */
  workflowsGet(params: WorkflowParams, options: RequestOptions = {}): Promise<Workflow> {
    return this.send("GET", R.WF, params, undefined, options);
  }

  /** `POST .../workflows/{workflowId}/abort` — abort the given workflow. */
  workflowsAbort(params: WorkflowParams, options: RequestOptions = {}): Promise<void> {
    return this.send("POST", R.WF_ABORT, params, undefined, options);
  }

  private async send<T>(
    method: string,
    template: string,
    params: ApiVersionParam,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const path = fillPath(template, params);
    const url = this.buildUrl(path, { "api-version": params.apiVersion ?? this.apiVersion });
    const payload = body === undefined ? undefined : G.sanitizeJson(body);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = buildHeaders(this.headers, this.accessToken);
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(payload);
        }

        const response = await this.fetchFn(url, init);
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
        if (isRetryable(response.status) && attempt < this.maxRetries) {
          const delay = retryDelay(response.headers.get("Retry-After"), this.baseDelayMs, attempt);
          await new Promise((resolve) => setTimeout(resolve, delay));
          continue;
        }
        throw new ApiError(
          this.redact(`HTTP ${response.status} for ${method} ${path}`),
          response.status,
          redactBodyValue(parsed, this.accessToken)
        );
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = error;
        if (attempt < this.maxRetries) {
          await new Promise((resolve) => setTimeout(resolve, this.baseDelayMs * (attempt + 1)));
          continue;
        }
        if (error instanceof Error) {
          const message = this.redact(error.message);
          if (message !== error.message) {
            throw new Error(message);
          }
        }
        throw error;
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    throw lastError instanceof Error ? lastError : new Error(this.redact(`Request failed: ${method} ${path}`));
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
