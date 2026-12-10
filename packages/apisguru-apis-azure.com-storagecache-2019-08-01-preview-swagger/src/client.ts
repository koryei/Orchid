/**
 * Zero-dependency TypeScript SDK for the Azure Storage Cache management API
 * (`apisguru-apis-azure.com-storagecache-2019-08-01-preview-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the Storage Cache OpenAPI document. */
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
    operationId: "Caches_Create",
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
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.StorageCache/caches/{cacheName}/storageTargets/{storageTargetName}",
    operationId: "StorageTargets_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.StorageCache/caches/{cacheName}/storageTargets/{storageTargetName}",
    operationId: "StorageTargets_Create",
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

/** An Azure Resource Manager resource envelope. */
export interface Resource {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Readonly<Record<string, string>>;
  readonly type?: string;
}

/** The object that represents an operation. */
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

/** Result of the request to list Resource Provider operations. */
export interface ApiOperationListResult {
  readonly nextLink?: string;
  readonly value?: readonly ApiOperation[];
}

/** An indication of cache health. */
export interface CacheHealth {
  readonly state?: string;
  readonly statusDescription?: string;
}

/** Properties describing the software upgrade state of the cache. */
export interface CacheUpgradeStatus {
  readonly currentFirmwareVersion?: string;
  readonly firmwareUpdateDeadline?: string;
  readonly firmwareUpdateStatus?: string;
  readonly lastFirmwareUpdate?: string;
  readonly pendingFirmwareVersion?: string;
}

/** Sku for the cache. */
export interface CacheSku {
  readonly name?: string;
}

/** User selectable and read-only properties of a cache. */
export interface CacheProperties {
  readonly cacheSizeGB?: number;
  readonly health?: CacheHealth;
  readonly mountAddresses?: readonly string[];
  readonly provisioningState?: string;
  readonly subnet?: string;
  readonly upgradeStatus?: CacheUpgradeStatus;
}

/** A cache instance. */
export interface Cache extends Resource {
  readonly properties?: CacheProperties;
  readonly sku?: CacheSku;
}

/** Result of the request to list caches. */
export interface CachesListResult {
  readonly nextLink?: string;
  readonly value?: readonly Cache[];
}

/** A namespace junction. */
export interface NamespaceJunction {
  readonly namespacePath?: string;
  readonly nfsExport?: string;
  readonly targetPath?: string;
}

/** An NFS mount point for use as a StorageTarget. */
export interface Nfs3Target {
  readonly target?: string;
  readonly usageModel?: string;
}

/** Storage container for use as a CLFS StorageTarget. */
export interface ClfsTarget {
  readonly target?: string;
}

/** Properties of an unknown type of StorageTarget. */
export type UnknownProperties = Readonly<Record<string, string>>;

/** Storage container for use as an Unknown StorageTarget. */
export interface UnknownTarget {
  readonly unknownMap?: UnknownProperties;
}

/** Properties of the storage target. */
export interface StorageTargetProperties {
  readonly clfs?: ClfsTarget;
  readonly junctions?: readonly NamespaceJunction[];
  readonly nfs3?: Nfs3Target;
  readonly provisioningState?: string;
  readonly targetType?: string;
  readonly unknown?: UnknownTarget;
}

/** A storage system being cached by a Cache. */
export interface StorageTarget extends Resource {
  readonly properties?: StorageTargetProperties;
}

/** A list of storage targets. */
export interface StorageTargetsResult {
  readonly nextLink?: string;
  readonly value?: readonly StorageTarget[];
}

/** A resource SKU capability. */
export interface ResourceSkuCapabilities {
  readonly name?: string;
  readonly value?: string;
}

/** A resource SKU location information. */
export interface ResourceSkuLocationInfo {
  readonly location?: string;
  readonly zones?: readonly string[];
}

