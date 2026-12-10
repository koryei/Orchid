/**
 * Zero-dependency TypeScript SDK for the Azure Storage Management API
 * (`apisguru-apis-azure.com-storage-2016-12-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const CHECK_NAME = "/subscriptions/{subscriptionId}/providers/Microsoft.Storage/checkNameAvailability";
const LIST_ALL = "/subscriptions/{subscriptionId}/providers/Microsoft.Storage/storageAccounts";
const USAGES = "/subscriptions/{subscriptionId}/providers/Microsoft.Storage/usages";
const GROUP_PREFIX =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts";
const ACCOUNT = `${GROUP_PREFIX}/{accountName}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "POST", path: CHECK_NAME, operationId: "StorageAccounts_CheckNameAvailability" },
  { method: "GET", path: LIST_ALL, operationId: "StorageAccounts_List" },
  { method: "GET", path: USAGES, operationId: "Usage_List" },
  { method: "GET", path: GROUP_PREFIX, operationId: "StorageAccounts_ListByResourceGroup" },
  { method: "DELETE", path: ACCOUNT, operationId: "StorageAccounts_Delete" },
  { method: "GET", path: ACCOUNT, operationId: "StorageAccounts_GetProperties" },
  { method: "PATCH", path: ACCOUNT, operationId: "StorageAccounts_Update" },
  { method: "PUT", path: ACCOUNT, operationId: "StorageAccounts_Create" },
  { method: "POST", path: `${ACCOUNT}/ListAccountSas`, operationId: "StorageAccounts_ListAccountSAS" },
  { method: "POST", path: `${ACCOUNT}/ListServiceSas`, operationId: "StorageAccounts_ListServiceSAS" },
  { method: "POST", path: `${ACCOUNT}/listKeys`, operationId: "StorageAccounts_ListKeys" },
  { method: "POST", path: `${ACCOUNT}/regenerateKey`, operationId: "StorageAccounts_RegenerateKey" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Free-form JSON object as returned by the management plane. */
export type JsonObject = Record<string, unknown>;

/** The SKU of a storage account. */
export interface Sku {
  name?: string;
  tier?: string;
}

/** Properties of a storage account. */
export interface StorageAccountProperties {
  provisioningState?: string;
  primaryEndpoints?: JsonObject;
  primaryLocation?: string;
  statusOfPrimary?: string;
  secondaryEndpoints?: JsonObject;
  secondaryLocation?: string;
  statusOfSecondary?: string;
  creationTime?: string;
  customDomain?: JsonObject;
  encryption?: JsonObject;
  accessTier?: string;
  supportsHttpsTrafficOnly?: boolean;
}

/** A storage account resource. */
export interface StorageAccount {
  id?: string;
  name?: string;
  type?: string;
  location?: string;
  tags?: Record<string, string>;
  sku?: Sku;
  kind?: string;
  properties?: StorageAccountProperties;
}

/** Result of listing storage accounts. */
export interface StorageAccountListResult {
  value?: StorageAccount[];
}

/** One access key of a storage account. */
export interface StorageAccountKey {
  keyName?: string;
  permissions?: string;
  value?: string;
}

/** Result of the listKeys / regenerateKey operations. */
export interface StorageAccountListKeysResult {
  keys?: StorageAccountKey[];
}

/** A resource usage entry. */
export interface Usage {
  unit?: string;
  currentValue?: number;
  limit?: number;
  name?: { value?: string; localizedValue?: string };
}

/** Result of the usages listing operation. */
export interface UsageListResult {
  value?: Usage[];
}

/** Result of the checkNameAvailability operation. */
export interface CheckNameAvailabilityResult {
  nameAvailable?: boolean;
  reason?: string;
  message?: string;
}

/** Result of the ListAccountSas operation. */
export interface ListAccountSasResponse {
  accountSasToken?: string;
}

