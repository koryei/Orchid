/**
 * Zero-dependency TypeScript SDK for the Azure Data Lake Analytics account
 * management API (`apisguru-apis-azure.com-datalake-analytics-account-2015-10-01-preview-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const ACCOUNTS_COLLECTION =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataLakeAnalytics/accounts";
const ACCOUNT_BY_NAME = `${ACCOUNTS_COLLECTION}/{name}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.DataLakeAnalytics/accounts",
    operationId: "Account_List",
  },
  {
    method: "GET",
    path: ACCOUNTS_COLLECTION,
    operationId: "Account_ListByResourceGroup",
  },
  {
    method: "DELETE",
    path: `${ACCOUNTS_COLLECTION}/{accountName}`,
    operationId: "Account_Delete",
  },
  {
    method: "GET",
    path: `${ACCOUNTS_COLLECTION}/{accountName}`,
    operationId: "Account_Get",
  },
  {
    method: "GET",
    path: `${ACCOUNTS_COLLECTION}/{accountName}/DataLakeStoreAccounts/`,
    operationId: "Account_ListDataLakeStoreAccounts",
  },
  {
    method: "DELETE",
    path: `${ACCOUNTS_COLLECTION}/{accountName}/DataLakeStoreAccounts/{dataLakeStoreAccountName}`,
    operationId: "Account_DeleteDataLakeStoreAccount",
  },
  {
    method: "GET",
    path: `${ACCOUNTS_COLLECTION}/{accountName}/DataLakeStoreAccounts/{dataLakeStoreAccountName}`,
    operationId: "Account_GetDataLakeStoreAccount",
  },
  {
    method: "PUT",
    path: `${ACCOUNTS_COLLECTION}/{accountName}/DataLakeStoreAccounts/{dataLakeStoreAccountName}`,
    operationId: "Account_AddDataLakeStoreAccount",
  },
  {
    method: "GET",
    path: `${ACCOUNTS_COLLECTION}/{accountName}/StorageAccounts/`,
    operationId: "Account_ListStorageAccounts",
  },
  {
    method: "DELETE",
    path: `${ACCOUNTS_COLLECTION}/{accountName}/StorageAccounts/{storageAccountName}`,
    operationId: "Account_DeleteStorageAccount",
  },
  {
    method: "GET",
    path: `${ACCOUNTS_COLLECTION}/{accountName}/StorageAccounts/{storageAccountName}`,
    operationId: "Account_GetStorageAccount",
  },
  {
    method: "PATCH",
    path: `${ACCOUNTS_COLLECTION}/{accountName}/StorageAccounts/{storageAccountName}`,
    operationId: "Account_UpdateStorageAccount",
  },
  {
    method: "PUT",
    path: `${ACCOUNTS_COLLECTION}/{accountName}/StorageAccounts/{storageAccountName}`,
    operationId: "Account_AddStorageAccount",
  },
  {
    method: "GET",
    path: `${ACCOUNTS_COLLECTION}/{accountName}/StorageAccounts/{storageAccountName}/Containers`,
    operationId: "Account_ListStorageContainers",
  },
  {
    method: "GET",
    path: `${ACCOUNTS_COLLECTION}/{accountName}/StorageAccounts/{storageAccountName}/Containers/{containerName}`,
    operationId: "Account_GetStorageContainer",
  },
  {
    method: "POST",
    path: `${ACCOUNTS_COLLECTION}/{accountName}/StorageAccounts/{storageAccountName}/Containers/{containerName}/listSasTokens`,
    operationId: "Account_ListSasTokens",
  },
  {
    method: "PATCH",
    path: ACCOUNT_BY_NAME,
    operationId: "Account_Update",
  },
  {
    method: "PUT",
    path: ACCOUNT_BY_NAME,
    operationId: "Account_Create",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number | boolean;

/** Optional OData query parameters shared by the collection operations. */
export interface CollectionQuery {
  readonly $filter?: string;
  readonly $top?: number;
  readonly $skip?: number;
  readonly $expand?: string;
  readonly $select?: string;
  readonly $orderby?: string;
  readonly $count?: boolean;
  readonly $search?: string;
  readonly $format?: string;
}

/** The provisioning status of a Data Lake Analytics account. */
export type DataLakeAnalyticsAccountStatus =
  | "Failed"
  | "Creating"
  | "Running"
  | "Succeeded"
  | "Patching"
  | "Suspending"
  | "Resuming"
  | "Deleting"
  | "Deleted";

/** The state of a Data Lake Analytics account. */
export type DataLakeAnalyticsAccountState = "active" | "suspended";

