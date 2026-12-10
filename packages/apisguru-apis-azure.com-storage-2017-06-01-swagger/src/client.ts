/**
 * Zero-dependency TypeScript SDK for the Azure Storage Management API
 * (`apisguru-apis-azure.com-storage-2017-06-01-swagger`).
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
  { method: "GET", path: "/providers/Microsoft.Storage/operations", operationId: "Operations_List" },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Storage/checkNameAvailability",
    operationId: "StorageAccounts_CheckNameAvailability",
  },
  { method: "GET", path: "/subscriptions/{subscriptionId}/providers/Microsoft.Storage/skus", operationId: "Skus_List" },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Storage/storageAccounts",
    operationId: "StorageAccounts_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Storage/usages",
    operationId: "Usage_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts",
    operationId: "StorageAccounts_ListByResourceGroup",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}",
    operationId: "StorageAccounts_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}",
    operationId: "StorageAccounts_GetProperties",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}",
    operationId: "StorageAccounts_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}",
    operationId: "StorageAccounts_Create",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}/ListAccountSas",
    operationId: "StorageAccounts_ListAccountSAS",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}/ListServiceSas",
    operationId: "StorageAccounts_ListServiceSAS",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}/listKeys",
    operationId: "StorageAccounts_ListKeys",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}/regenerateKey",
    operationId: "StorageAccounts_RegenerateKey",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** JSON object with unknown members. */
export type JsonObject = Record<string, unknown>;

/** A storage operation description (`GET /providers/Microsoft.Storage/operations`). */
export interface Operation {
  readonly name?: string;
  readonly display?: { operation?: string; provider?: string; resource?: string };
  readonly origin?: string;
  readonly properties?: JsonObject;
}

/** Result of the operations listing. */
export interface OperationListResult {
  readonly value?: readonly Operation[];
}

/** Body of the name-availability check. */
export interface StorageAccountCheckNameAvailabilityParameters {
  readonly name: string;
  readonly type: "Microsoft.Storage/storageAccounts";
}

/** Result of the name-availability check. */
export interface CheckNameAvailabilityResult {
  readonly nameAvailable?: boolean;
  readonly reason?: string;
  readonly message?: string;
}

/** A storage SKU. */
export interface Sku {
  readonly name: string;
  readonly tier?: string;
  readonly kind?: string;
  readonly locations?: readonly string[];
  readonly resourceType?: string;
  readonly capabilities?: readonly { name?: string; value?: string }[];
  readonly restrictions?: readonly JsonObject[];
}

/** Result of the SKU listing. */
export interface StorageSkuListResult {
  readonly value?: readonly Sku[];
}

/** A storage account resource. */
export interface StorageAccount {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly location?: string;
  readonly kind?: string;
  readonly tags?: Record<string, string>;
  readonly sku?: Sku;
  readonly identity?: JsonObject;
  readonly properties?: JsonObject;
}

/** Result of a storage account listing. */
export interface StorageAccountListResult {
  readonly value?: readonly StorageAccount[];
}

/** One usage metric of the subscription. */
export interface Usage {
  readonly currentValue?: number;
  readonly limit?: number;
  readonly unit?: string;
  readonly name?: { value?: string; localizedValue?: string };
}

/** Result of the usage listing. */
export interface UsageListResult {
  readonly value?: readonly Usage[];
}

/** An access key of a storage account. */
export interface StorageAccountKey {
  readonly keyName?: string;
  readonly permissions?: string;
  readonly value?: string;
}

/** Result of `listKeys` / `regenerateKey`. */
export interface StorageAccountListKeysResult {
  readonly keys?: readonly StorageAccountKey[];
}

/** Body of the regenerate-key operation. */
export interface StorageAccountRegenerateKeyParameters {
  readonly keyName: string;
}

/** Parameters for the account SAS operation. */
export interface AccountSasParameters {
  readonly signedServices: string;
  readonly signedResourceTypes: string;
  readonly signedPermission: string;
  readonly signedExpiry: string;
  readonly signedStart?: string;
  readonly signedIp?: string;
  readonly signedProtocol?: string;
  readonly keyToSign?: string;
}

/** Result of the account SAS operation. */
export interface ListAccountSasResponse {
  readonly accountSasToken?: string;
}

