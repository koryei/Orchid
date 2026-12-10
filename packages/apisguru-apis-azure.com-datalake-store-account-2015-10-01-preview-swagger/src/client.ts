/**
 * Zero-dependency TypeScript SDK for the Azure Data Lake Store Account
 * Management API (`apisguru-apis-azure.com-datalake-store-account-2015-10-01-preview-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SUBSCRIPTION_ACCOUNTS = "/subscriptions/{subscriptionId}/providers/Microsoft.DataLakeStore/accounts";
const RESOURCE_GROUP_ACCOUNTS =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataLakeStore/accounts";
const ACCOUNTS_PATH = "/providers/Microsoft.DataLakeStore/accounts";

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: SUBSCRIPTION_ACCOUNTS, operationId: "Account_List" },
  { method: "GET", path: RESOURCE_GROUP_ACCOUNTS, operationId: "Account_ListByResourceGroup" },
  { method: "DELETE", path: `${RESOURCE_GROUP_ACCOUNTS}/{accountName}`, operationId: "Account_Delete" },
  { method: "GET", path: `${RESOURCE_GROUP_ACCOUNTS}/{accountName}`, operationId: "Account_Get" },
  { method: "POST", path: `${RESOURCE_GROUP_ACCOUNTS}/{accountName}/enableKeyVault`, operationId: "Account_EnableKeyVault" },
  { method: "GET", path: `${RESOURCE_GROUP_ACCOUNTS}/{accountName}/firewallRules`, operationId: "Account_ListFirewallRules" },
  {
    method: "DELETE",
    path: `${RESOURCE_GROUP_ACCOUNTS}/{accountName}/firewallRules/{firewallRuleName}`,
    operationId: "Account_DeleteFirewallRule",
  },
  {
    method: "GET",
    path: `${RESOURCE_GROUP_ACCOUNTS}/{accountName}/firewallRules/{firewallRuleName}`,
    operationId: "Account_GetFirewallRule",
  },
  {
    method: "PUT",
    path: `${RESOURCE_GROUP_ACCOUNTS}/{accountName}/firewallRules/{name}`,
    operationId: "Account_CreateOrUpdateFirewallRule",
  },
  { method: "PATCH", path: `${RESOURCE_GROUP_ACCOUNTS}/{name}`, operationId: "Account_Update" },
  { method: "PUT", path: `${RESOURCE_GROUP_ACCOUNTS}/{name}`, operationId: "Account_Create" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** The encryption configuration currently used by the account. */
export interface EncryptionConfig {
  readonly keyVaultMetaInfo?: KeyVaultMetaInfo;
  readonly type?: "UserManaged" | "ServiceManaged";
}

/** The encryption identity used by the account. */
export interface EncryptionIdentity {
  readonly principalId?: string;
  readonly tenantId?: string;
  readonly type?: "SystemAssigned";
}

/** Metadata describing the user managed Key Vault key. */
export interface KeyVaultMetaInfo {
  readonly encryptionKeyName?: string;
  readonly encryptionKeyVersion?: string;
  readonly keyVaultResourceId?: string;
}

/** Data Lake Store account properties information. */
export interface DataLakeStoreAccountProperties {
  readonly creationTime?: string;
  readonly defaultGroup?: string;
  readonly encryptionConfig?: EncryptionConfig;
  readonly encryptionProvisioningState?: "Creating" | "Succeeded";
  readonly encryptionState?: "Enabled" | "Disabled";
  readonly endpoint?: string;
  readonly lastModifiedTime?: string;
  readonly provisioningState?:
    | "Failed"
    | "Creating"
    | "Running"
    | "Succeeded"
    | "Patching"
    | "Suspending"
    | "Resuming"
    | "Deleting"
    | "Deleted";
  readonly state?: "active" | "suspended";
}

