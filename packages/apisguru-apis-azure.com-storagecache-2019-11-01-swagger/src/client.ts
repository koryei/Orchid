/**
 * Zero-dependency TypeScript SDK for the Azure Storage Cache Resource Provider
 * (`apisguru-apis-azure.com-storagecache-2019-11-01-swagger`).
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
  { method: "GET", path: "/providers/Microsoft.StorageCache/operations", operationId: "Operations_List" },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.StorageCache/caches",
    operationId: "Caches_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.StorageCache/skus",
    operationId: "Skus_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.StorageCache/usageModels",
    operationId: "UsageModels_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.StorageCache/caches",
    operationId: "Caches_ListByResourceGroup",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.StorageCache/caches/{cacheName}",
    operationId: "Caches_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.StorageCache/caches/{cacheName}",
    operationId: "Caches_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.StorageCache/caches/{cacheName}",
    operationId: "Caches_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.StorageCache/caches/{cacheName}",
    operationId: "Caches_CreateOrUpdate",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.StorageCache/caches/{cacheName}/flush",
    operationId: "Caches_Flush",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.StorageCache/caches/{cacheName}/start",
    operationId: "Caches_Start",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.StorageCache/caches/{cacheName}/stop",
    operationId: "Caches_Stop",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.StorageCache/caches/{cacheName}/storageTargets",
    operationId: "StorageTargets_ListByCache",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.StorageCache/caches/{cacheName}/storageTargets/{storageTargetName}",
    operationId: "StorageTargets_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.StorageCache/caches/{cacheName}/storageTargets/{storageTargetName}",
    operationId: "StorageTargets_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.StorageCache/caches/{cacheName}/storageTargets/{storageTargetName}",
    operationId: "StorageTargets_CreateOrUpdate",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.StorageCache/caches/{cacheName}/upgrade",
    operationId: "Caches_UpgradeFirmware",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** ARM provisioning state. */
export type ProvisioningState = "Succeeded" | "Failed" | "Cancelled" | "Creating" | "Deleting" | "Updating";

/** Cache health state. */
export type HealthStateType =
  | "Unknown"
  | "Healthy"
  | "Degraded"
  | "Down"
  | "Transitioning"
  | "Stopping"
  | "Stopped"
  | "Upgrading"
  | "Flushing";

/** Firmware update availability. */
export type FirmwareStatusType = "available" | "unavailable";

/** Type of a Storage Target. */
export type StorageTargetType = "nfs3" | "clfs" | "unknown";

/** Reason a SKU is restricted. */
export type ReasonCode = "QuotaId" | "NotAvailableForSubscription";

/** An indication of Cache health. */
export interface CacheHealth {
  readonly state?: HealthStateType;
  readonly statusDescription?: string;
}

/** Software upgrade state of a Cache. */
export interface CacheUpgradeStatus {
  readonly currentFirmwareVersion?: string;
  readonly firmwareUpdateDeadline?: string;
  readonly firmwareUpdateStatus?: FirmwareStatusType;
  readonly lastFirmwareUpdate?: string;
  readonly pendingFirmwareVersion?: string;
}

/** SKU for a Cache. */
export interface CacheSku {
  readonly name?: string;
}

/** Properties of a Cache. */
export interface CacheProperties {
  readonly cacheSizeGB?: number;
  readonly health?: CacheHealth;
  readonly mountAddresses?: readonly string[];
  readonly provisioningState?: ProvisioningState;
  readonly subnet?: string;
  readonly upgradeStatus?: CacheUpgradeStatus;
}

/** A Cache instance. */
export interface Cache {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly properties?: CacheProperties;
  readonly sku?: CacheSku;
  readonly tags?: Record<string, unknown>;
  readonly type?: string;
}

/** Result of a Cache list request. */
export interface CachesListResult {
  readonly nextLink?: string;
  readonly value?: readonly Cache[];
}

/** Display metadata of an operation. */
export interface ApiOperationDisplay {
  readonly operation?: string;
  readonly provider?: string;
  readonly resource?: string;
}

/** REST API operation description. */
export interface ApiOperation {
  readonly display?: ApiOperationDisplay;
  readonly name?: string;
}

/** Result of the operations list request. */
export interface ApiOperationListResult {
  readonly nextLink?: string;
  readonly value?: readonly ApiOperation[];
}

/** A SKU capability, such as throughput. */
export interface ResourceSkuCapabilities {
  readonly name?: string;
  readonly value?: string;
}

/** SKU location information. */
export interface ResourceSkuLocationInfo {
  readonly location?: string;
  readonly zones?: readonly string[];
}

