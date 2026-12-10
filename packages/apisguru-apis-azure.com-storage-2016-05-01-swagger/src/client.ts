/**
 * Zero-dependency TypeScript SDK for the Azure Storage Management API
 * (`apisguru-apis-azure.com-storage-2016-05-01-swagger`).
 *
 * Built exclusively on Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SUB = "/subscriptions/{subscriptionId}";
const RG = `${SUB}/resourceGroups/{resourceGroupName}`;
const ACCOUNTS = `${RG}/providers/Microsoft.Storage/storageAccounts`;
const ACCOUNT = `${ACCOUNTS}/{accountName}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "POST",
    path: `${SUB}/providers/Microsoft.Storage/checkNameAvailability`,
    operationId: "StorageAccounts_CheckNameAvailability",
  },
  {
    method: "GET",
    path: `${SUB}/providers/Microsoft.Storage/storageAccounts`,
    operationId: "StorageAccounts_List",
  },
  {
    method: "GET",
    path: `${SUB}/providers/Microsoft.Storage/usages`,
    operationId: "Usage_List",
  },
  {
    method: "GET",
    path: `${RG}/providers/Microsoft.Storage/storageAccounts`,
    operationId: "StorageAccounts_ListByResourceGroup",
  },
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

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** ARM API version sent as the `api-version` query parameter. */
  apiVersion?: string;
  /** Default subscription id used when a call does not provide one. */
  subscriptionId?: string;
  /** OAuth bearer token forwarded as `Authorization`. */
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

/** Per-call options that may override the client subscription. */
export interface SubscriptionOptions extends RequestOptions {
  subscriptionId?: string;
}

/** Options for calls scoped to a resource group. */
export interface ResourceGroupOptions extends SubscriptionOptions {
  resourceGroupName: string;
}

/** Options for calls scoped to one storage account. */
export interface AccountOptions extends ResourceGroupOptions {
  accountName: string;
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

/** SKU of a storage account. */
export interface Sku {
  readonly name: string;
  readonly tier?: string;
}

/** Custom domain assigned to a storage account. */
export interface CustomDomain {
  readonly name: string;
  readonly useSubDomainName?: boolean;
}

/** Server-side encryption settings. */
export interface Encryption {
  readonly keySource: string;
  readonly services?: { readonly blob?: { readonly enabled?: boolean } };
}

/** Parameters shared by create and update operations. */
export interface StorageAccountPropertiesParameters {
  readonly accessTier?: string;
  readonly customDomain?: CustomDomain;
  readonly encryption?: Encryption;
}

/** Body of `PUT .../storageAccounts/{accountName}`. */
export interface StorageAccountCreateParameters {
  readonly sku: Sku;
  readonly kind: string;
  readonly location: string;
  readonly tags?: Record<string, string>;
  readonly properties?: StorageAccountPropertiesParameters;
}

/** Body of `PATCH .../storageAccounts/{accountName}`. */
export interface StorageAccountUpdateParameters {
  readonly sku?: Sku;
  readonly tags?: Record<string, string>;
  readonly properties?: StorageAccountPropertiesParameters;
}

/** Body of `POST .../checkNameAvailability`. */
export interface StorageAccountCheckNameAvailabilityParameters {
  readonly name: string;
  readonly type: string;
}

/** Body of `POST .../regenerateKey`. */
export interface StorageAccountRegenerateKeyParameters {
  readonly keyName: string;
}

/** Body of `POST .../ListAccountSas`. */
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

/** Body of `POST .../ListServiceSas`. */
export interface ServiceSasParameters {
  readonly canonicalizedResource: string;
  readonly signedResource: string;
  readonly signedPermission?: string;
  readonly signedExpiry?: string;
  readonly signedStart?: string;
  readonly signedIp?: string;
  readonly signedProtocol?: string;
  readonly signedIdentifier?: string;
  readonly keyToSign?: string;
  readonly startPk?: string;
  readonly startRk?: string;
  readonly endPk?: string;
  readonly endRk?: string;
  readonly rscc?: string;
  readonly rscd?: string;
  readonly rsce?: string;
  readonly rscl?: string;
  readonly rsct?: string;
}

/** A storage account resource. */
export interface StorageAccount {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly location?: string;
  readonly tags?: Record<string, string>;
  readonly sku?: Sku;
  readonly kind?: string;
  readonly properties?: Record<string, unknown>;
}

/** Response of the list storage accounts operations. */
export interface StorageAccountListResult {
  readonly value?: readonly StorageAccount[];
}

/** One access key of a storage account. */
export interface StorageAccountKey {
  readonly keyName?: string;
  readonly permissions?: string;
  readonly value?: string;
}

/** Response of the list keys operation. */
export interface StorageAccountListKeysResult {
  readonly keys?: readonly StorageAccountKey[];
}

/** Response of the check name availability operation. */
export interface CheckNameAvailabilityResult {
  readonly nameAvailable?: boolean;
  readonly reason?: string;
  readonly message?: string;
}

/** Response of the account SAS operation. */
export interface ListAccountSasResponse {
  readonly accountSasToken?: string;
}

/** Response of the service SAS operation. */
export interface ListServiceSasResponse {
  readonly serviceSasToken?: string;
}

/** One usage entry. */
export interface Usage {
  readonly unit?: string;
  readonly currentValue?: number;
  readonly limit?: number;
  readonly name?: { readonly value?: string; readonly localizedValue?: string };
}

/** Response of the usages operation. */
export interface UsageListResult {
  readonly value?: readonly Usage[];
}

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2016-05-01";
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

function fillPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{([^}]+)\}/g, (_match: string, name: string): string => {
    const value = params[name];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return encodeURIComponent(value);
  });
}