/** Data Lake Store account information. */
export interface DataLakeStoreAccount {
  readonly id?: string;
  readonly identity?: EncryptionIdentity;
  readonly location?: string;
  readonly name?: string;
  readonly properties?: DataLakeStoreAccountProperties;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** Data Lake Store account list information response. */
export interface DataLakeStoreAccountListResult {
  readonly count?: number;
  readonly nextLink?: string;
  readonly value?: readonly DataLakeStoreAccount[];
}

/** Data Lake Store firewall rule properties information. */
export interface FirewallRuleProperties {
  readonly endIpAddress?: string;
  readonly startIpAddress?: string;
}

/** Data Lake Store firewall rule information. */
export interface FirewallRule {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly properties?: FirewallRuleProperties;
  readonly type?: string;
}

/** Data Lake Store firewall rule list information. */
export interface DataLakeStoreFirewallRuleListResult {
  readonly count?: number;
  readonly nextLink?: string;
  readonly value?: readonly FirewallRule[];
}

/** Data Lake Store error details information. */
export interface ErrorDetails {
  readonly code?: string;
  readonly message?: string;
  readonly target?: string;
}

/** Data Lake Store inner error information. */
export interface InnerError {
  readonly context?: string;
  readonly trace?: string;
}

/** Data Lake Store error information. */
export interface DataLakeStoreError {
  readonly code?: string;
  readonly details?: readonly ErrorDetails[];
  readonly innerError?: InnerError;
  readonly message?: string;
  readonly target?: string;
}

/** Status of an asynchronous Azure operation. */
export interface AzureAsyncOperationResult {
  readonly error?: DataLakeStoreError;
  readonly status?: "InProgress" | "Succeeded" | "Failed";
}

/** OData query options accepted by the account collection operations. */
export interface AccountListParams {
  readonly subscriptionId?: string;
  readonly filter?: string;
  readonly top?: number;
  readonly skip?: number;
  readonly expand?: string;
  readonly select?: string;
  readonly orderby?: string;
  readonly count?: boolean;
  readonly search?: string;
  readonly format?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the OpenAPI server `https://management.azure.com`. */
  baseUrl?: string;
  /** Default subscription id used when a call omits it. */
  subscriptionId?: string;
  /** ARM api-version query value, defaults to `2015-10-01-preview`. */
  apiVersion?: string;
  /** Bearer token sent as `Authorization: Bearer <token>`. */
  accessToken?: string;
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
const DEFAULT_API_VERSION = "2015-10-01-preview";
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

function segment(value: string): string {
  const encoded = encodeURIComponent(value);
  if (encoded.length === 0 || encoded === "." || encoded === "..") {
    throw new Error(`Invalid path segment: ${value}`);
  }
  return encoded;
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
 * Typed client for the Azure Data Lake Store Account Management API.
 *
 * @example
 * const client = new OrchidClient({ subscriptionId: "subid", accessToken: token });
 * const accounts = await client.listAccounts();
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
    this.timeoutMs = options.timeoutMs ?? 30_000;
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

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.DataLakeStore/accounts` */
  async listAccounts(params: AccountListParams = {}, options: RequestOptions = {}): Promise<DataLakeStoreAccountListResult> {
    return this.request<DataLakeStoreAccountListResult>(
      "GET",
      `/subscriptions/${this.subscription(params.subscriptionId)}${ACCOUNTS_PATH}`,
      accountQuery(params),
      undefined,
      options
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.DataLakeStore/accounts` */
  async listAccountsByResourceGroup(
    resourceGroupName: string,
    params: AccountListParams = {},
    options: RequestOptions = {}
  ): Promise<DataLakeStoreAccountListResult> {
    return this.request<DataLakeStoreAccountListResult>(
      "GET",
      `/subscriptions/${this.subscription(params.subscriptionId)}/resourceGroups/${segment(
        resourceGroupName
      )}${ACCOUNTS_PATH}`,
      accountQuery(params),
      undefined,
      options
    );
  }

  /** `GET .../accounts/{accountName}` */
  async getAccount(
    resourceGroupName: string,
    accountName: string,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<DataLakeStoreAccount> {
    return this.request<DataLakeStoreAccount>(
      "GET",
      this.accountPath(resourceGroupName, accountName, subscriptionId),
      {},
      undefined,
      options
    );
  }

  /** `DELETE .../accounts/{accountName}` */
  async deleteAccount(
    resourceGroupName: string,
    accountName: string,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      this.accountPath(resourceGroupName, accountName, subscriptionId),
      {},
      undefined,
      options
    );
  }

  /** `PUT .../accounts/{name}` */
  async createAccount(
    resourceGroupName: string,
    name: string,
    body: DataLakeStoreAccount,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<DataLakeStoreAccount> {
    return this.request<DataLakeStoreAccount>(
      "PUT",
      this.accountPath(resourceGroupName, name, subscriptionId),
      {},
      body,
      options
    );
  }

  /** `PATCH .../accounts/{name}` */
  async updateAccount(
    resourceGroupName: string,
    name: string,
    body: DataLakeStoreAccount,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<DataLakeStoreAccount> {
    return this.request<DataLakeStoreAccount>(
      "PATCH",
      this.accountPath(resourceGroupName, name, subscriptionId),
      {},
      body,
      options
    );
  }

  /** `POST .../accounts/{accountName}/enableKeyVault` */
  async enableKeyVault(
    resourceGroupName: string,
    accountName: string,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>(
      "POST",
      `${this.accountPath(resourceGroupName, accountName, subscriptionId)}/enableKeyVault`,
      {},
      undefined,
      options
    );
  }

  /** `GET .../accounts/{accountName}/firewallRules` */
  async listFirewallRules(
    resourceGroupName: string,
    accountName: string,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<DataLakeStoreFirewallRuleListResult> {
    return this.request<DataLakeStoreFirewallRuleListResult>(
      "GET",
      `${this.accountPath(resourceGroupName, accountName, subscriptionId)}/firewallRules`,
      {},
      undefined,
      options
    );
  }

  /** `GET .../accounts/{accountName}/firewallRules/{firewallRuleName}` */
  async getFirewallRule(
    resourceGroupName: string,
    accountName: string,
    firewallRuleName: string,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<FirewallRule> {
    return this.request<FirewallRule>(
      "GET",
      this.firewallRulePath(resourceGroupName, accountName, firewallRuleName, subscriptionId),
      {},
      undefined,
      options
    );
  }

  /** `DELETE .../accounts/{accountName}/firewallRules/{firewallRuleName}` */
  async deleteFirewallRule(
    resourceGroupName: string,
    accountName: string,
    firewallRuleName: string,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      this.firewallRulePath(resourceGroupName, accountName, firewallRuleName, subscriptionId),
      {},
      undefined,
      options
    );
  }

  /** `PUT .../accounts/{accountName}/firewallRules/{name}` */
  async createOrUpdateFirewallRule(
    resourceGroupName: string,
    accountName: string,
    name: string,
    body: FirewallRule,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<FirewallRule> {
    return this.request<FirewallRule>(
      "PUT",
      this.firewallRulePath(resourceGroupName, accountName, name, subscriptionId),
      {},
      body,
      options
    );
  }

  private accountPath(resourceGroupName: string, accountName: string, subscriptionId?: string): string {
    return `/subscriptions/${this.subscription(subscriptionId)}/resourceGroups/${segment(
      resourceGroupName
    )}${ACCOUNTS_PATH}/${segment(accountName)}`;
  }

  private firewallRulePath(
    resourceGroupName: string,
    accountName: string,
    firewallRuleName: string,
    subscriptionId?: string
  ): string {
    return `${this.accountPath(resourceGroupName, accountName, subscriptionId)}/firewallRules/${segment(firewallRuleName)}`;
  }

  /** Resolve the subscription id, preferring the per-call override. */
  private subscription(override?: string): string {
    const resolved = override ?? this.subscriptionId;
    if (resolved === undefined || resolved.length === 0) {
      throw new Error("subscriptionId is required");
    }
    return segment(resolved);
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
        let payload: string | undefined;
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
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

function accountQuery(params: AccountListParams): Record<string, QueryValue> {
  return {
    $filter: params.filter,
    $top: params.top,
    $skip: params.skip,
    $expand: params.expand,
    $select: params.select,
    $orderby: params.orderby,
    $count: params.count,
    $search: params.search,
    $format: params.format,
  };
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
