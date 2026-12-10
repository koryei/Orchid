/**
 * Zero-dependency TypeScript SDK for the Azure Storage Management API
 * (`2015-05-01-preview`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SUBSCRIPTION_PATH = "/subscriptions/{subscriptionId}";
const PROVIDER_PATH = `${SUBSCRIPTION_PATH}/providers/Microsoft.Storage`;
const RESOURCE_GROUP_PATH = `${SUBSCRIPTION_PATH}/resourceGroups/{resourceGroupName}`;
const ACCOUNTS_PATH = `${RESOURCE_GROUP_PATH}/providers/Microsoft.Storage/storageAccounts`;
const ACCOUNT_PATH = `${ACCOUNTS_PATH}/{accountName}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "POST",
    path: `${PROVIDER_PATH}/checkNameAvailability`,
    operationId: "StorageAccounts_CheckNameAvailability",
  },
  { method: "GET", path: `${PROVIDER_PATH}/storageAccounts`, operationId: "StorageAccounts_List" },
  { method: "GET", path: `${PROVIDER_PATH}/usages`, operationId: "Usage_List" },
  {
    method: "GET",
    path: ACCOUNTS_PATH,
    operationId: "StorageAccounts_ListByResourceGroup",
  },
  { method: "DELETE", path: ACCOUNT_PATH, operationId: "StorageAccounts_Delete" },
  { method: "GET", path: ACCOUNT_PATH, operationId: "StorageAccounts_GetProperties" },
  { method: "PATCH", path: ACCOUNT_PATH, operationId: "StorageAccounts_Update" },
  { method: "PUT", path: ACCOUNT_PATH, operationId: "StorageAccounts_Create" },
  { method: "POST", path: `${ACCOUNT_PATH}/listKeys`, operationId: "StorageAccounts_ListKeys" },
  {
    method: "POST",
    path: `${ACCOUNT_PATH}/regenerateKey`,
    operationId: "StorageAccounts_RegenerateKey",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Storage account SKU / replication type. */
export type AccountType =
  | "Standard_LRS"
  | "Standard_ZRS"
  | "Standard_GRS"
  | "Standard_RAGRS"
  | "Premium_LRS";

/** Provisioning state of a storage account. */
export type ProvisioningState = "Creating" | "ResolvingDNS" | "Succeeded";

/** Availability of a storage endpoint. */
export type AccountStatus = "Available" | "Unavailable";

/** Reason a storage account name could not be used. */
export type CheckNameAvailabilityReason = "AccountNameInvalid" | "AlreadyExists";

/** Key name accepted by the regenerate key operation. */
export type KeyName = "key1" | "key2";

/** Unit of a storage usage entry. */
export type UsageUnit =
  | "Count"
  | "Bytes"
  | "Seconds"
  | "Percent"
  | "CountsPerSecond"
  | "BytesPerSecond";

/** Base Azure resource shape. */
export interface Resource {
  readonly id?: string;
  readonly location: string;
  readonly name?: string;
  readonly tags?: Readonly<Record<string, string>>;
  readonly type?: string;
}

/** The custom domain assigned to a storage account. */
export interface CustomDomain {
  readonly name?: string;
  readonly useSubDomainName?: boolean;
}

/** Retrieval endpoints of a storage account. */
export interface Endpoints {
  readonly blob?: string;
  readonly queue?: string;
  readonly table?: string;
}

/** Runtime properties of a storage account. */
export interface StorageAccountProperties {
  readonly accountType?: AccountType;
  readonly creationTime?: string;
  readonly customDomain?: CustomDomain;
  readonly lastGeoFailoverTime?: string;
  readonly primaryEndpoints?: Endpoints;
  readonly primaryLocation?: string;
  readonly provisioningState?: ProvisioningState;
  readonly secondaryEndpoints?: Endpoints;
  readonly secondaryLocation?: string;
  readonly statusOfPrimary?: AccountStatus;
  readonly statusOfSecondary?: AccountStatus;
}

/** A storage account. */
export interface StorageAccount extends Resource {
  readonly properties?: StorageAccountProperties;
}

/** Properties accepted when creating a storage account. */
export interface StorageAccountPropertiesCreateParameters {
  readonly accountType?: AccountType;
}

/** Properties accepted when updating a storage account. */
export interface StorageAccountPropertiesUpdateParameters {
  readonly accountType?: AccountType;
  readonly customDomain?: CustomDomain;
}

/** Parameters used to check storage account name availability. */
export interface StorageAccountCheckNameAvailabilityParameters {
  readonly name?: string;
  readonly type?: string;
}

/** Result of the check name availability operation. */
export interface CheckNameAvailabilityResult {
  readonly message?: string;
  readonly nameAvailable?: boolean;
  readonly reason?: CheckNameAvailabilityReason;
}

/** Access keys of a storage account. */
export interface StorageAccountKeys {
  readonly key1?: string;
  readonly key2?: string;
}

/** Pageable list of storage accounts. */
export interface StorageAccountListResult {
  readonly nextLink?: string;
  readonly value?: readonly StorageAccount[];
}

/** Parameters used to create a storage account. */
export interface StorageAccountCreateParameters extends Resource {
  readonly properties?: StorageAccountPropertiesCreateParameters;
}

/** Parameters used to update a storage account. */
export interface StorageAccountUpdateParameters extends Resource {
  readonly properties?: StorageAccountPropertiesUpdateParameters;
}

/** Parameters used to regenerate a storage account key. */
export interface StorageAccountRegenerateKeyParameters {
  readonly keyName?: KeyName;
}

