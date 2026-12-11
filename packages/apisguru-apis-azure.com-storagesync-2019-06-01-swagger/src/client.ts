/**
 * Zero-dependency TypeScript SDK for the Microsoft Storage Sync Service API.
 * Uses Web Standards only: `fetch`, `URL`, `Headers`, `AbortController`.
 * Hostile-input defenses live in `./security`.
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

/** Any JSON value returned by the service. */
export type Json = unknown;

/** Value accepted as a query-string parameter. */
export type QueryValue = QueryPrimitive;

/** Path parameters substituted into an operation path template. */
export type PathParams = { readonly [key: string]: string | undefined };

/** Minimal fetch signature the SDK depends on. */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** One OpenAPI operation exposed by this SDK. */
export type EndpointSpec = {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
};

/** Identity fields shared by every ARM resource. */
export type ResourceIdentity = { readonly id?: string; readonly name?: string; readonly type?: string };

/* Scope types (path parameters). */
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

/* Model types (structural, all fields optional except documented required ones). */
export type StorageSyncServiceProperties = {
  storageSyncServiceStatus?: number;
  storageSyncServiceUid?: string;
};
export type StorageSyncService = ResourceIdentity & {
  location?: string;
  tags?: Record<string, string>;
  properties?: StorageSyncServiceProperties;
};
export type StorageSyncServiceArray = { value?: StorageSyncService[] };
export type StorageSyncServiceCreateParameters = {
  location: string;
  tags?: Record<string, string>;
  properties?: Record<string, Json>;
};
export type StorageSyncServiceUpdateParameters = {
  tags?: Record<string, string>;
  properties?: Record<string, Json>;
};
export type SyncGroupProperties = { syncGroupStatus?: string; uniqueId?: string };
export type SyncGroup = ResourceIdentity & { properties?: SyncGroupProperties };
export type SyncGroupArray = { value?: SyncGroup[] };
export type SyncGroupCreateParameters = { properties?: Record<string, Json> };
export type CloudEndpointProperties = Record<string, Json>;
export type CloudEndpoint = ResourceIdentity & { properties?: CloudEndpointProperties };
export type CloudEndpointArray = { value?: CloudEndpoint[] };
export type CloudEndpointCreateParameters = { properties?: CloudEndpointProperties };
export type BackupRequest = { azureFileShare?: string };
export type PostBackupResponseProperties = { cloudEndpointName?: string };
export type PostBackupResponse = { backupMetadata?: PostBackupResponseProperties };
export type RestoreFileSpec = { isdir?: boolean; path?: string };
export type PreRestoreRequest = {
  azureFileShareUri?: string;
  backupMetadataPropertyBag?: string;
  partition?: string;
  pauseWaitForSyncDrainTimePeriodInSeconds?: number;
  replicaGroup?: string;
  requestId?: string;
  restoreFileSpec?: RestoreFileSpec[];
  sourceAzureFileShareUri?: string;
  status?: string;
};
export type PostRestoreRequest = {
  azureFileShareUri?: string;
  failedFileList?: string;
  partition?: string;
  replicaGroup?: string;
  requestId?: string;
  restoreFileSpec?: RestoreFileSpec[];
  sourceAzureFileShareUri?: string;
  status?: string;
};
export type TriggerChangeDetectionParameters = {
  changeDetectionMode?: "Default" | "Recursive";
  directoryPath?: string;
  paths?: string[];
};
export type RecallActionParameters = { pattern?: string; recallPath?: string };
export type RegisteredServerProperties = Record<string, Json>;
export type RegisteredServer = ResourceIdentity & { properties?: RegisteredServerProperties };
export type RegisteredServerArray = { value?: RegisteredServer[] };
export type RegisteredServerCreateParameters = { properties?: RegisteredServerProperties };
export type TriggerRolloverRequest = { serverCertificate?: string };
export type ServerEndpointProperties = Record<string, Json>;
export type ServerEndpoint = ResourceIdentity & { properties?: ServerEndpointProperties };
export type ServerEndpointArray = { value?: ServerEndpoint[] };
export type ServerEndpointCreateParameters = { properties?: ServerEndpointProperties };
export type ServerEndpointUpdateParameters = { properties?: ServerEndpointProperties };
export type WorkflowProperties = {
  lastOperationId?: string;
  lastStepName?: string;
  operation?: "do" | "undo" | "cancel";
  status?: "active" | "expired" | "succeeded" | "aborted" | "failed";
  steps?: string;
};
export type Workflow = ResourceIdentity & { properties?: WorkflowProperties };
export type WorkflowArray = { value?: Workflow[] };
export type OperationDisplayInfo = {
  description?: string;
  operation?: string;
  provider?: string;
  resource?: string;
};
export type OperationEntity = { display?: OperationDisplayInfo; name?: string; origin?: string };
export type OperationEntityListResult = { nextLink?: string; value?: OperationEntity[] };
export type StorageSyncApiError = {
  code?: string;
  message?: string;
  target?: string;
  details?: { code?: string; message?: string; target?: string };
};
export type StorageSyncError = { error?: StorageSyncApiError; innererror?: StorageSyncApiError };
export type OperationStatus = {
  endTime?: string;
  error?: StorageSyncApiError;
  name?: string;
  startTime?: string;
  status?: string;
};
export type CheckNameAvailabilityParameters = {
  name: string;
  type: "Microsoft.StorageSync/storageSyncServices";
};
export type CheckNameAvailabilityResult = {
  message?: string;
  nameAvailable?: boolean;
  reason?: "Invalid" | "AlreadyExists";
};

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
 * Order mirrors the document and covers 100% of its operations.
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

