/**
 * Zero-dependency TypeScript SDK for the Azure Stack Admin Storage Management
 * API (`apisguru-apis-azure.com-azsadmin-storageaccounts-2019-08-08-preview-swagger`).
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
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Storage.Admin/locations/{location}/reclaimStorageCapacity",
    operationId: "StorageAccounts_ReclaimStorageCapacity",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Storage.Admin/locations/{location}/storageaccounts",
    operationId: "StorageAccounts_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Storage.Admin/locations/{location}/storageaccounts/{accountId}",
    operationId: "StorageAccounts_Get",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Storage.Admin/locations/{location}/storageaccounts/{accountId}/undelete",
    operationId: "StorageAccounts_Undelete",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Error payload returned by the service for failed requests. */
export interface ErrorResponse {
  readonly code?: string;
  readonly message?: string;
  readonly target?: string;
  readonly details?: readonly string[];
}

/** Primary endpoints (blob/queue/table URLs) of a storage account. */
export type StorageAccountEndpoints = Readonly<Record<string, string>>;

/** Storage encryption setting for one service. */
export interface StorageEncryptionSetting {
  readonly enabled?: boolean;
  readonly lastEnabledTime?: string;
}

/** Encryption services configuration. */
export interface StorageEncryptionServices {
  readonly blob?: StorageEncryptionSetting;
  readonly queue?: StorageEncryptionSetting;
  readonly table?: StorageEncryptionSetting;
}

/** Storage encryption configuration. */
export interface StorageEncryption {
  readonly keySource?: "Microsoft.Storage";
  readonly services?: StorageEncryptionServices;
}

/** Properties of a storage account. */
export interface StorageAccountProperties {
  readonly accessTier?: "Hot" | "Cool";
  readonly accountId?: string;
  readonly accountStatus?: "Active" | "Deleted";
  readonly accountType?: "Standard_LRS" | "Standard_GRS" | "Standard_ZRS" | "Standard_RAGRS" | "Premium_LRS";
  readonly creationTime?: string;
  readonly deletedTime?: string;
  readonly encryption?: StorageEncryption;
  readonly faultDomain?: string;
  readonly healthState?: "Healthy" | "Suspended" | "OverQuota" | "SuspendedAndOverQuota";
  readonly primaryEndpoints?: StorageAccountEndpoints;
  readonly primaryLocation?: string;
  readonly provisioningState?: "Creating" | "Succeeded";
  readonly statusOfPrimary?: "Available" | "Unavailable";
  readonly supportsHttpsTrafficOnly?: boolean;
  readonly tenantResourceGroupName?: string;
  readonly tenantStorageAccountName?: string;
  readonly tenantSubscriptionId?: string;
  readonly tenantViewId?: string;
}

/** A storage account resource. */
export interface StorageAccount {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly type?: string;
  readonly kind?: "Storage" | "StorageV2" | "BlobStorage";
  readonly properties?: StorageAccountProperties;
  readonly tags?: Readonly<Record<string, string>>;
}

/** Pageable list of storage accounts. */
export interface StorageAccountList {
  readonly "@odata.nextLink"?: string;
  readonly value?: readonly StorageAccount[];
}

/** Result of an undelete storage account operation. */
export interface UndeleteStorageAccount {
  readonly accountId?: string;
  readonly newAccountName?: string;
}

/** Path parameters shared by every operation. */
export interface SubscriptionLocationParams {
  readonly subscriptionId: string;
  readonly location: string;
}

/** Parameters for the storage account scoped operations. */
export interface StorageAccountParams extends SubscriptionLocationParams {
  readonly accountId: string;
}

/** Optional filter/summary switches of the list operation. */
export interface ListStorageAccountsParams extends SubscriptionLocationParams {
  readonly filter?: string;
  readonly summary?: boolean;
}

/** Parameters of the undelete operation. */
export interface UndeleteParams extends StorageAccountParams {
  readonly newAccountName?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** REST API version, defaults to `2019-08-08-preview`. */
  apiVersion?: string;
  /** Bearer token sent as the `Authorization` header. */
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

const DEFAULT_BASE_URL = "https://adminmanagement.local.azurestack.external";
const DEFAULT_API_VERSION = "2019-08-08-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeSegment(value: string): string {
  if (value.length === 0) {
    throw new Error("Path parameter must not be empty");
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

function setQuery(url: URL, query: Record<string, QueryValue>): void {
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null && value !== "") {
      url.searchParams.set(key, String(value));
    }
  }
}

/**
 * Typed client for the Azure Stack Admin Storage Management API.
 *
 * @example
 * const client = new OrchidClient({ token: process.env.AZURE_TOKEN });
 * const accounts = await client.listStorageAccounts({ subscriptionId: "sub", location: "local" });
 */
export class OrchidClient {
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
    setQuery(url, query ?? {});
    return url;
  }

  /** `POST .../reclaimStorageCapacity` — reclaim capacity of deleted objects. */
  async reclaimStorageCapacity(
    params: SubscriptionLocationParams,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = `/subscriptions/${encodeSegment(params.subscriptionId)}/providers/Microsoft.Storage.Admin/locations/${encodeSegment(params.location)}/reclaimStorageCapacity`;
    await this.request("POST", path, { "api-version": this.apiVersion }, options);
  }

  /** `GET .../storageaccounts` — list storage accounts. */
  async listStorageAccounts(
    params: ListStorageAccountsParams,
    options: RequestOptions = {}
  ): Promise<StorageAccountList> {
    const path = `/subscriptions/${encodeSegment(params.subscriptionId)}/providers/Microsoft.Storage.Admin/locations/${encodeSegment(params.location)}/storageaccounts`;
    return this.request<StorageAccountList>(
      "GET",
      path,
      { "api-version": this.apiVersion, $filter: params.filter, summary: params.summary },
      options
    );
  }

  /** `GET .../storageaccounts/{accountId}` — get one storage account. */
  async getStorageAccount(
    params: StorageAccountParams,
    options: RequestOptions = {}
  ): Promise<StorageAccount> {
    const path = `/subscriptions/${encodeSegment(params.subscriptionId)}/providers/Microsoft.Storage.Admin/locations/${encodeSegment(params.location)}/storageaccounts/${encodeSegment(params.accountId)}`;
    return this.request<StorageAccount>("GET", path, { "api-version": this.apiVersion }, options);
  }

  /** `POST .../storageaccounts/{accountId}/undelete` — undelete a deleted account. */
  async undeleteStorageAccount(
    params: UndeleteParams,
    options: RequestOptions = {}
  ): Promise<UndeleteStorageAccount | undefined> {
    const path = `/subscriptions/${encodeSegment(params.subscriptionId)}/providers/Microsoft.Storage.Admin/locations/${encodeSegment(params.location)}/storageaccounts/${encodeSegment(params.accountId)}/undelete`;
    return this.request<UndeleteStorageAccount | undefined>(
      "POST",
      path,
      { "api-version": this.apiVersion, newAccountName: params.newAccountName },
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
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
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
        }

        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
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