/** Name of a usage resource. */
export interface UsageName {
  readonly localizedValue?: string;
  readonly value?: string;
}

/** One storage resource usage entry. */
export interface Usage {
  readonly currentValue?: number;
  readonly limit?: number;
  readonly name?: UsageName;
  readonly unit?: UsageUnit;
}

/** Response of the list usages operation. */
export interface UsageListResult {
  readonly value?: readonly Usage[];
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to `https://management.azure.com`. */
  baseUrl?: string;
  /** Default `api-version` query parameter. */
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

/** Parameters shared by subscription-scoped operations. */
export interface SubscriptionParams {
  subscriptionId: string;
  apiVersion?: string;
}

/** Parameters shared by resource-group-scoped operations. */
export interface ResourceGroupParams extends SubscriptionParams {
  resourceGroupName: string;
}

/** Parameters shared by storage-account-scoped operations. */
export interface AccountScopeParams extends ResourceGroupParams {
  accountName: string;
}

/** Parameters accepted by the check name availability operation. */
export interface CheckNameAvailabilityParams extends SubscriptionParams {
  body: StorageAccountCheckNameAvailabilityParameters;
}

/** Parameters accepted by the create operation. */
export interface StorageAccountsCreateParams extends AccountScopeParams {
  body: StorageAccountCreateParameters;
}

/** Parameters accepted by the update operation. */
export interface StorageAccountsUpdateParams extends AccountScopeParams {
  body: StorageAccountUpdateParameters;
}

/** Parameters accepted by the regenerate key operation. */
export interface StorageAccountsRegenerateKeyParams extends AccountScopeParams {
  body: StorageAccountRegenerateKeyParameters;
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
const DEFAULT_API_VERSION = "2015-05-01-preview";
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
 * Typed client for the Azure Storage Management API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const accounts = await client.storageAccountsList({ subscriptionId: "sub-1" });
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

  /** Path of the subscription-scoped provider collection. */
  private subscriptionPath(params: SubscriptionParams): string {
    return `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}`;
  }

  /** Path of the resource-group-scoped storage account collection. */
  private accountsPath(params: ResourceGroupParams): string {
    return (
      `${this.subscriptionPath(params)}/resourceGroups/` +
      `${encodeSegment(params.resourceGroupName, "resourceGroupName")}` +
      "/providers/Microsoft.Storage/storageAccounts"
    );
  }

  /** Path of one storage account. */
  private accountPath(params: AccountScopeParams): string {
    return `${this.accountsPath(params)}/${encodeSegment(params.accountName, "accountName")}`;
  }

  /** `POST .../checkNameAvailability` — checks that an account name is valid and unused. */
  async checkNameAvailability(
    params: CheckNameAvailabilityParams,
    options: RequestOptions = {}
  ): Promise<CheckNameAvailabilityResult> {
    const path = `${this.subscriptionPath(params)}/providers/Microsoft.Storage/checkNameAvailability`;
    return this.request<CheckNameAvailabilityResult>(
      "POST",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `GET .../storageAccounts` — lists every storage account in the subscription. */
  async storageAccountsList(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<StorageAccountListResult> {
    const path = `${this.subscriptionPath(params)}/providers/Microsoft.Storage/storageAccounts`;
    return this.request<StorageAccountListResult>(
      "GET",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../usages` — current usage count and limit of subscription resources. */
  async usageList(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<UsageListResult> {
    const path = `${this.subscriptionPath(params)}/providers/Microsoft.Storage/usages`;
    return this.request<UsageListResult>(
      "GET",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../storageAccounts` (resource group) — lists accounts in one resource group. */
  async storageAccountsListByResourceGroup(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<StorageAccountListResult> {
    return this.request<StorageAccountListResult>(
      "GET",
      this.accountsPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `DELETE .../storageAccounts/{accountName}` — deletes a storage account. */
  async storageAccountsDelete(
    params: AccountScopeParams,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      this.accountPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../storageAccounts/{accountName}` — returns storage account properties. */
  async storageAccountsGetProperties(
    params: AccountScopeParams,
    options: RequestOptions = {}
  ): Promise<StorageAccount> {
    return this.request<StorageAccount>(
      "GET",
      this.accountPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PATCH .../storageAccounts/{accountName}` — updates type, tags or custom domain. */
  async storageAccountsUpdate(
    params: StorageAccountsUpdateParams,
    options: RequestOptions = {}
  ): Promise<StorageAccount> {
    return this.request<StorageAccount>(
      "PATCH",
      this.accountPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `PUT .../storageAccounts/{accountName}` — asynchronously creates a storage account. */
  async storageAccountsCreate(
    params: StorageAccountsCreateParams,
    options: RequestOptions = {}
  ): Promise<StorageAccount> {
    return this.request<StorageAccount>(
      "PUT",
      this.accountPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `POST .../storageAccounts/{accountName}/listKeys` — lists the access keys. */
  async storageAccountsListKeys(
    params: AccountScopeParams,
    options: RequestOptions = {}
  ): Promise<StorageAccountKeys> {
    return this.request<StorageAccountKeys>(
      "POST",
      `${this.accountPath(params)}/listKeys`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `POST .../storageAccounts/{accountName}/regenerateKey` — regenerates an access key. */
  async storageAccountsRegenerateKey(
    params: StorageAccountsRegenerateKeyParams,
    options: RequestOptions = {}
  ): Promise<StorageAccountKeys> {
    return this.request<StorageAccountKeys>(
      "POST",
      `${this.accountPath(params)}/regenerateKey`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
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