/** Result of the ListServiceSas operation. */
export interface ListServiceSasResponse {
  serviceSasToken?: string;
}

/** Body of the checkNameAvailability operation. */
export interface StorageAccountCheckNameAvailabilityParameters {
  name: string;
  type: string;
}

/** Body of the storage account create operation. */
export interface StorageAccountCreateParameters {
  sku: Sku;
  kind: string;
  location: string;
  tags?: Record<string, string>;
  properties?: JsonObject;
}

/** Body of the storage account update operation. */
export interface StorageAccountUpdateParameters {
  sku?: Sku;
  tags?: Record<string, string>;
  properties?: JsonObject;
}

/** Body of the regenerateKey operation. */
export interface StorageAccountRegenerateKeyParameters {
  keyName: string;
}

/** Body of the ListAccountSas operation. */
export interface AccountSasParameters {
  signedServices: string;
  signedResourceTypes: string;
  signedPermission: string;
  signedExpiry: string;
  signedStart?: string;
  signedIp?: string;
  signedProtocol?: string;
  keyToSign?: string;
}

/** Body of the ListServiceSas operation. */
export interface ServiceSasParameters {
  canonicalizedResource: string;
  signedResource: string;
  signedExpiry?: string;
  signedStart?: string;
  signedPermission?: string;
  signedIdentifier?: string;
  signedIp?: string;
  signedProtocol?: string;
  keyToSign?: string;
  rscc?: string;
  rscd?: string;
  rsce?: string;
  rscl?: string;
  rsct?: string;
  startPk?: string;
  endPk?: string;
  startRk?: string;
  endRk?: string;
}

/** Constructor options for {@link StorageManagementClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Static bearer token (Azure AD). */
  token?: string;
  /** Async bearer token provider, called per request when `token` is absent. */
  getToken?: () => Promise<string>;
  /** `api-version` query value (default `2016-12-01`). */
  apiVersion?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 30000). */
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
  /** Per-call api-version override. */
  apiVersion?: string;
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
const DEFAULT_API_VERSION = "2016-12-01";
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