/** Parameters for the service SAS operation. */
export interface ServiceSasParameters {
  readonly canonicalizedResource: string;
  readonly signedResource: string;
  readonly signedExpiry?: string;
  readonly signedStart?: string;
  readonly signedPermission?: string;
  readonly signedIp?: string;
  readonly signedProtocol?: string;
  readonly signedIdentifier?: string;
  readonly keyToSign?: string;
  readonly rscc?: string;
  readonly rscd?: string;
  readonly rsce?: string;
  readonly rscl?: string;
  readonly rsct?: string;
  readonly startPk?: string;
  readonly endPk?: string;
  readonly startRk?: string;
  readonly endRk?: string;
}

/** Result of the service SAS operation. */
export interface ListServiceSasResponse {
  readonly serviceSasToken?: string;
}

/** Body of the storage account create operation. */
export interface StorageAccountCreateParameters {
  readonly sku: Sku;
  readonly kind: "Storage" | "BlobStorage";
  readonly location: string;
  readonly tags?: Record<string, string>;
  readonly identity?: JsonObject;
  readonly properties?: JsonObject;
}

/** Body of the storage account update operation. */
export interface StorageAccountUpdateParameters {
  readonly sku?: Sku;
  readonly tags?: Record<string, string>;
  readonly identity?: JsonObject;
  readonly properties?: JsonObject;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Azure subscription identifier used by every subscription-scoped operation. */
  subscriptionId?: string;
  /** Azure AD bearer token sent as `Authorization: Bearer <token>`. */
  accessToken?: string;
  /** `api-version` query value (default `2017-06-01`). */
  apiVersion?: string;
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

/** Path parameters shared by every account-scoped operation. */
export interface AccountPathParams {
  subscriptionId?: string;
  resourceGroupName: string;
  accountName: string;
}

/** Path parameters shared by every subscription-scoped operation. */
export interface SubscriptionPathParams {
  subscriptionId?: string;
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
const DEFAULT_API_VERSION = "2017-06-01";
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

function requireValue(value: string | undefined, name: string): string {
  if (value === undefined || value.length === 0) {
    throw new Error(`Missing required value: ${name}`);
  }
  return value;
}

/**
 * Typed client for the Azure Storage Management API.
 *
 * @example
 * const client = new OrchidClient({ subscriptionId, accessToken });
 * const accounts = await client.storageAccountsList();
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly subscriptionId: string | undefined;
  private readonly accessToken: string | undefined;
  private readonly apiVersion: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.subscriptionId = options.subscriptionId;
    this.accessToken = options.accessToken;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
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

  /** `GET /providers/Microsoft.Storage/operations` — available REST operations. */
  operationsList(options: RequestOptions = {}): Promise<OperationListResult> {
    return this.request("GET", "/providers/Microsoft.Storage/operations", {}, undefined, options);
  }

  /** `POST .../checkNameAvailability` — validate a storage account name. */
  storageAccountsCheckNameAvailability(
    body: StorageAccountCheckNameAvailabilityParameters,
    params: SubscriptionPathParams = {},
    options: RequestOptions = {}
  ): Promise<CheckNameAvailabilityResult> {
    return this.request(
      "POST",
      `/subscriptions/${encodeURIComponent(this.sub(params.subscriptionId))}/providers/Microsoft.Storage/checkNameAvailability`,
      {},
      body,
      options
    );
  }

  /** `GET .../skus` — SKUs supported by Microsoft.Storage. */
  skusList(params: SubscriptionPathParams = {}, options: RequestOptions = {}): Promise<StorageSkuListResult> {
    return this.request(
      "GET",
      `/subscriptions/${encodeURIComponent(this.sub(params.subscriptionId))}/providers/Microsoft.Storage/skus`,
      {},
      undefined,
      options
    );
  }

  /** `GET .../storageAccounts` — every storage account of the subscription. */
  storageAccountsList(
    params: SubscriptionPathParams = {},
    options: RequestOptions = {}
  ): Promise<StorageAccountListResult> {
    return this.request(
      "GET",
      `/subscriptions/${encodeURIComponent(this.sub(params.subscriptionId))}/providers/Microsoft.Storage/storageAccounts`,
      {},
      undefined,
      options
    );
  }