/** The restriction because of which SKU cannot be used. */
export interface Restriction {
  readonly reasonCode?: string;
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

/** Localized information describing a usage model. */
export interface UsageModelDisplay {
  readonly description?: string;
}

/** A usage model. */
export interface UsageModel {
  readonly display?: UsageModelDisplay;
  readonly modelName?: string;
  readonly targetType?: string;
}

/** A list of cache usage models. */
export interface UsageModelsResult {
  readonly nextLink?: string;
  readonly value?: readonly UsageModel[];
}

/** Error body returned by the resource provider. */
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

/** Outcome of a long-running cache operation. */
export interface LongRunningOperationResult {
  readonly status: number;
  readonly location?: string;
  readonly retryAfter?: string;
  readonly data: unknown;
}

/** Path parameters shared by cache-scoped operations. */
export interface CacheScope {
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
  readonly cacheName: string;
}

/** Path parameters shared by storage-target-scoped operations. */
export interface StorageTargetScope extends CacheScope {
  readonly storageTargetName: string;
}

/** Constructor options for {@link StorageCacheClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2019-08-01-preview`. */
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
const DEFAULT_API_VERSION = "2019-08-01-preview";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

/** Raw response returned by the internal transport. */
interface RawResult {
  readonly status: number;
  readonly headers: Headers;
  readonly data: unknown;
}

/** Extra request settings used by the internal transport. */
interface SendOptions {
  readonly query?: Record<string, QueryValue>;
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

function encodeSegment(key: string, value: string): string {
  if (value === "." || value === "..") {
    throw new Error("Path traversal segment rejected");
  }
  const encoded = encodeURIComponent(value);
  if (encoded.length === 0) {
    throw new Error(`Missing path parameter: ${key}`);
  }
  return encoded;
}

function fillPath(template: string, params: Readonly<Record<string, string | undefined>>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, rawKey: string) => {
    const key = rawKey.trim();
    const value = params[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeSegment(key, value);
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

function toOperationResult(result: RawResult): LongRunningOperationResult {
  const location = result.headers.get("Location");
  const retryAfter = result.headers.get("Retry-After");
  return {
    status: result.status,
    ...(location === null ? {} : { location }),
    ...(retryAfter === null ? {} : { retryAfter }),
    data: result.data,
  };
}

/**
 * Typed client for the Azure Storage Cache management API.
 *
 * @example
 * const client = new StorageCacheClient({ token: process.env.AZURE_TOKEN });
 * const operations = await client.listOperations();
 */
export class StorageCacheClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.token = options.token;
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

  /** `GET /providers/Microsoft.StorageCache/operations` - list every RP operation. */
  async listOperations(options: RequestOptions = {}): Promise<ApiOperationListResult> {
    return this.send<ApiOperationListResult>("GET", "/providers/Microsoft.StorageCache/operations", {
      signal: options.signal,
    });
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.StorageCache/caches`. */
  async listCaches(subscriptionId: string, options: RequestOptions = {}): Promise<CachesListResult> {
    const path = fillPath("/subscriptions/{subscriptionId}/providers/Microsoft.StorageCache/caches", {
      subscriptionId,
    });
    return this.send<CachesListResult>("GET", path, { signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.StorageCache/skus`. */
  async listSkus(subscriptionId: string, options: RequestOptions = {}): Promise<ResourceSkusResult> {
    const path = fillPath("/subscriptions/{subscriptionId}/providers/Microsoft.StorageCache/skus", {
      subscriptionId,
    });
    return this.send<ResourceSkusResult>("GET", path, { signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.StorageCache/usageModels`. */
  async listUsageModels(subscriptionId: string, options: RequestOptions = {}): Promise<UsageModelsResult> {
    const path = fillPath("/subscriptions/{subscriptionId}/providers/Microsoft.StorageCache/usageModels", {
      subscriptionId,
    });
    return this.send<UsageModelsResult>("GET", path, { signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.StorageCache/caches`. */
  async listCachesByResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<CachesListResult> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.StorageCache/caches",
      { subscriptionId, resourceGroupName }
    );
    return this.send<CachesListResult>("GET", path, { signal: options.signal });
  }

  /** `GET .../caches/{cacheName}` - returns a cache. */
  async getCache(scope: CacheScope, options: RequestOptions = {}): Promise<Cache> {
    return this.send<Cache>("GET", this.cachePath(scope), { signal: options.signal });
  }

  /** `PUT .../caches/{cacheName}` - create/update a cache. */
  async createCache(scope: CacheScope, body: Cache, options: RequestOptions = {}): Promise<Cache> {
    return this.send<Cache>("PUT", this.cachePath(scope), { body, signal: options.signal });
  }

  /** `PATCH .../caches/{cacheName}` - update a cache. */
  async updateCache(scope: CacheScope, body: Cache, options: RequestOptions = {}): Promise<Cache> {
    return this.send<Cache>("PATCH", this.cachePath(scope), { body, signal: options.signal });
  }

  /** `DELETE .../caches/{cacheName}` - schedules a cache for deletion. */
  async deleteCache(
    scope: CacheScope,
    options: RequestOptions = {}
  ): Promise<LongRunningOperationResult> {
    const result = await this.sendRaw("DELETE", this.cachePath(scope), { signal: options.signal });
    return toOperationResult(result);
  }

  /** `POST .../caches/{cacheName}/flush` - flush dirty data to the storage targets. */
  async flushCache(
    scope: CacheScope,
    options: RequestOptions = {}
  ): Promise<LongRunningOperationResult> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.StorageCache/caches/{cacheName}/flush",
      { ...scope }
    );
    return toOperationResult(await this.sendRaw("POST", path, { signal: options.signal }));
  }

  /** `POST .../caches/{cacheName}/start` - transition a stopped cache to active. */
  async startCache(
    scope: CacheScope,
    options: RequestOptions = {}
  ): Promise<LongRunningOperationResult> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.StorageCache/caches/{cacheName}/start",
      { ...scope }
    );
    return toOperationResult(await this.sendRaw("POST", path, { signal: options.signal }));
  }

