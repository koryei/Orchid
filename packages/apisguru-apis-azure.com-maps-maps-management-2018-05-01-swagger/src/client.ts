/**
 * Zero-dependency TypeScript SDK for the Azure Maps Resource Provider
 * (Microsoft.Maps management plane, api-version 2018-05-01).
 *
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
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
  tokenProvider?: () => string | Promise<string>;
}

export interface RequestOptions {
  query?: Record<string, string | number | boolean | undefined>;
  body?: unknown;
  headers?: Record<string, string>;
}

export interface ErrorDetail {
  code?: string;
  message?: string;
  target?: string;
}

export interface AzureError {
  code?: string;
  message?: string;
  target?: string;
  details?: ErrorDetail[];
}

export interface OperationDisplay {
  description?: string;
  operation?: string;
  provider?: string;
  resource?: string;
}

export interface Operation {
  display?: OperationDisplay;
  name?: string;
  origin?: string;
}

export interface OperationsList {
  value?: Operation[];
}

export interface Sku {
  name: string;
  tier?: string;
}

export interface MapsAccountProperties {
  "x-ms-client-id"?: string;
}

export interface MapsAccount {
  id?: string;
  name?: string;
  type?: string;
  location?: string;
  properties?: MapsAccountProperties;
  sku?: Sku;
  tags?: Record<string, string>;
}

export interface MapsAccountsList {
  value?: MapsAccount[];
}

export interface MapsAccountCreateParameters {
  location: string;
  sku: Sku;
  tags?: Record<string, string>;
}

export interface MapsAccountUpdateParameters {
  sku?: Sku;
  tags?: Record<string, string>;
}

export interface MapsAccountKeys {
  id?: string;
  primaryKey?: string;
  secondaryKey?: string;
}

export interface MapsKeySpecification {
  keyType: "primary" | "secondary";
}

export interface MapsAccountsMoveRequest {
  targetResourceGroup: string;
  resourceIds: string[];
}

export interface AccountPath {
  subscriptionId: string;
  resourceGroupName: string;
  accountName: string;
}

export interface AccountListPath {
  subscriptionId: string;
  resourceGroupName: string;
}

export interface SubscriptionPath {
  subscriptionId: string;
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
  { method: "GET", path: "/providers/Microsoft.Maps/operations", operationId: "Accounts_ListOperations" },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Maps/accounts",
    operationId: "Accounts_ListBySubscription",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/moveResources",
    operationId: "Accounts_Move",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Maps/accounts",
    operationId: "Accounts_ListByResourceGroup",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Maps/accounts/{accountName}",
    operationId: "Accounts_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Maps/accounts/{accountName}",
    operationId: "Accounts_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Maps/accounts/{accountName}",
    operationId: "Accounts_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Maps/accounts/{accountName}",
    operationId: "Accounts_CreateOrUpdate",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Maps/accounts/{accountName}/listKeys",
    operationId: "Accounts_ListKeys",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Maps/accounts/{accountName}/regenerateKey",
    operationId: "Accounts_RegenerateKeys",
  },
];

export const DEFAULT_BASE_URL = "https://management.azure.com";
export const DEFAULT_API_VERSION = "2018-05-01";

function assertSafeBaseUrl(baseUrl: string): URL {
  const url = new URL(baseUrl);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  return url;
}

function encodeSegment(value: string): string {
  if (!value) {
    throw new Error("Path parameter must be a non-empty string");
  }
  return encodeURIComponent(value);
}

function buildUrl(baseUrl: string, path: string, query: Record<string, string | number | boolean | undefined>): string {
  const base = assertSafeBaseUrl(baseUrl);
  const basePath = base.pathname.replace(/\/+$/, "");
  const rel = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${base.origin}${basePath}${rel}`);
  if (url.origin !== base.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== "") {
      url.searchParams.set(key, String(value));
    }
  }
  return url.toString();
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class MapsManagementClient {
  private readonly baseUrl: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;
  private readonly tokenProvider: (() => string | Promise<string>) | undefined;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 30_000;
    this.tokenProvider = options.tokenProvider;
  }

  private async request<T>(method: string, path: string, options: RequestOptions = {}): Promise<T> {
    const query = { "api-version": DEFAULT_API_VERSION, ...(options.query ?? {}) };
    const url = buildUrl(this.baseUrl, path, query);

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.headers)) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      for (const [key, value] of Object.entries(options.headers ?? {})) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      if (!headers.has("Accept")) {
        headers.set("Accept", "application/json");
      }
      if (this.tokenProvider && !headers.has("Authorization")) {
        const token = sanitizeHeaderValue(await this.tokenProvider());
        headers.set("Authorization", `Bearer ${token}`);
      }
      let payload: string | undefined;
      if (options.body !== undefined) {
        payload = JSON.stringify(options.body);
        headers.set("Content-Type", "application/json");
      }

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) init.body = payload;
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
          response.status === 429 || response.status === 502 || response.status === 503 || response.status === 504;
        if (retryable && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const wait = retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : this.baseDelayMs * (attempt + 1);
          await delay(wait);
          continue;
        }
        const azureError = parsed as AzureError | undefined;
        const detail = azureError?.message ? `: ${azureError.message}` : "";
        throw new ApiError(`HTTP ${response.status}${detail}`, response.status, parsed);
      } catch (error) {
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
    throw new Error("Request failed after retries");
  }

  /** List operations available for the Maps Resource Provider. */
  listOperations(): Promise<OperationsList> {
    return this.request<OperationsList>("GET", "/providers/Microsoft.Maps/operations");
  }

  /** Get all Maps Accounts in a subscription. */
  listAccountsBySubscription(params: SubscriptionPath): Promise<MapsAccountsList> {
    const sub = encodeSegment(params.subscriptionId);
    return this.request<MapsAccountsList>("GET", `/subscriptions/${sub}/providers/Microsoft.Maps/accounts`);
  }

  /** Move Maps Accounts between resource groups or subscriptions. */
  async moveAccounts(
    params: AccountListPath,
    body: MapsAccountsMoveRequest,
  ): Promise<Record<string, unknown>> {
    const sub = encodeSegment(params.subscriptionId);
    const rg = encodeSegment(params.resourceGroupName);
    const result = await this.request<Record<string, unknown> | undefined>(
      "POST",
      `/subscriptions/${sub}/resourceGroups/${rg}/moveResources`,
      { body },
    );
    return result ?? {};
  }

  /** Get all Maps Accounts in a resource group. */
  listAccountsByResourceGroup(params: AccountListPath): Promise<MapsAccountsList> {
    const sub = encodeSegment(params.subscriptionId);
    const rg = encodeSegment(params.resourceGroupName);
    return this.request<MapsAccountsList>(
      "GET",
      `/subscriptions/${sub}/resourceGroups/${rg}/providers/Microsoft.Maps/accounts`,
    );
  }

  /** Delete a Maps Account. Resolves to true when the account was deleted. */
  async deleteAccount(params: AccountPath): Promise<boolean> {
    const sub = encodeSegment(params.subscriptionId);
    const rg = encodeSegment(params.resourceGroupName);
    const name = encodeSegment(params.accountName);
    await this.request<void>(
      "DELETE",
      `/subscriptions/${sub}/resourceGroups/${rg}/providers/Microsoft.Maps/accounts/${name}`,
    );
    return true;
  }

  /** Get a Maps Account. */
  getAccount(params: AccountPath): Promise<MapsAccount> {
    const sub = encodeSegment(params.subscriptionId);
    const rg = encodeSegment(params.resourceGroupName);
    const name = encodeSegment(params.accountName);
    return this.request<MapsAccount>(
      "GET",
      `/subscriptions/${sub}/resourceGroups/${rg}/providers/Microsoft.Maps/accounts/${name}`,
    );
  }

  /** Update a Maps Account (sku and tags only). */
  updateAccount(params: AccountPath, body: MapsAccountUpdateParameters): Promise<MapsAccount> {
    const sub = encodeSegment(params.subscriptionId);
    const rg = encodeSegment(params.resourceGroupName);
    const name = encodeSegment(params.accountName);
    return this.request<MapsAccount>(
      "PATCH",
      `/subscriptions/${sub}/resourceGroups/${rg}/providers/Microsoft.Maps/accounts/${name}`,
      { body },
    );
  }

  /** Create or update a Maps Account. */
  createOrUpdateAccount(params: AccountPath, body: MapsAccountCreateParameters): Promise<MapsAccount> {
    const sub = encodeSegment(params.subscriptionId);
    const rg = encodeSegment(params.resourceGroupName);
    const name = encodeSegment(params.accountName);
    return this.request<MapsAccount>(
      "PUT",
      `/subscriptions/${sub}/resourceGroups/${rg}/providers/Microsoft.Maps/accounts/${name}`,
      { body },
    );
  }

  /** List the keys that authenticate against the Maps REST APIs. */
  listKeys(params: AccountPath): Promise<MapsAccountKeys> {
    const sub = encodeSegment(params.subscriptionId);
    const rg = encodeSegment(params.resourceGroupName);
    const name = encodeSegment(params.accountName);
    return this.request<MapsAccountKeys>(
      "POST",
      `/subscriptions/${sub}/resourceGroups/${rg}/providers/Microsoft.Maps/accounts/${name}/listKeys`,
    );
  }

  /** Regenerate the primary or secondary Maps Account key. */
  regenerateKeys(params: AccountPath, body: MapsKeySpecification): Promise<MapsAccountKeys> {
    const sub = encodeSegment(params.subscriptionId);
    const rg = encodeSegment(params.resourceGroupName);
    const name = encodeSegment(params.accountName);
    return this.request<MapsAccountKeys>(
      "POST",
      `/subscriptions/${sub}/resourceGroups/${rg}/providers/Microsoft.Maps/accounts/${name}/regenerateKey`,
      { body },
    );
  }
}

export function createClient(options: ClientOptions = {}): MapsManagementClient {
  return new MapsManagementClient(options);
}