  /** `GET .../usages` — usage count and limit of the subscription. */
  usageList(params: SubscriptionPathParams = {}, options: RequestOptions = {}): Promise<UsageListResult> {
    return this.request(
      "GET",
      `/subscriptions/${encodeURIComponent(this.sub(params.subscriptionId))}/providers/Microsoft.Storage/usages`,
      {},
      undefined,
      options
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/storageAccounts` — accounts of a resource group. */
  storageAccountsListByResourceGroup(
    params: SubscriptionPathParams & { resourceGroupName: string },
    options: RequestOptions = {}
  ): Promise<StorageAccountListResult> {
    return this.request(
      "GET",
      this.accountCollectionPath(this.sub(params.subscriptionId), params.resourceGroupName),
      {},
      undefined,
      options
    );
  }

  /** `DELETE .../storageAccounts/{accountName}` — delete a storage account. */
  storageAccountsDelete(params: AccountPathParams, options: RequestOptions = {}): Promise<void> {
    return this.request(
      "DELETE",
      this.accountPath(params),
      {},
      undefined,
      options
    );
  }

  /** `GET .../storageAccounts/{accountName}` — storage account properties. */
  storageAccountsGetProperties(params: AccountPathParams, options: RequestOptions = {}): Promise<StorageAccount> {
    return this.request("GET", this.accountPath(params), {}, undefined, options);
  }

  /** `PATCH .../storageAccounts/{accountName}` — update SKU, encryption, tier or tags. */
  storageAccountsUpdate(
    params: AccountPathParams,
    body: StorageAccountUpdateParameters,
    options: RequestOptions = {}
  ): Promise<StorageAccount> {
    return this.request("PATCH", this.accountPath(params), {}, body, options);
  }

  /** `PUT .../storageAccounts/{accountName}` — create or update a storage account. */
  storageAccountsCreate(
    params: AccountPathParams,
    body: StorageAccountCreateParameters,
    options: RequestOptions = {}
  ): Promise<StorageAccount> {
    return this.request("PUT", this.accountPath(params), {}, body, options);
  }

  /** `POST .../storageAccounts/{accountName}/ListAccountSas` — account SAS credentials. */
  storageAccountsListAccountSAS(
    params: AccountPathParams,
    body: AccountSasParameters,
    options: RequestOptions = {}
  ): Promise<ListAccountSasResponse> {
    return this.request("POST", `${this.accountPath(params)}/ListAccountSas`, {}, body, options);
  }

  /** `POST .../storageAccounts/{accountName}/ListServiceSas` — service SAS credentials. */
  storageAccountsListServiceSAS(
    params: AccountPathParams,
    body: ServiceSasParameters,
    options: RequestOptions = {}
  ): Promise<ListServiceSasResponse> {
    return this.request("POST", `${this.accountPath(params)}/ListServiceSas`, {}, body, options);
  }

  /** `POST .../storageAccounts/{accountName}/listKeys` — access keys of the account. */
  storageAccountsListKeys(
    params: AccountPathParams,
    options: RequestOptions = {}
  ): Promise<StorageAccountListKeysResult> {
    return this.request("POST", `${this.accountPath(params)}/listKeys`, {}, undefined, options);
  }

  /** `POST .../storageAccounts/{accountName}/regenerateKey` — regenerate one access key. */
  storageAccountsRegenerateKey(
    params: AccountPathParams,
    body: StorageAccountRegenerateKeyParameters,
    options: RequestOptions = {}
  ): Promise<StorageAccountListKeysResult> {
    return this.request("POST", `${this.accountPath(params)}/regenerateKey`, {}, body, options);
  }

  private sub(override: string | undefined): string {
    return requireValue(override ?? this.subscriptionId, "subscriptionId");
  }

  private accountCollectionPath(subscriptionId: string, resourceGroupName: string): string {
    const group = encodeURIComponent(requireValue(resourceGroupName, "resourceGroupName"));
    return `/subscriptions/${encodeURIComponent(subscriptionId)}/resourceGroups/${group}/providers/Microsoft.Storage/storageAccounts`;
  }

  private accountPath(params: AccountPathParams): string {
    const account = encodeURIComponent(requireValue(params.accountName, "accountName"));
    return `${this.accountCollectionPath(this.sub(params.subscriptionId), params.resourceGroupName)}/${account}`;
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, { ...query, "api-version": this.apiVersion });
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
          if (error.status >= 400 && error.status < 500 && error.status !== 429) {
            throw error;
          }
          lastError = error;
          if (attempt < this.maxRetries) {
            await sleep(this.baseDelayMs * (attempt + 1));
            continue;
          }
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