/** Data Lake Store account properties information. */
export interface DataLakeStoreAccountInfoProperties {
  readonly suffix?: string;
}

/** Data Lake Store account information. */
export interface DataLakeStoreAccountInfo {
  readonly name: string;
  readonly properties?: DataLakeStoreAccountInfoProperties;
}

/** Azure Storage account properties information. */
export interface StorageAccountProperties {
  readonly accessKey: string;
  readonly suffix?: string;
}

/** Azure Storage account information. */
export interface StorageAccountInfo {
  readonly name: string;
  readonly properties: StorageAccountProperties;
}

/** The account specific properties of a Data Lake Analytics account. */
export interface DataLakeAnalyticsAccountProperties {
  readonly creationTime?: string;
  readonly dataLakeStoreAccounts?: readonly DataLakeStoreAccountInfo[];
  readonly defaultDataLakeStoreAccount?: string;
  readonly endpoint?: string;
  readonly lastModifiedTime?: string;
  readonly maxDegreeOfParallelism?: number;
  readonly maxJobCount?: number;
  readonly provisioningState?: DataLakeAnalyticsAccountStatus;
  readonly state?: DataLakeAnalyticsAccountState;
  readonly storageAccounts?: readonly StorageAccountInfo[];
}

/** A Data Lake Analytics account object. */
export interface DataLakeAnalyticsAccount {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly properties?: DataLakeAnalyticsAccountProperties;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** Data Lake Analytics account list information. */
export interface DataLakeAnalyticsAccountListResult {
  readonly nextLink?: string;
  readonly value?: readonly DataLakeAnalyticsAccount[];
}

/** Data Lake account list information (Data Lake Store accounts). */
export interface DataLakeAnalyticsAccountListDataLakeStoreResult {
  readonly count?: number;
  readonly nextLink?: string;
  readonly value?: readonly DataLakeStoreAccountInfo[];
}

/** Azure Storage Account list information. */
export interface DataLakeAnalyticsAccountListStorageAccountsResult {
  readonly count?: number;
  readonly nextLink?: string;
  readonly value?: readonly StorageAccountInfo[];
}

/** Azure Storage blob container properties information. */
export interface BlobContainerProperties {
  readonly lastModifiedTime?: string;
}

/** Azure Storage blob container information. */
export interface BlobContainer {
  readonly id?: string;
  readonly name?: string;
  readonly properties?: BlobContainerProperties;
  readonly type?: string;
}

/** The list of blob containers associated with a storage account. */
export interface ListBlobContainersResult {
  readonly nextLink?: string;
  readonly value?: readonly BlobContainer[];
}

/** SAS token information. */
export interface SasTokenInfo {
  readonly accessToken?: string;
}

/** The SAS response for a storage account and container combination. */
export interface ListSasTokensResult {
  readonly nextLink?: string;
  readonly value?: readonly SasTokenInfo[];
}

/** Additional Data Lake Store parameters. */
export interface AddDataLakeStoreParameters {
  readonly properties: DataLakeStoreAccountInfoProperties;
}

/** Additional Azure Storage account parameters. */
export interface AddStorageAccountParameters {
  readonly properties: StorageAccountProperties;
}

/** Generic resource error details information. */
export interface ErrorDetails {
  readonly code?: string;
  readonly message?: string;
  readonly target?: string;
}

/** Generic resource inner error information. */
export interface InnerError {
  readonly context?: string;
  readonly trace?: string;
}

/** Generic resource error information. */
export interface Error {
  readonly code?: string;
  readonly details?: readonly ErrorDetails[];
  readonly innerError?: InnerError;
  readonly message?: string;
  readonly target?: string;
}

/** The status of an asynchronous Azure operation. */
export type OperationStatus = "InProgress" | "Succeeded" | "Failed";

/** The response body of an asynchronous operation status request. */
export interface AzureAsyncOperationResult {
  readonly error?: Error;
  readonly status?: OperationStatus;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter value. */
  apiVersion?: string;
  /** Bearer token sent in the `Authorization` header. */
  accessToken?: string | (() => string | Promise<string>);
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
  readonly apiVersion?: string;
}

/** Parameters identifying one Data Lake Analytics account. */
export interface AccountParams {
  readonly resourceGroupName: string;
  readonly accountName: string;
}

/** Parameters identifying one linked Data Lake Store account. */
export interface DataLakeStoreAccountParams extends AccountParams {
  readonly dataLakeStoreAccountName: string;
}

/** Parameters identifying one linked Azure Storage account. */
export interface StorageAccountParams extends AccountParams {
  readonly storageAccountName: string;
}

/** Parameters identifying one Azure Storage blob container. */
export interface StorageContainerParams extends StorageAccountParams {
  readonly containerName: string;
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
const DEFAULT_API_VERSION = "2015-10-01-preview";
const STORE_PATH = `${ACCOUNTS_COLLECTION}/{accountName}/DataLakeStoreAccounts/{dataLakeStoreAccountName}`;
const STORAGE_PATH = `${ACCOUNTS_COLLECTION}/{accountName}/StorageAccounts/{storageAccountName}`;
const CONTAINER_PATH = `${STORAGE_PATH}/Containers/{containerName}`;
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(value: PathValue): string {
  const raw = String(value);
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, ok: boolean, status: number): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", status, text);
    }
    return text;
  }
}