/**
 * Typed client for the Azure Storage Management API.
 *
 * @example
 * const client = new OrchidClient({ subscriptionId, accessToken });
 * const accounts = await client.listStorageAccounts();
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly subscriptionId: string | undefined;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.subscriptionId = options.subscriptionId;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Resolve a subscription id from a call option or the client default. */
  resolveSubscription(subscriptionId?: string): string {
    const value = subscriptionId ?? this.subscriptionId;
    if (value === undefined || value.length === 0) {
      throw new Error("Missing subscriptionId");
    }
    return value;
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

  /** `POST .../checkNameAvailability` — validate a storage account name. */
  async checkNameAvailability(
    body: StorageAccountCheckNameAvailabilityParameters,
    options: SubscriptionOptions = {}
  ): Promise<CheckNameAvailabilityResult> {
    return this.request<CheckNameAvailabilityResult>(
      "POST",
      `${SUB}/providers/Microsoft.Storage/checkNameAvailability`,
      { subscriptionId: this.resolveSubscription(options.subscriptionId) },
      {},
      body,
      options
    );
  }

  /** `GET .../storageAccounts` — list every account in the subscription. */
  async listStorageAccounts(options: SubscriptionOptions = {}): Promise<StorageAccountListResult> {
    return this.request<StorageAccountListResult>(
      "GET",
      `${SUB}/providers/Microsoft.Storage/storageAccounts`,
      { subscriptionId: this.resolveSubscription(options.subscriptionId) },
      {},
      undefined,
      options
    );
  }

  /** `GET .../usages` — usage counts and limits for the subscription. */
  async listUsages(options: SubscriptionOptions = {}): Promise<UsageListResult> {
    return this.request<UsageListResult>(
      "GET",
      `${SUB}/providers/Microsoft.Storage/usages`,
      { subscriptionId: this.resolveSubscription(options.subscriptionId) },
      {},
      undefined,
      options
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts`. */
  async listStorageAccountsByResourceGroup(
    options: ResourceGroupOptions
  ): Promise<StorageAccountListResult> {
    return this.request<StorageAccountListResult>(
      "GET",
      `${RG}/providers/Microsoft.Storage/storageAccounts`,
      {
        subscriptionId: this.resolveSubscription(options.subscriptionId),
        resourceGroupName: options.resourceGroupName,
      },
      {},
      undefined,
      options
    );
  }

  /** `DELETE .../storageAccounts/{accountName}`. */
  async deleteStorageAccount(options: AccountOptions): Promise<void> {
    await this.request<void>("DELETE", ACCOUNT, this.accountParams(options), {}, undefined, options);
  }

  /** `GET .../storageAccounts/{accountName}`. */
  async getStorageAccount(options: AccountOptions): Promise<StorageAccount> {
    return this.request<StorageAccount>(
      "GET",
      ACCOUNT,
      this.accountParams(options),
      {},
      undefined,
      options
    );
  }

  /** `PATCH .../storageAccounts/{accountName}`. */
  async updateStorageAccount(
    body: StorageAccountUpdateParameters,
    options: AccountOptions
  ): Promise<StorageAccount> {
    return this.request<StorageAccount>(
      "PATCH",
      ACCOUNT,
      this.accountParams(options),
      {},
      body,
      options
    );
  }

  /** `PUT .../storageAccounts/{accountName}`. */
  async createStorageAccount(
    body: StorageAccountCreateParameters,
    options: AccountOptions
  ): Promise<StorageAccount> {
    return this.request<StorageAccount>(
      "PUT",
      ACCOUNT,
      this.accountParams(options),
      {},
      body,
      options
    );
  }

  /** `POST .../storageAccounts/{accountName}/ListAccountSas`. */
  async listAccountSas(
    body: AccountSasParameters,
    options: AccountOptions
  ): Promise<ListAccountSasResponse> {
    return this.request<ListAccountSasResponse>(
      "POST",
      `${ACCOUNT}/ListAccountSas`,
      this.accountParams(options),
      {},
      body,
      options
    );
  }

  /** `POST .../storageAccounts/{accountName}/ListServiceSas`. */
  async listServiceSas(
    body: ServiceSasParameters,
    options: AccountOptions
  ): Promise<ListServiceSasResponse> {
    return this.request<ListServiceSasResponse>(
      "POST",
      `${ACCOUNT}/ListServiceSas`,
      this.accountParams(options),
      {},
      body,
      options
    );
  }

  /** `POST .../storageAccounts/{accountName}/listKeys`. */
  async listKeys(options: AccountOptions): Promise<StorageAccountListKeysResult> {
    return this.request<StorageAccountListKeysResult>(
      "POST",
      `${ACCOUNT}/listKeys`,
      this.accountParams(options),
      {},
      undefined,
      options
    );
  }

  /** `POST .../storageAccounts/{accountName}/regenerateKey`. */
  async regenerateKey(
    body: StorageAccountRegenerateKeyParameters,
    options: AccountOptions
  ): Promise<StorageAccountListKeysResult> {
    return this.request<StorageAccountListKeysResult>(
      "POST",
      `${ACCOUNT}/regenerateKey`,
      this.accountParams(options),
      {},
      body,
      options
    );
  }

  private accountParams(options: AccountOptions): Record<string, string> {
    return {
      subscriptionId: this.resolveSubscription(options.subscriptionId),
      resourceGroupName: options.resourceGroupName,
      accountName: options.accountName,
    };
  }

  private async request<T>(
    method: string,
    template: string,
    pathParams: Record<string, string>,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const path = fillPath(template, pathParams);
    const url = this.buildUrl(path, { "api-version": this.apiVersion, ...query });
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