/** A restriction preventing a SKU from being used. */
export interface Restriction {
  readonly reasonCode?: ReasonCode;
  readonly type?: string;
  readonly values?: readonly string[];
}

/** A resource SKU. */
export interface ResourceSku {
  readonly capabilities?: readonly ResourceSkuCapabilities[];
  readonly locationInfo?: readonly ResourceSkuLocationInfo[];
  readonly locations?: readonly string[];
  readonly name?: string;
  readonly resourceType?: string;
  readonly restrictions?: readonly Restriction[];
}

/** The response from the List Cache SKUs operation. */
export interface ResourceSkusResult {
  readonly nextLink?: string;
  readonly value?: readonly ResourceSku[];
}

/** A usage model. */
export interface UsageModel {
  readonly display?: { readonly description?: string };
  readonly modelName?: string;
  readonly targetType?: string;
}

/** A list of Cache usage models. */
export interface UsageModelsResult {
  readonly nextLink?: string;
  readonly value?: readonly UsageModel[];
}

/** A namespace junction. */
export interface NamespaceJunction {
  readonly namespacePath?: string;
  readonly nfsExport?: string;
  readonly targetPath?: string;
}

/** An NFSv3 mount point for use as a Storage Target. */
export interface Nfs3Target {
  readonly target?: string;
  readonly usageModel?: string;
}

/** Storage container for use as a CLFS Storage Target. */
export interface ClfsTarget {
  readonly target?: string;
}

/** Storage container for use as an Unknown Storage Target. */
export interface UnknownTarget {
  readonly unknownMap?: Record<string, string>;
}

/** Properties of a Storage Target. */
export interface StorageTargetProperties {
  readonly clfs?: ClfsTarget;
  readonly junctions?: readonly NamespaceJunction[];
  readonly nfs3?: Nfs3Target;
  readonly provisioningState?: ProvisioningState;
  readonly targetType?: StorageTargetType;
  readonly unknown?: UnknownTarget;
}

/** A storage system being cached by a Cache. */
export interface StorageTarget {
  readonly id?: string;
  readonly name?: string;
  readonly properties?: StorageTargetProperties;
  readonly type?: string;
}

/** A list of Storage Targets. */
export interface StorageTargetsResult {
  readonly nextLink?: string;
  readonly value?: readonly StorageTarget[];
}

/** An error response body. */
export interface CloudErrorBody {
  readonly code?: string;
  readonly details?: readonly CloudErrorBody[];
  readonly message?: string;
  readonly target?: string;
}

