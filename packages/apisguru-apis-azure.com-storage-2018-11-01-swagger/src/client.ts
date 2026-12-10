/**
 * Zero-dependency TypeScript SDK for the Azure Storage Management API
 * (`apisguru-apis-azure.com-storage-2018-11-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const ACCOUNT = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}";

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/providers/Microsoft.Storage/operations", operationId: "Operations_List" },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Storage/checkNameAvailability",
    operationId: "StorageAccounts_CheckNameAvailability",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Storage/locations/{location}/usages",
    operationId: "Usages_ListByLocation",
  },
  { method: "GET", path: "/subscriptions/{subscriptionId}/providers/Microsoft.Storage/skus", operationId: "Skus_List" },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Storage/storageAccounts",
    operationId: "StorageAccounts_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts",
    operationId: "StorageAccounts_ListByResourceGroup",
  },
  { method: "DELETE", path: ACCOUNT, operationId: "StorageAccounts_Delete" },
  { method: "GET", path: ACCOUNT, operationId: "StorageAccounts_GetProperties" },
  { method: "PATCH", path: ACCOUNT, operationId: "StorageAccounts_Update" },
  { method: "PUT", path: ACCOUNT, operationId: "StorageAccounts_Create" },
  { method: "POST", path: `${ACCOUNT}/ListAccountSas`, operationId: "StorageAccounts_ListAccountSAS" },
  { method: "POST", path: `${ACCOUNT}/ListServiceSas`, operationId: "StorageAccounts_ListServiceSAS" },
  { method: "POST", path: `${ACCOUNT}/failover`, operationId: "StorageAccounts_Failover" },
  { method: "POST", path: `${ACCOUNT}/listKeys`, operationId: "StorageAccounts_ListKeys" },
  {
    method: "DELETE",
    path: `${ACCOUNT}/managementPolicies/{managementPolicyName}`,
    operationId: "ManagementPolicies_Delete",
  },
  { method: "GET", path: `${ACCOUNT}/managementPolicies/{managementPolicyName}`, operationId: "ManagementPolicies_Get" },
  {
    method: "PUT",
    path: `${ACCOUNT}/managementPolicies/{managementPolicyName}`,
    operationId: "ManagementPolicies_CreateOrUpdate",
  },
  { method: "POST", path: `${ACCOUNT}/regenerateKey`, operationId: "StorageAccounts_RegenerateKey" },
  { method: "POST", path: `${ACCOUNT}/revokeUserDelegationKeys`, operationId: "StorageAccounts_RevokeUserDelegationKeys" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Values substituted into `{placeholder}` path segments. */