  /** `POST .../caches/{cacheName}/stop` - transition an active cache to stopped. */
  async stopCache(
    scope: CacheScope,
    options: RequestOptions = {}
  ): Promise<LongRunningOperationResult> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.StorageCache/caches/{cacheName}/stop",
      { ...scope }
    );
    return toOperationResult(await this.sendRaw("POST", path, { signal: options.signal }));
  }

  /** `POST .../caches/{cacheName}/upgrade` - upgrade the cache firmware. */
  async upgradeFirmware(
    scope: CacheScope,
    options: RequestOptions = {}
  ): Promise<LongRunningOperationResult> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.StorageCache/caches/{cacheName}/upgrade",
      { ...scope }
    );
    return toOperationResult(await this.sendRaw("POST", path, { signal: options.signal }));
  }

  /** `GET .../caches/{cacheName}/storageTargets`. */
  async listStorageTargets(
    scope: CacheScope,
    options: RequestOptions = {}
  ): Promise<StorageTargetsResult> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.StorageCache/caches/{cacheName}/storageTargets",
      { ...scope }
    );
    return this.send<StorageTargetsResult>("GET", path, { signal: options.signal });
  }

  /** `GET .../storageTargets/{storageTargetName}`. */
  async getStorageTarget(scope: StorageTargetScope, options: RequestOptions = {}): Promise<StorageTarget> {
    return this.send<StorageTarget>("GET", this.storageTargetPath(scope), { signal: options.signal });
  }

  /** `PUT .../storageTargets/{storageTargetName}` - create/update a storage target. */
  async createStorageTarget(
    scope: StorageTargetScope,
    body: StorageTarget,
    options: RequestOptions = {}
  ): Promise<StorageTarget> {
    return this.send<StorageTarget>("PUT", this.storageTargetPath(scope), { body, signal: options.signal });
  }

  /** `PATCH .../storageTargets/{storageTargetName}` - update a storage target. */
  async updateStorageTarget(
    scope: StorageTargetScope,
    body: StorageTarget,
    options: RequestOptions = {}
  ): Promise<StorageTarget> {
    return this.send<StorageTarget>("PATCH", this.storageTargetPath(scope), { body, signal: options.signal });
  }

  /** `DELETE .../storageTargets/{storageTargetName}`. */
  async deleteStorageTarget(
    scope: StorageTargetScope,
    options: RequestOptions = {}
  ): Promise<LongRunningOperationResult> {
    const result = await this.sendRaw("DELETE", this.storageTargetPath(scope), { signal: options.signal });
    return toOperationResult(result);
  }

  private cachePath(scope: CacheScope): string {
    return fillPath(
      "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.StorageCache/caches/{cacheName}",
      { ...scope }
    );
  }

  private storageTargetPath(scope: StorageTargetScope): string {
    return fillPath(
      "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.StorageCache/caches/{cacheName}/storageTargets/{storageTargetName}",
      { ...scope }
    );
  }

  private async send<T>(method: string, path: string, options: SendOptions): Promise<T> {
    const result = await this.sendRaw(method, path, options);
    return result.data as T;
  }

  private async sendRaw(method: string, path: string, options: SendOptions): Promise<RawResult> {
    const url = this.buildUrl(path, { ...options.query, "api-version": this.apiVersion });
    const bodyText = options.body === undefined ? undefined : JSON.stringify(options.body);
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
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return { status: response.status, headers: response.headers, data: parsed };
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

/** Convenience factory mirroring `new StorageCacheClient(options)`. */
export function createClient(options: ClientOptions = {}): StorageCacheClient {
  return new StorageCacheClient(options);
}