/** An error response. */
export interface CloudError {
  readonly error?: CloudErrorBody;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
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

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Options accepted by `Operations_List`. */
export interface OperationsListParams {
  apiVersion?: string;
}

/** Options accepted by subscription-wide list operations. */
export interface SubscriptionListParams {
  subscriptionId: string;
  apiVersion?: string;
}

/** Options accepted by resource-group scoped list operations. */
export interface ResourceGroupListParams {
  subscriptionId: string;
  resourceGroupName: string;
  apiVersion?: string;
}

/** Options accepted by Cache-scoped operations. */
export interface CacheParams {
  subscriptionId: string;
  resourceGroupName: string;
  cacheName: string;
  apiVersion?: string;
}

/** Options accepted by Storage Target operations. */
export interface StorageTargetParams extends CacheParams {
  storageTargetName: string;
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
const DEFAULT_API_VERSION = "2019-11-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeSegment(value: string, label: string): string {
  if (value.length === 0) {
    throw new Error(`Missing required path parameter: ${label}`);
  }
  return encodeURIComponent(value);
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

/**
 * Typed client for the Azure Storage Cache Resource Provider.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const caches = await client.cachesList({ subscriptionId: "sub" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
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

  /** Build a same-origin URL for a known endpoint path. */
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
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /providers/Microsoft.StorageCache/operations` — list RP operations. */
  async operationsList(
    params: OperationsListParams = {},
    options: RequestOptions = {}
  ): Promise<ApiOperationListResult> {
    return this.request<ApiOperationListResult>(
      "GET",
      "/providers/Microsoft.StorageCache/operations",
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.StorageCache/caches` */
  async cachesList(
    params: SubscriptionListParams,
    options: RequestOptions = {}
  ): Promise<CachesListResult> {
    return this.request<CachesListResult>(
      "GET",
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
        "/providers/Microsoft.StorageCache/caches",
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.StorageCache/skus` */
  async skusList(params: SubscriptionListParams, options: RequestOptions = {}): Promise<ResourceSkusResult> {
    return this.request<ResourceSkusResult>(
      "GET",
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
        "/providers/Microsoft.StorageCache/skus",
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.StorageCache/usageModels` */
  async usageModelsList(
    params: SubscriptionListParams,
    options: RequestOptions = {}
  ): Promise<UsageModelsResult> {
    return this.request<UsageModelsResult>(
      "GET",
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
        "/providers/Microsoft.StorageCache/usageModels",
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../resourcegroups/{resourceGroupName}/providers/Microsoft.StorageCache/caches` */
  async cachesListByResourceGroup(
    params: ResourceGroupListParams,
    options: RequestOptions = {}
  ): Promise<CachesListResult> {
    return this.request<CachesListResult>(
      "GET",
      this.cachesPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../caches/{cacheName}` — returns a Cache. */
  async cachesGet(params: CacheParams, options: RequestOptions = {}): Promise<Cache> {
    return this.request<Cache>(
      "GET",
      this.cachePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PUT .../caches/{cacheName}` — create or update a Cache. */
  async cachesCreateOrUpdate(
    params: CacheParams,
    body: Cache,
    options: RequestOptions = {}
  ): Promise<Cache> {
    return this.request<Cache>(
      "PUT",
      this.cachePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `PATCH .../caches/{cacheName}` — update a Cache instance. */
  async cachesUpdate(params: CacheParams, body: Cache, options: RequestOptions = {}): Promise<Cache> {
    return this.request<Cache>(
      "PATCH",
      this.cachePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `DELETE .../caches/{cacheName}` — schedules a Cache for deletion. */
  async cachesDelete(params: CacheParams, options: RequestOptions = {}): Promise<unknown> {
    return this.request<unknown>(
      "DELETE",
      this.cachePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `POST .../caches/{cacheName}/flush` — flush dirty data to Storage Targets. */
  async cachesFlush(params: CacheParams, options: RequestOptions = {}): Promise<unknown> {
    return this.cacheAction("flush", params, options);
  }

  /** `POST .../caches/{cacheName}/start` — transition a Stopped Cache to Active. */
  async cachesStart(params: CacheParams, options: RequestOptions = {}): Promise<unknown> {
    return this.cacheAction("start", params, options);
  }

  /** `POST .../caches/{cacheName}/stop` — transition an Active Cache to Stopped. */
  async cachesStop(params: CacheParams, options: RequestOptions = {}): Promise<unknown> {
    return this.cacheAction("stop", params, options);
  }

  /** `POST .../caches/{cacheName}/upgrade` — upgrade a Cache's firmware if available. */
  async cachesUpgradeFirmware(params: CacheParams, options: RequestOptions = {}): Promise<unknown> {
    return this.cacheAction("upgrade", params, options);
  }

  /** `GET .../caches/{cacheName}/storageTargets` */
  async storageTargetsListByCache(
    params: CacheParams,
    options: RequestOptions = {}
  ): Promise<StorageTargetsResult> {
    return this.request<StorageTargetsResult>(
      "GET",
      `${this.cachePath(params)}/storageTargets`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../storageTargets/{storageTargetName}` */
  async storageTargetsGet(
    params: StorageTargetParams,
    options: RequestOptions = {}
  ): Promise<StorageTarget> {
    return this.request<StorageTarget>(
      "GET",
      this.storageTargetPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PUT .../storageTargets/{storageTargetName}` */
  async storageTargetsCreateOrUpdate(
    params: StorageTargetParams,
    body: StorageTarget,
    options: RequestOptions = {}
  ): Promise<StorageTarget> {
    return this.request<StorageTarget>(
      "PUT",
      this.storageTargetPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `DELETE .../storageTargets/{storageTargetName}` */
  async storageTargetsDelete(
    params: StorageTargetParams,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request<unknown>(
      "DELETE",
      this.storageTargetPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  private cachesPath(params: ResourceGroupListParams): string {
    return (
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      `/resourcegroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}` +
      "/providers/Microsoft.StorageCache/caches"
    );
  }

  private cachePath(params: CacheParams): string {
    return `${this.cachesPath(params)}/${encodeSegment(params.cacheName, "cacheName")}`;
  }

  private storageTargetPath(params: StorageTargetParams): string {
    return `${this.cachePath(params)}/storageTargets/${encodeSegment(
      params.storageTargetName,
      "storageTargetName"
    )}`;
  }

  private async cacheAction(
    action: string,
    params: CacheParams,
    options: RequestOptions
  ): Promise<unknown> {
    return this.request<unknown>(
      "POST",
      `${this.cachePath(params)}/${action}`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);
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