/** camelCase method name of an operation id (`SyncGroups_Get` -> `syncGroupsGet`). */
function methodName(operationId: string): string {
  const [head = "", ...rest] = operationId.split("_");
  return (
    head.charAt(0).toLowerCase() +
    head.slice(1) +
    rest.map((part) => part.charAt(0).toUpperCase() + part.slice(1)).join("")
  );
}

/* ------------------------------------------------------------------ *
 * Client
 * ------------------------------------------------------------------ */

/** Constructor options for {@link OrchidClient}. */
export type ClientOptions = {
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
};

/** Per-call options. */
export type RequestOptions = {
  readonly signal?: AbortSignal;
  readonly query?: Record<string, QueryValue>;
  readonly headers?: Record<string, string>;
};

/** Arguments accepted by a generated resource method. */
export type MethodParams = RequestOptions & { readonly [key: string]: unknown };

/** Method name of an operation id at the type level. */
type OpMethod<S extends string> = S extends `${infer A}_${infer B}`
  ? `${Uncapitalize<A>}${Capitalize<B>}`
  : Uncapitalize<S>;

/** One generated method per OpenAPI operation. */
export type GeneratedMethods = {
  [K in OperationId as OpMethod<K>]: (
    params?: MethodParams,
    body?: Json,
    options?: RequestOptions
  ) => Promise<Json>;
};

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
  if (text.length === 0) return undefined;
  try {
    return JSON.parse(text) as Json;
  } catch {
    if (ok) throw new ApiError("Malformed JSON response", 200, text);
    return text;
  }
}

/** Shared implementation of every generated resource method. */
export interface ClientCore {
  readonly baseUrl: string;
  buildUrl(path: string, query?: Record<string, QueryValue>): URL;
  call<T = Json>(
    operationId: OperationId | string,
    params?: PathParams,
    options?: RequestOptions & { body?: Json }
  ): Promise<T>;
}

/** Typed client for the Microsoft Storage Sync Service API. */
export type OrchidClient = ClientCore & GeneratedMethods;

class Sdk implements ClientCore {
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
    attachMethods(this);
  }

  /**
   * Build a same-origin URL for a known endpoint path.
   * Rejects non-HTTP protocols, origin overrides and traversal segments.
   */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const url = new URL(`${base}${path.startsWith("/") ? path : `/${path}`}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) throw new Error("URL origin mismatch (SSRF blocked)");
    if (url.username.length > 0 || url.password.length > 0) throw new Error("URL credentials blocked");
    assertSafePath(url.pathname);
    for (const [key, value] of Object.entries(sanitizeQuery(query ?? {}))) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Invoke any operation of the catalogue by its `operationId`. */
  async call<T = Json>(
    operationId: OperationId | string,
    params: PathParams = {},
    options: RequestOptions & { body?: Json } = {}
  ): Promise<T> {
    const operation = OPERATION_INDEX.get(operationId);
    if (!operation) throw new Error(`Unknown operation: ${operationId}`);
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
      if (value === undefined) throw new Error(`Missing required path parameter: ${name}`);
      assertSafePathParameter(name, value);
      return encodeURIComponent(value);
    });
  }

  /** Single-flight token resolution so concurrent callers never race a refresh. */
  private async resolveToken(forceRefresh = false): Promise<string | undefined> {
    if (this.accessToken !== undefined) return this.accessToken;
    const provider = this.tokenProvider;
    if (provider === undefined) return undefined;
    if (forceRefresh) this.tokenPromise = null;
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
    if (body !== undefined) assertSafeJson(body);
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

        if (response.ok) return parsed as T;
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
        if (error instanceof ApiError) throw error;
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

    if (lastError instanceof Error) throw this.scrub(lastError, undefined);
    throw new Error(`Request failed: ${method} ${path}`);
  }

  /** Strip bearer credentials from anything that may reach a log or error surface. */
  private scrub(error: unknown, token: string | undefined): unknown {
    if (!(error instanceof Error)) return error;
    let message = redactSecret(error.message, token);
    message = message.replace(/Bearer\s+[A-Za-z0-9._~+/-]+=*/gi, "Bearer [REDACTED]");
    if (message === error.message) return error;
    return new Error(message);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) return Math.min(retryAfter * 1000, 2_000);
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Bind one thin method per operation onto a client instance. */
function attachMethods(target: ClientCore): void {
  const self = target as ClientCore & Record<string, unknown>;
  for (const [operationId] of OPERATIONS) {
    self[methodName(operationId)] = (
      params: MethodParams = {},
      body?: Json,
      options: RequestOptions = {}
    ): Promise<Json> => {
      const values = params as Record<string, unknown>;
      const merged: RequestOptions = {
        signal: options.signal ?? (values.signal as AbortSignal | undefined),
        query: options.query ?? (values.query as Record<string, QueryValue> | undefined),
        headers: options.headers ?? (values.headers as Record<string, string> | undefined),
      };
      return self.call(operationId, values as unknown as PathParams, { ...merged, body });
    };
  }
}

/** Client constructor exposing 100% of the OpenAPI operations as methods. */
export const OrchidClient = Sdk as unknown as new (options?: ClientOptions) => OrchidClient;

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