/**
 * Typed client for the Azure Data Lake Analytics account management API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN, subscriptionId });
 * const accounts = await client.listAccounts();
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly subscriptionId: string;
  private readonly apiVersion: string;
  private readonly accessToken: ClientOptions["accessToken"];
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions & { subscriptionId?: string } = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.subscriptionId = options.subscriptionId ?? "";
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path template. */
  buildUrl(
    pathTemplate: string,
    pathParams: Record<string, PathValue> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = key === "subscriptionId" && pathParams[key] === undefined ? this.subscriptionId : pathParams[key];
      if (value === undefined || value === "") {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return sanitizePathParam(value);
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.DataLakeAnalytics/accounts` — list accounts. */
  async listAccounts(
    query: CollectionQuery = {},
    options: RequestOptions = {}
  ): Promise<DataLakeAnalyticsAccountListResult> {
    return this.request<DataLakeAnalyticsAccountListResult>(
      "GET",
      "/subscriptions/{subscriptionId}/providers/Microsoft.DataLakeAnalytics/accounts",
      {},
      undefined,
      options,
      query
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/.../accounts` — list accounts in a resource group. */
  async listByResourceGroup(
    resourceGroupName: string,
    query: CollectionQuery = {},
    options: RequestOptions = {}
  ): Promise<DataLakeAnalyticsAccountListResult> {
    return this.request<DataLakeAnalyticsAccountListResult>(
      "GET",
      ACCOUNTS_COLLECTION,
      { resourceGroupName },
      undefined,
      options,
      query
    );
  }

  /** `GET .../accounts/{accountName}` — get one account. */
  async getAccount(params: AccountParams, options: RequestOptions = {}): Promise<DataLakeAnalyticsAccount> {
    return this.request<DataLakeAnalyticsAccount>(
      "GET",
      `${ACCOUNTS_COLLECTION}/{accountName}`,
      { ...params },
      undefined,
      options
    );
  }

  /** `DELETE .../accounts/{accountName}` — begin deleting one account. */
  async deleteAccount(params: AccountParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      `${ACCOUNTS_COLLECTION}/{accountName}`,
      { ...params },
      undefined,
      options
    );
  }

  /** `PATCH .../accounts/{name}` — update one account (long running). */
  async updateAccount(
    params: AccountParams,
    body: DataLakeAnalyticsAccount,
    options: RequestOptions = {}
  ): Promise<DataLakeAnalyticsAccount> {
    return this.request<DataLakeAnalyticsAccount>(
      "PATCH",
      ACCOUNT_BY_NAME,
      { resourceGroupName: params.resourceGroupName, name: params.accountName },
      body,
      options
    );
  }

  /** `PUT .../accounts/{name}` — create one account (long running). */
  async createAccount(
    params: AccountParams,
    body: DataLakeAnalyticsAccount,
    options: RequestOptions = {}
  ): Promise<DataLakeAnalyticsAccount> {
    return this.request<DataLakeAnalyticsAccount>(
      "PUT",
      ACCOUNT_BY_NAME,
      { resourceGroupName: params.resourceGroupName, name: params.accountName },
      body,
      options
    );
  }

  /** `GET .../accounts/{accountName}/DataLakeStoreAccounts/` — list linked Data Lake Store accounts. */
  async listDataLakeStoreAccounts(
    params: AccountParams,
    query: CollectionQuery = {},
    options: RequestOptions = {}
  ): Promise<DataLakeAnalyticsAccountListDataLakeStoreResult> {
    return this.request<DataLakeAnalyticsAccountListDataLakeStoreResult>(
      "GET",
      `${ACCOUNTS_COLLECTION}/{accountName}/DataLakeStoreAccounts/`,
      { ...params },
      undefined,
      options,
      query
    );
  }

  /** `GET .../DataLakeStoreAccounts/{dataLakeStoreAccountName}` — get one linked Store account. */
  async getDataLakeStoreAccount(
    params: DataLakeStoreAccountParams,
    options: RequestOptions = {}
  ): Promise<DataLakeStoreAccountInfo> {
    return this.request<DataLakeStoreAccountInfo>("GET", STORE_PATH, { ...params }, undefined, options);
  }

  /** `PUT .../DataLakeStoreAccounts/{dataLakeStoreAccountName}` — add one linked Store account. */
  async addDataLakeStoreAccount(
    params: DataLakeStoreAccountParams,
    body: AddDataLakeStoreParameters,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>("PUT", STORE_PATH, { ...params }, body, options);
  }

  /** `DELETE .../DataLakeStoreAccounts/{dataLakeStoreAccountName}` — remove one linked Store account. */
  async deleteDataLakeStoreAccount(
    params: DataLakeStoreAccountParams,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>("DELETE", STORE_PATH, { ...params }, undefined, options);
  }

  /** `GET .../accounts/{accountName}/StorageAccounts/` — list linked Azure Storage accounts. */
  async listStorageAccounts(
    params: AccountParams,
    query: CollectionQuery = {},
    options: RequestOptions = {}
  ): Promise<DataLakeAnalyticsAccountListStorageAccountsResult> {
    return this.request<DataLakeAnalyticsAccountListStorageAccountsResult>(
      "GET",
      `${ACCOUNTS_COLLECTION}/{accountName}/StorageAccounts/`,
      { ...params },
      undefined,
      options,
      query
    );
  }

  /** `GET .../StorageAccounts/{storageAccountName}` — get one linked Storage account. */
  async getStorageAccount(
    params: StorageAccountParams,
    options: RequestOptions = {}
  ): Promise<StorageAccountInfo> {
    return this.request<StorageAccountInfo>("GET", STORAGE_PATH, { ...params }, undefined, options);
  }

  /** `PUT .../StorageAccounts/{storageAccountName}` — add one linked Storage account. */
  async addStorageAccount(
    params: StorageAccountParams,
    body: AddStorageAccountParameters,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>("PUT", STORAGE_PATH, { ...params }, body, options);
  }

  /** `PATCH .../StorageAccounts/{storageAccountName}` — update one linked Storage account. */
  async updateStorageAccount(
    params: StorageAccountParams,
    body: AddStorageAccountParameters,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>("PATCH", STORAGE_PATH, { ...params }, body, options);
  }

  /** `DELETE .../StorageAccounts/{storageAccountName}` — remove one linked Storage account. */
  async deleteStorageAccount(params: StorageAccountParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("DELETE", STORAGE_PATH, { ...params }, undefined, options);
  }

  /** `GET .../StorageAccounts/{storageAccountName}/Containers` — list blob containers. */
  async listStorageContainers(
    params: StorageAccountParams,
    options: RequestOptions = {}
  ): Promise<ListBlobContainersResult> {
    return this.request<ListBlobContainersResult>(
      "GET",
      `${STORAGE_PATH}/Containers`,
      { ...params },
      undefined,
      options
    );
  }

  /** `GET .../Containers/{containerName}` — get one blob container. */
  async getStorageContainer(
    params: StorageContainerParams,
    options: RequestOptions = {}
  ): Promise<BlobContainer> {
    return this.request<BlobContainer>("GET", CONTAINER_PATH, { ...params }, undefined, options);
  }

  /** `POST .../Containers/{containerName}/listSasTokens` — list SAS tokens for a container. */
  async listSasTokens(
    params: StorageContainerParams,
    options: RequestOptions = {}
  ): Promise<ListSasTokensResult> {
    return this.request<ListSasTokensResult>(
      "POST",
      `${CONTAINER_PATH}/listSasTokens`,
      { ...params },
      undefined,
      options
    );
  }

  private async resolveToken(): Promise<string | undefined> {
    if (typeof this.accessToken === "function") {
      return await this.accessToken();
    }
    return this.accessToken;
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, PathValue>,
    body: unknown,
    options: RequestOptions,
    query: CollectionQuery = {}
  ): Promise<T> {
    const url = this.buildUrl(pathTemplate, pathParams, {
      ...query,
      "api-version": options.apiVersion ?? this.apiVersion,
    });
    const payload = body === undefined ? undefined : JSON.stringify(body);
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
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        const token = await this.resolveToken();
        if (token) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
        }

        const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
        const text = await response.text();
        const parsed = parseBody(text, response.ok, response.status);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${pathTemplate}`, response.status, parsed);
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
    throw new Error(`Request failed: ${method} ${pathTemplate}`);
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
export function createClient(options: ClientOptions & { subscriptionId?: string } = {}): OrchidClient {
  return new OrchidClient(options);
}