export type PathParams = Record<string, string | number>;

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2018-11-01`. */
  apiVersion?: string;
  /** Bearer token sent as `Authorization`. */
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

/** The SKU of a storage account. */
export interface Sku {
  readonly name?: string;
  readonly tier?: string;
  readonly kind?: string;
  readonly locations?: readonly string[];
  readonly capabilities?: readonly { readonly name?: string; readonly value?: string }[];
  readonly restrictions?: readonly Record<string, unknown>[];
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
  readonly identity?: Record<string, unknown>;
  readonly properties?: Record<string, unknown>;
}

/** An access key of a storage account. */
export interface StorageAccountKey {
  readonly keyName?: string;
  readonly permissions?: string;
  readonly value?: string;
}

/** The response from the ListKeys operation. */
export interface StorageAccountListKeysResult {
  readonly keys?: readonly StorageAccountKey[];
}

/** The response from the List SAS credential operations. */
export interface SasTokenResponse {
  readonly accountSasToken?: string;
  readonly serviceSasToken?: string;
}

/** A Storage REST API operation definition. */
export interface StorageOperation {
  readonly name?: string;
  readonly origin?: string;
  readonly display?: Record<string, unknown>;
  readonly properties?: Record<string, unknown>;
}

/** Result of the name-availability check. */
export interface CheckNameAvailabilityResult {
  readonly nameAvailable?: boolean;
  readonly reason?: string;
  readonly message?: string;
}

/** Describes Storage Resource Usage. */
export interface Usage {
  readonly currentValue?: number;
  readonly limit?: number;
  readonly unit?: string;
  readonly name?: { readonly value?: string; readonly localizedValue?: string };
}

/** The response from the List Usages operation. */
export interface UsageListResult {
  readonly value?: readonly Usage[];
}

/** The response from the List Storage SKUs operation. */
export interface StorageSkuListResult {
  readonly value?: readonly Sku[];
}

/** The response from the List Storage Accounts operation. */
export interface StorageAccountListResult {
  readonly value?: readonly StorageAccount[];
}

/** The response from the List Storage operations. */
export interface OperationListResult {
  readonly value?: readonly StorageOperation[];
}

/** The storage account management policy. */
export interface ManagementPolicy {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: Record<string, unknown>;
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
const DEFAULT_API_VERSION = "2018-11-01";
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

/** Substitute `{name}` placeholders with URL-encoded path parameter values. */
export function fillPath(template: string, params: PathParams): string {
  return template.replace(/\{([^}]+)\}/g, (_match: string, name: string) => {
    const value = params[name];
    if (value === undefined || value === null || value === "") {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return encodeURIComponent(String(value));
  });
}

/**
 * Typed client for the Azure Storage Management API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const skus = await client.listSkus("subscription-id");
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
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
    const origin = new URL(base).origin;
    if (url.origin !== origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Execute an arbitrary operation by its OpenAPI path template. */
  async call<T = unknown>(
    method: string,
    pathTemplate: string,
    pathParams: PathParams = {},
    query: Record<string, QueryValue> = {},
    body?: unknown,
    options: RequestOptions = {}
  ): Promise<T> {
    const path = fillPath(pathTemplate, pathParams);
    return this.request<T>(method, path, query, body, options);
  }

  /** `GET /providers/Microsoft.Storage/operations` */
  listOperations(options: RequestOptions = {}): Promise<OperationListResult> {
    return this.call<OperationListResult>("GET", "/providers/Microsoft.Storage/operations", {}, {}, undefined, options);
  }

  /** `POST /subscriptions/{subscriptionId}/providers/Microsoft.Storage/checkNameAvailability` */
  checkNameAvailability(
    subscriptionId: string,
    body: { name: string; type: string },
    options: RequestOptions = {}
  ): Promise<CheckNameAvailabilityResult> {
    return this.call<CheckNameAvailabilityResult>(
      "POST",
      "/subscriptions/{subscriptionId}/providers/Microsoft.Storage/checkNameAvailability",
      { subscriptionId },
      {},
      body,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Storage/locations/{location}/usages` */
  listUsages(subscriptionId: string, location: string, options: RequestOptions = {}): Promise<UsageListResult> {
    return this.call<UsageListResult>(
      "GET",
      "/subscriptions/{subscriptionId}/providers/Microsoft.Storage/locations/{location}/usages",
      { subscriptionId, location },
      {},
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Storage/skus` */
  listSkus(subscriptionId: string, options: RequestOptions = {}): Promise<StorageSkuListResult> {
    return this.call<StorageSkuListResult>(
      "GET",
      "/subscriptions/{subscriptionId}/providers/Microsoft.Storage/skus",
      { subscriptionId },
      {},
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Storage/storageAccounts` */
  listStorageAccounts(subscriptionId: string, options: RequestOptions = {}): Promise<StorageAccountListResult> {
    return this.call<StorageAccountListResult>(
      "GET",
      "/subscriptions/{subscriptionId}/providers/Microsoft.Storage/storageAccounts",
      { subscriptionId },
      {},
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts` */
  listStorageAccountsByResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<StorageAccountListResult> {
    return this.call<StorageAccountListResult>(
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts",
      { subscriptionId, resourceGroupName },
      {},
      undefined,
      options
    );
  }

  /** `DELETE .../storageAccounts/{accountName}` */
  deleteStorageAccount(
    subscriptionId: string,
    resourceGroupName: string,
    accountName: string,
    options: RequestOptions = {}
  ): Promise<undefined> {
    return this.call<undefined>("DELETE", ACCOUNT, { subscriptionId, resourceGroupName, accountName }, {}, undefined, options);
  }

  /** `GET .../storageAccounts/{accountName}` */
  getStorageAccountProperties(
    subscriptionId: string,
    resourceGroupName: string,
    accountName: string,
    query: { expand?: string } = {},
    options: RequestOptions = {}
  ): Promise<StorageAccount> {
    return this.call<StorageAccount>(
      "GET",
      ACCOUNT,
      { subscriptionId, resourceGroupName, accountName },
      { "$expand": query.expand },
      undefined,
      options
    );
  }

  /** `PATCH .../storageAccounts/{accountName}` */
  updateStorageAccount(
    subscriptionId: string,
    resourceGroupName: string,
    accountName: string,
    body: Record<string, unknown>,
    options: RequestOptions = {}
  ): Promise<StorageAccount> {
    return this.call<StorageAccount>(
      "PATCH",
      ACCOUNT,
      { subscriptionId, resourceGroupName, accountName },
      {},
      body,
      options
    );
  }

  /** `PUT .../storageAccounts/{accountName}` */
  createStorageAccount(
    subscriptionId: string,
    resourceGroupName: string,
    accountName: string,
    body: Record<string, unknown>,
    options: RequestOptions = {}
  ): Promise<StorageAccount> {
    return this.call<StorageAccount>("PUT", ACCOUNT, { subscriptionId, resourceGroupName, accountName }, {}, body, options);
  }

  /** `POST .../storageAccounts/{accountName}/ListAccountSas` */
  listAccountSas(
    subscriptionId: string,
    resourceGroupName: string,
    accountName: string,
    body: Record<string, unknown>,
    options: RequestOptions = {}
  ): Promise<SasTokenResponse> {
    return this.call<SasTokenResponse>(
      "POST",
      `${ACCOUNT}/ListAccountSas`,
      { subscriptionId, resourceGroupName, accountName },
      {},
      body,
      options
    );
  }

  /** `POST .../storageAccounts/{accountName}/ListServiceSas` */
  listServiceSas(
    subscriptionId: string,
    resourceGroupName: string,
    accountName: string,
    body: Record<string, unknown>,
    options: RequestOptions = {}
  ): Promise<SasTokenResponse> {
    return this.call<SasTokenResponse>(
      "POST",
      `${ACCOUNT}/ListServiceSas`,
      { subscriptionId, resourceGroupName, accountName },
      {},
      body,
      options
    );
  }

  /** `POST .../storageAccounts/{accountName}/failover` */
  failoverStorageAccount(
    subscriptionId: string,
    resourceGroupName: string,
    accountName: string,
    options: RequestOptions = {}
  ): Promise<undefined> {
    return this.call<undefined>(
      "POST",
      `${ACCOUNT}/failover`,
      { subscriptionId, resourceGroupName, accountName },
      {},
      undefined,
      options
    );
  }

  /** `POST .../storageAccounts/{accountName}/listKeys` */
  listKeys(
    subscriptionId: string,
    resourceGroupName: string,
    accountName: string,
    options: RequestOptions = {}
  ): Promise<StorageAccountListKeysResult> {
    return this.call<StorageAccountListKeysResult>(
      "POST",
      `${ACCOUNT}/listKeys`,
      { subscriptionId, resourceGroupName, accountName },
      {},
      undefined,
      options
    );
  }

  /** `DELETE .../managementPolicies/{managementPolicyName}` */
  deleteManagementPolicy(
    subscriptionId: string,
    resourceGroupName: string,
    accountName: string,
    managementPolicyName: string,
    options: RequestOptions = {}
  ): Promise<undefined> {
    return this.call<undefined>(
      "DELETE",
      `${ACCOUNT}/managementPolicies/{managementPolicyName}`,
      { subscriptionId, resourceGroupName, accountName, managementPolicyName },
      {},
      undefined,
      options
    );
  }

  /** `GET .../managementPolicies/{managementPolicyName}` */
  getManagementPolicy(
    subscriptionId: string,
    resourceGroupName: string,
    accountName: string,
    managementPolicyName: string,
    options: RequestOptions = {}
  ): Promise<ManagementPolicy> {
    return this.call<ManagementPolicy>(
      "GET",
      `${ACCOUNT}/managementPolicies/{managementPolicyName}`,
      { subscriptionId, resourceGroupName, accountName, managementPolicyName },
      {},
      undefined,
      options
    );
  }

  /** `PUT .../managementPolicies/{managementPolicyName}` */
  setManagementPolicy(
    subscriptionId: string,
    resourceGroupName: string,
    accountName: string,
    managementPolicyName: string,
    body: ManagementPolicy,
    options: RequestOptions = {}
  ): Promise<ManagementPolicy> {
    return this.call<ManagementPolicy>(
      "PUT",
      `${ACCOUNT}/managementPolicies/{managementPolicyName}`,
      { subscriptionId, resourceGroupName, accountName, managementPolicyName },
      {},
      body,
      options
    );
  }

  /** `POST .../storageAccounts/{accountName}/regenerateKey` */
  regenerateKey(
    subscriptionId: string,
    resourceGroupName: string,
    accountName: string,
    body: { keyName: string },
    options: RequestOptions = {}
  ): Promise<StorageAccountListKeysResult> {
    return this.call<StorageAccountListKeysResult>(
      "POST",
      `${ACCOUNT}/regenerateKey`,
      { subscriptionId, resourceGroupName, accountName },
      {},
      body,
      options
    );
  }

  /** `POST .../storageAccounts/{accountName}/revokeUserDelegationKeys` */
  revokeUserDelegationKeys(
    subscriptionId: string,
    resourceGroupName: string,
    accountName: string,
    options: RequestOptions = {}
  ): Promise<undefined> {
    return this.call<undefined>(
      "POST",
      `${ACCOUNT}/revokeUserDelegationKeys`,
      { subscriptionId, resourceGroupName, accountName },
      {},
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
        if (this.accessToken) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        let payload: string | undefined;
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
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
