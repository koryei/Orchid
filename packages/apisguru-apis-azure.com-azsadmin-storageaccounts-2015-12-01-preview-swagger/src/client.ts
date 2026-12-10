/**
 * Zero-dependency TypeScript SDK for the Azure Admin Storage Management
 * storage accounts API
 * (`apisguru-apis-azure.com-azsadmin-storageaccounts-2015-12-01-preview-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const ACCOUNTS_PATH =
  "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Storage.Admin/farms/{farmId}/storageaccounts";
const ACCOUNT_PATH = `${ACCOUNTS_PATH}/{accountId}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: ACCOUNTS_PATH, operationId: "StorageAccounts_List" },
  { method: "GET", path: ACCOUNT_PATH, operationId: "StorageAccounts_Get" },
  { method: "POST", path: ACCOUNT_PATH, operationId: "StorageAccounts_Undelete" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Status of the primary storage location. */
export type LocationStatus = "Available" | "Unavailable";

/** Storage account state. */
export type StorageAccountState = "Creating" | "Succeeded" | "Suspended";

/** State of the storage account in WAC. */
export type StorageAccountStatus = "Active" | "Deleted" | "OutOfRetentionPeriod" | "Recycled";

/** Storage account type. */
export type StorageAccountType =
  | "Standard_LRS"
  | "Standard_GRS"
  | "Standard_ZRS"
  | "Standard_RAGRS"
  | "Premium_LRS";

/** Permissions of the storage account in WAC. */
export type WacAccountPermissions = "Empty" | "None" | "Read" | "Delete" | "Write" | "Full";

/** Current operation performed on the storage account. */
export type StorageAccountOperation = "None" | "Create" | "Update" | "Suspend" | "Delete" | "Undelete";

/** Internal state of the storage account in WAC. */
export type WacAccountStates = "None" | "Active" | "Deleted" | "AboveQuota" | "Suspended" | "All";

/** Base resource shape shared by storage accounts. */
export interface ResourceBase {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Readonly<Record<string, string>>;
  readonly type?: string;
}

/** Properties of a storage account. */
export interface StorageAccountProperties {
  readonly accountId?: string;
  readonly accountStatus?: StorageAccountStatus;
  readonly accountType?: StorageAccountType;
  readonly acquisitionOperationCount?: number;
  readonly alternateName?: string;
  readonly creationTime?: string;
  readonly currentOperation?: StorageAccountOperation;
  readonly customDomain?: string;
  readonly deletedTime?: string;
  readonly permissions?: WacAccountPermissions;
  readonly primaryEndpoints?: Readonly<Record<string, string>>;
  readonly primaryLocation?: string;
  readonly provisioningState?: StorageAccountState;
  readonly recoveredTime?: string;
  readonly recycledTime?: string;
  readonly resourceAdminApiVersion?: string;
  readonly statusOfPrimary?: LocationStatus;
  readonly tenantResourceGroupName?: string;
  readonly tenantStorageAccountName?: string;
  readonly tenantSubscriptionId?: string;
  readonly tenantViewId?: string;
  readonly wacInternalState?: WacAccountStates;
}

/** Storage account resource. */
export interface StorageAccount extends ResourceBase {
  readonly properties?: StorageAccountProperties;
}

/** Pageable list of storage accounts. */
export interface StorageAccountList {
  readonly nextLink?: string;
  readonly value?: readonly StorageAccount[];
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

/** Path parameters shared by every storage-account operation. */
export interface StorageAccountScopeParams {
  subscriptionId: string;
  resourceGroupName: string;
  farmId: string;
  apiVersion?: string;
}

/** Parameters accepted by `StorageAccounts_List`. */
export interface StorageAccountsListParams extends StorageAccountScopeParams {
  /** Switch for whether summary or detailed information is returned. */
  summary: boolean;
}

/** Parameters accepted by `StorageAccounts_Get` and `StorageAccounts_Undelete`. */
export interface StorageAccountParams extends StorageAccountScopeParams {
  accountId: string;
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
const DEFAULT_API_VERSION = "2015-12-01-preview";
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
 * Typed client for the Azure Admin Storage Management storage accounts API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const accounts = await client.storageAccountsList({
 *   subscriptionId: "9ad61516-995c-4873-a21f-7e44904f0ed2",
 *   resourceGroupName: "System.local",
 *   farmId: "3cf03497-c44a-4e51-a56f-3987d88c70af",
 *   summary: false,
 * });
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

  /** Path of the storage accounts collection. */
  private accountsPath(params: StorageAccountScopeParams): string {
    return (
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      `/resourcegroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}` +
      `/providers/Microsoft.Storage.Admin/farms/${encodeSegment(params.farmId, "farmId")}` +
      "/storageaccounts"
    );
  }

  /** Path of a single storage account. */
  private accountPath(params: StorageAccountParams): string {
    return `${this.accountsPath(params)}/${encodeSegment(params.accountId, "accountId")}`;
  }

  /** `GET .../storageaccounts` — returns a list of storage accounts. */
  async storageAccountsList(
    params: StorageAccountsListParams,
    options: RequestOptions = {}
  ): Promise<StorageAccountList> {
    const path = this.accountsPath(params);
    return this.request<StorageAccountList>(
      "GET",
      path,
      { summary: params.summary, "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../storageaccounts/{accountId}` — returns the requested storage account. */
  async storageAccountsGet(
    params: StorageAccountParams,
    options: RequestOptions = {}
  ): Promise<StorageAccount> {
    const path = this.accountPath(params);
    return this.request<StorageAccount>(
      "GET",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `POST .../storageaccounts/{accountId}` — undeletes a deleted storage account. */
  async storageAccountsUndelete(
    params: StorageAccountParams,
    options: RequestOptions = {}
  ): Promise<unknown> {
    const path = this.accountPath(params);
    return this.request<unknown>(
      "POST",
      path,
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
