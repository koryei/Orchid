/**
 * Zero-dependency TypeScript SDK for the Azure Storage Management API (2018-02-01).
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export interface Resource {
  id?: string;
  name?: string;
  type?: string;
}

export interface Sku {
  name?: string;
  tier?: string;
  kind?: string;
  locations?: string[];
  capabilities?: Array<{ name?: string; value?: string }>;
  restrictions?: Array<{ type?: string; reasonCode?: string; values?: string[] }>;
  resourceType?: string;
}

export interface Endpoints {
  blob?: string;
  dfs?: string;
  file?: string;
  queue?: string;
  table?: string;
  web?: string;
}

export interface CustomDomain {
  name: string;
  useSubDomainName?: boolean;
}

export interface StorageAccountProperties {
  accessTier?: string;
  creationTime?: string;
  customDomain?: CustomDomain;
  encryption?: Record<string, unknown>;
  isHnsEnabled?: boolean;
  lastGeoFailoverTime?: string;
  networkAcls?: Record<string, unknown>;
  primaryEndpoints?: Endpoints;
  primaryLocation?: string;
  provisioningState?: string;
  secondaryEndpoints?: Endpoints;
  secondaryLocation?: string;
  statusOfPrimary?: string;
  statusOfSecondary?: string;
  supportsHttpsTrafficOnly?: boolean;
}

export interface StorageAccount extends Resource {
  kind?: string;
  location?: string;
  tags?: Record<string, string>;
  identity?: Record<string, unknown>;
  properties?: StorageAccountProperties;
  sku?: Sku;
}

export interface StorageAccountListResult {
  value?: StorageAccount[];
}

export interface StorageAccountKey {
  keyName?: string;
  permissions?: string;
  value?: string;
}

export interface StorageAccountListKeysResult {
  keys?: StorageAccountKey[];
}

export interface CheckNameAvailabilityResult {
  message?: string;
  nameAvailable?: boolean;
  reason?: string;
}

export interface UsageName {
  localizedValue?: string;
  value?: string;
}

export interface Usage {
  currentValue?: number;
  limit?: number;
  name?: UsageName;
  unit?: string;
}

export interface UsageListResult {
  value?: Usage[];
}

export interface StorageSkuListResult {
  value?: Sku[];
}

export interface OperationDisplay {
  description?: string;
  operation?: string;
  provider?: string;
  resource?: string;
}

export interface Operation {
  name?: string;
  origin?: string;
  display?: OperationDisplay;
  properties?: Record<string, unknown>;
}

export interface OperationListResult {
  value?: Operation[];
}

export interface ListAccountSasResponse {
  accountSasToken?: string;
}

export interface ListServiceSasResponse {
  serviceSasToken?: string;
}

export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

export interface ClientOptions extends RetryOptions {
  baseUrl?: string;
  fetch?: typeof globalThis.fetch;
  headers?: Record<string, string>;
  apiVersion?: string;
}

export interface SubscriptionScope {
  subscriptionId: string;
}

export interface ResourceGroupScope extends SubscriptionScope {
  resourceGroupName: string;
}

export interface AccountScope extends ResourceGroupScope {
  accountName: string;
}

export interface ListByLocationParams extends SubscriptionScope {
  location: string;
}

export interface CheckNameAvailabilityParams extends SubscriptionScope {
  body: { name: string; type: string };
}

export interface UpdateAccountParams extends AccountScope {
  body: Record<string, unknown>;
}

export interface CreateAccountParams extends AccountScope {
  body: Record<string, unknown>;
}

export interface ListAccountSasParams extends AccountScope {
  body: Record<string, unknown>;
}

export interface ListServiceSasParams extends AccountScope {
  body: Record<string, unknown>;
}

export interface RegenerateKeyParams extends AccountScope {
  body: { keyName: string };
}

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

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "GET", path: "/providers/Microsoft.Storage/operations", operationId: "Operations_List" },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Storage/checkNameAvailability",
    operationId: "StorageAccounts_CheckNameAvailability",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Storage/locations/{location}/usages",
    operationId: "Usage_ListByLocation",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Storage/skus",
    operationId: "Skus_List",
  },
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

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2018-02-01";
const ACCOUNT_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}";

export function sanitizePathParam(value: string): string {
  const raw = String(value);
  if (
    raw.length === 0 ||
    raw.includes("..") ||
    raw.includes("\\") ||
    /[\r\n\u0000]/.test(raw) ||
    /%2e/i.test(raw)
  ) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return raw
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");
}

export function buildPath(template: string, params: Record<string, string>): string {
  const resolved = template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return sanitizePathParam(value);
  });
  const normalized = resolved.replace(/\/{2,}/g, "/");
  return normalized.startsWith("/") ? normalized : `/${normalized}`;
}

function requireValue(name: string, value: string): string {
  if (typeof value !== "string" || value.length === 0) {
    throw new Error(`${name} is required`);
  }
  return value;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class StorageClient {
  private readonly baseUrl: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;
  private readonly apiVersion: string;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
  }

  private buildUrl(path: string): string {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const basePath = base.pathname.replace(/\/+$/, "");
    const url = new URL(`${base.origin}${basePath}${path}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    url.searchParams.set("api-version", this.apiVersion);
    return url.toString();
  }

  private async request<T>(method: string, path: string, body?: unknown): Promise<T> {
    const url = this.buildUrl(path);
    const payload = body === undefined ? undefined : JSON.stringify(body);
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.headers)) {
        if (/[\r\n]/.test(value)) {
          throw new Error("Invalid CRLF sequence in header value");
        }
        headers.set(key, value);
      }
      if (payload !== undefined) {
        headers.set("Content-Type", "application/json");
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          init.body = payload;
        }
        const response = await this.fetchFn(url, init);
        const text = await response.text();
        let parsed: unknown = undefined;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text);
          } catch {
            if (response.ok) {
              throw new ApiError(`Malformed JSON response (${response.status})`, response.status, text);
            }
            parsed = text;
          }
        }
        if (response.ok) {
          return parsed as T;
        }
        const retryable =
          response.status === 429 ||
          response.status === 502 ||
          response.status === 503 ||
          response.status === 504;
        if (retryable && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const wait = retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : this.baseDelayMs * (attempt + 1);
          await delay(wait);
          continue;
        }
        throw new ApiError(`HTTP ${response.status}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (error instanceof ApiError && error.status < 500 && error.status !== 429) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await delay(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
      }
    }
    throw lastError;
  }

  /** Lists all of the available Storage Rest API operations. */
  async listOperations(): Promise<OperationListResult | undefined> {
    return this.request<OperationListResult | undefined>("GET", "/providers/Microsoft.Storage/operations");
  }

  /** Checks that the storage account name is valid and is not already in use. */
  async checkNameAvailability(
    params: CheckNameAvailabilityParams
  ): Promise<CheckNameAvailabilityResult | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    return this.request<CheckNameAvailabilityResult | undefined>(
      "POST",
      buildPath("/subscriptions/{subscriptionId}/providers/Microsoft.Storage/checkNameAvailability", {
        subscriptionId,
      }),
      params.body
    );
  }

  /** Gets the current usage count and the limit for the resources of the location. */
  async listUsagesByLocation(params: ListByLocationParams): Promise<UsageListResult | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const location = requireValue("location", params.location);
    return this.request<UsageListResult | undefined>(
      "GET",
      buildPath("/subscriptions/{subscriptionId}/providers/Microsoft.Storage/locations/{location}/usages", {
        subscriptionId,
        location,
      })
    );
  }

  /** Lists the available SKUs supported by Microsoft.Storage for a subscription. */
  async listSkus(params: SubscriptionScope): Promise<StorageSkuListResult | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    return this.request<StorageSkuListResult | undefined>(
      "GET",
      buildPath("/subscriptions/{subscriptionId}/providers/Microsoft.Storage/skus", { subscriptionId })
    );
  }

  /** Lists all the storage accounts available under the subscription. */
  async listAccounts(params: SubscriptionScope): Promise<StorageAccountListResult | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    return this.request<StorageAccountListResult | undefined>(
      "GET",
      buildPath("/subscriptions/{subscriptionId}/providers/Microsoft.Storage/storageAccounts", { subscriptionId })
    );
  }

  /** Gets the current usage count and the limit for the resources under the subscription. */
  async listUsages(params: SubscriptionScope): Promise<UsageListResult | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    return this.request<UsageListResult | undefined>(
      "GET",
      buildPath("/subscriptions/{subscriptionId}/providers/Microsoft.Storage/usages", { subscriptionId })
    );
  }

  /** Lists all the storage accounts available under the given resource group. */
  async listAccountsByResourceGroup(
    params: ResourceGroupScope
  ): Promise<StorageAccountListResult | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    return this.request<StorageAccountListResult | undefined>(
      "GET",
      buildPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts",
        { subscriptionId, resourceGroupName }
      )
    );
  }

  /** Deletes a storage account in Microsoft Azure. */
  async deleteAccount(params: AccountScope): Promise<void> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const accountName = requireValue("accountName", params.accountName);
    await this.request<undefined>("DELETE", buildPath(ACCOUNT_PATH, { subscriptionId, resourceGroupName, accountName }));
  }

  /** Returns the properties for the specified storage account. */
  async getAccount(params: AccountScope): Promise<StorageAccount | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const accountName = requireValue("accountName", params.accountName);
    return this.request<StorageAccount | undefined>(
      "GET",
      buildPath(ACCOUNT_PATH, { subscriptionId, resourceGroupName, accountName })
    );
  }

  /** Updates the SKU, encryption, access tier or tags for a storage account. */
  async updateAccount(params: UpdateAccountParams): Promise<StorageAccount | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const accountName = requireValue("accountName", params.accountName);
    if (params.body === undefined || params.body === null) {
      throw new Error("body is required");
    }
    return this.request<StorageAccount | undefined>(
      "PATCH",
      buildPath(ACCOUNT_PATH, { subscriptionId, resourceGroupName, accountName }),
      params.body
    );
  }

  /** Asynchronously creates a new storage account with the specified parameters. */
  async createAccount(params: CreateAccountParams): Promise<StorageAccount | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const accountName = requireValue("accountName", params.accountName);
    if (params.body === undefined || params.body === null) {
      throw new Error("body is required");
    }
    return this.request<StorageAccount | undefined>(
      "PUT",
      buildPath(ACCOUNT_PATH, { subscriptionId, resourceGroupName, accountName }),
      params.body
    );
  }

  /** Lists SAS credentials of a storage account. */
  async listAccountSas(params: ListAccountSasParams): Promise<ListAccountSasResponse | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const accountName = requireValue("accountName", params.accountName);
    return this.request<ListAccountSasResponse | undefined>(
      "POST",
      buildPath(`${ACCOUNT_PATH}/ListAccountSas`, { subscriptionId, resourceGroupName, accountName }),
      params.body
    );
  }

  /** Lists service SAS credentials of a specific resource. */
  async listServiceSas(params: ListServiceSasParams): Promise<ListServiceSasResponse | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const accountName = requireValue("accountName", params.accountName);
    return this.request<ListServiceSasResponse | undefined>(
      "POST",
      buildPath(`${ACCOUNT_PATH}/ListServiceSas`, { subscriptionId, resourceGroupName, accountName }),
      params.body
    );
  }

  /** Lists the access keys for the specified storage account. */
  async listKeys(params: AccountScope): Promise<StorageAccountListKeysResult | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const accountName = requireValue("accountName", params.accountName);
    return this.request<StorageAccountListKeysResult | undefined>(
      "POST",
      buildPath(`${ACCOUNT_PATH}/listKeys`, { subscriptionId, resourceGroupName, accountName })
    );
  }

  /** Regenerates one of the access keys for the specified storage account. */
  async regenerateKey(params: RegenerateKeyParams): Promise<StorageAccountListKeysResult | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const accountName = requireValue("accountName", params.accountName);
    return this.request<StorageAccountListKeysResult | undefined>(
      "POST",
      buildPath(`${ACCOUNT_PATH}/regenerateKey`, { subscriptionId, resourceGroupName, accountName }),
      params.body
    );
  }
}

export function createClient(options: ClientOptions = {}): StorageClient {
  return new StorageClient(options);
}