/** Typed client for the Azure Storage Management API. */
export class StorageManagementClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly token: string | undefined;
  private readonly getToken: (() => Promise<string>) | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.token = options.token;
    this.getToken = options.getToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 30_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path, filling `{param}` placeholders. */
  buildUrl(
    path: string,
    pathParams: Record<string, string> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const filled = path.replace(/\{([^}]+)\}/g, (_match: string, key: string) => {
      const value = pathParams[key];
      if (value === undefined || value === "") {
        throw new Error(`Missing path parameter: ${key}`);
      }
      return encodeURIComponent(value);
    });
    const relative = filled.startsWith("/") ? filled : `/${filled}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `POST .../checkNameAvailability` — check that an account name is valid and free. */
  checkNameAvailability(
    subscriptionId: string,
    body: StorageAccountCheckNameAvailabilityParameters,
    options: RequestOptions = {}
  ): Promise<CheckNameAvailabilityResult> {
    return this.request("POST", CHECK_NAME, { subscriptionId }, body, options);
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Storage/storageAccounts`. */
  list(subscriptionId: string, options: RequestOptions = {}): Promise<StorageAccountListResult> {
    return this.request("GET", LIST_ALL, { subscriptionId }, undefined, options);
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Storage/usages`. */
  listUsages(subscriptionId: string, options: RequestOptions = {}): Promise<UsageListResult> {
    return this.request("GET", USAGES, { subscriptionId }, undefined, options);
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts`. */
  listByResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<StorageAccountListResult> {
    return this.request("GET", GROUP_PREFIX, { subscriptionId, resourceGroupName }, undefined, options);
  }

  /** `DELETE .../storageAccounts/{accountName}`. */
  async delete(
    subscriptionId: string,
    resourceGroupName: string,
    accountName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request(
      "DELETE",
      ACCOUNT,
      { subscriptionId, resourceGroupName, accountName },
      undefined,
      options
    );
  }

  /** `GET .../storageAccounts/{accountName}`. */
  getProperties(
    subscriptionId: string,
    resourceGroupName: string,
    accountName: string,
    options: RequestOptions = {}
  ): Promise<StorageAccount> {
    return this.request(
      "GET",
      ACCOUNT,
      { subscriptionId, resourceGroupName, accountName },
      undefined,
      options
    );
  }

  /** `PATCH .../storageAccounts/{accountName}`. */
  update(
    subscriptionId: string,
    resourceGroupName: string,
    accountName: string,
    body: StorageAccountUpdateParameters,
    options: RequestOptions = {}
  ): Promise<StorageAccount> {
    return this.request(
      "PATCH",
      ACCOUNT,
      { subscriptionId, resourceGroupName, accountName },
      body,
      options
    );
  }

  /** `PUT .../storageAccounts/{accountName}`. */
  create(
    subscriptionId: string,
    resourceGroupName: string,
    accountName: string,
    body: StorageAccountCreateParameters,
    options: RequestOptions = {}
  ): Promise<StorageAccount> {
    return this.request(
      "PUT",
      ACCOUNT,
      { subscriptionId, resourceGroupName, accountName },
      body,
      options
    );
  }

  /** `POST .../storageAccounts/{accountName}/ListAccountSas`. */
  listAccountSas(
    subscriptionId: string,
    resourceGroupName: string,
    accountName: string,
    body: AccountSasParameters,
    options: RequestOptions = {}
  ): Promise<ListAccountSasResponse> {
    return this.request(
      "POST",
      `${ACCOUNT}/ListAccountSas`,
      { subscriptionId, resourceGroupName, accountName },
      body,
      options
    );
  }

  /** `POST .../storageAccounts/{accountName}/ListServiceSas`. */
  listServiceSas(
    subscriptionId: string,
    resourceGroupName: string,
    accountName: string,
    body: ServiceSasParameters,
    options: RequestOptions = {}
  ): Promise<ListServiceSasResponse> {
    return this.request(
      "POST",
      `${ACCOUNT}/ListServiceSas`,
      { subscriptionId, resourceGroupName, accountName },
      body,
      options
    );
  }

  /** `POST .../storageAccounts/{accountName}/listKeys`. */
  listKeys(
    subscriptionId: string,
    resourceGroupName: string,
    accountName: string,
    options: RequestOptions = {}
  ): Promise<StorageAccountListKeysResult> {
    return this.request(
      "POST",
      `${ACCOUNT}/listKeys`,
      { subscriptionId, resourceGroupName, accountName },
      undefined,
      options
    );
  }

  /** `POST .../storageAccounts/{accountName}/regenerateKey`. */
  regenerateKey(
    subscriptionId: string,
    resourceGroupName: string,
    accountName: string,
    body: StorageAccountRegenerateKeyParameters,
    options: RequestOptions = {}
  ): Promise<StorageAccountListKeysResult> {
    return this.request(
      "POST",
      `${ACCOUNT}/regenerateKey`,
      { subscriptionId, resourceGroupName, accountName },
      body,
      options
    );
  }

  private async authHeaders(): Promise<Headers> {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, sanitizeHeaderValue(value));
    }
    headers.set("Accept", "application/json");
    const token = this.token ?? (this.getToken ? await this.getToken() : undefined);
    if (token) {
      headers.set("Authorization", `Bearer ${sanitizeHeaderValue(token)}`);
    }
    return headers;
  }

  private async request<T>(
    method: string,
    path: string,
    pathParams: Record<string, string>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, pathParams, {
      "api-version": options.apiVersion ?? this.apiVersion,
    });
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = await this.authHeaders();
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

/** Convenience factory mirroring `new StorageManagementClient(options)`. */
export function createClient(options: ClientOptions = {}): StorageManagementClient {
  return new StorageManagementClient(options);
}
