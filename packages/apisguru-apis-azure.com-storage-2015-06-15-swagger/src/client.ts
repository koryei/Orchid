/**
 * Zero-dependency TypeScript SDK for the Azure Storage Management API
 * (`apisguru-apis-azure.com-storage-2015-06-15-swagger`).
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
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Storage/checkNameAvailability",
    operationId: "StorageAccounts_CheckNameAvailability",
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

/** Value accepted as a path parameter. */
export type PathValue = string | number | boolean;

/** The type of the storage account. */
export type AccountType = "Standard_LRS" | "Standard_ZRS" | "Standard_GRS" | "Standard_RAGRS" | "Premium_LRS";

/** The status of a storage account location. */
export type AccountStatus = "Available" | "Unavailable";

/** The provisioning state of a storage account. */
export type ProvisioningState = "Creating" | "ResolvingDNS" | "Succeeded";

/** The reason a storage account name could not be used. */
export type Reason = "AccountNameInvalid" | "AlreadyExists";

/** The unit of measurement of a usage entry. */
export type UsageUnit = "Count" | "Bytes" | "Seconds" | "Percent" | "CountsPerSecond" | "BytesPerSecond";

/** Describes a storage resource. */
export interface Resource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly location?: string;
  readonly tags?: Record<string, string>;
}

/** The custom domain assigned to a storage account. */
export interface CustomDomain {
  readonly name: string;
  readonly useSubDomainName?: boolean;
}

/** The URIs used to retrieve a public blob, queue, table or file object. */
export interface Endpoints {
  readonly blob?: string;
  readonly file?: string;
  readonly queue?: string;
  readonly table?: string;
}

/** Properties of the storage account. */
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

/** The storage account. */
export interface StorageAccount extends Resource {
  readonly properties?: StorageAccountProperties;
}

/** Parameters used to check the availability of a storage account name. */
export interface StorageAccountCheckNameAvailabilityParameters {
  readonly name: string;
  readonly type?: string;
}

/** The CheckNameAvailability operation response. */
export interface CheckNameAvailabilityResult {
  readonly message?: string;
  readonly nameAvailable?: boolean;
  readonly reason?: Reason;
}

/** The parameters used to create a storage account. */
export interface StorageAccountPropertiesCreateParameters {
  readonly accountType: AccountType;
}

/** The parameters used when updating a storage account. */
export interface StorageAccountPropertiesUpdateParameters {
  readonly accountType?: AccountType;
  readonly customDomain?: CustomDomain;
}

/** The parameters to provide for the account. */
export interface StorageAccountCreateParameters {
  readonly location: string;
  readonly properties?: StorageAccountPropertiesCreateParameters;
  readonly tags?: Record<string, string>;
}

/** The parameters to update on the account. */
export interface StorageAccountUpdateParameters {
  readonly properties?: StorageAccountPropertiesUpdateParameters;
  readonly tags?: Record<string, string>;
}

/** The parameters used to regenerate a storage account key. */
export interface StorageAccountRegenerateKeyParameters {
  readonly keyName: string;
}

/** The access keys for the storage account. */
export interface StorageAccountKeys {
  readonly key1?: string;
  readonly key2?: string;
}

/** The list storage accounts operation response. */
export interface StorageAccountListResult {
  readonly value?: readonly StorageAccount[];
}

/** The Usage Names. */
export interface UsageName {
  readonly localizedValue?: string;
  readonly value?: string;
}

/** Describes Storage Resource Usage. */
export interface Usage {
  readonly currentValue: number;
  readonly limit: number;
  readonly name: UsageName;
  readonly unit: UsageUnit;
}

/** The List Usages operation response. */
export interface UsageListResult {
  readonly value?: readonly Usage[];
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

/** Parameters identifying one storage account. */
export interface AccountParams {
  readonly resourceGroupName: string;
  readonly accountName: string;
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
const DEFAULT_API_VERSION = "2015-06-15";
const SUBSCRIPTION_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.Storage";
const ACCOUNT_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}";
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
 * Typed client for the Azure Storage Management API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token, subscriptionId });
 * const accounts = await client.listStorageAccounts();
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

  /** `POST .../Microsoft.Storage/checkNameAvailability` — check account name availability. */
  async checkNameAvailability(
    body: StorageAccountCheckNameAvailabilityParameters,
    options: RequestOptions = {}
  ): Promise<CheckNameAvailabilityResult> {
    return this.request<CheckNameAvailabilityResult>(
      "POST",
      `${SUBSCRIPTION_PATH}/checkNameAvailability`,
      {},
      body,
      options
    );
  }

  /** `GET .../Microsoft.Storage/storageAccounts` — list every account in the subscription. */
  async listStorageAccounts(options: RequestOptions = {}): Promise<StorageAccountListResult> {
    return this.request<StorageAccountListResult>(
      "GET",
      `${SUBSCRIPTION_PATH}/storageAccounts`,
      {},
      undefined,
      options
    );
  }

  /** `GET .../Microsoft.Storage/usages` — list usage counts and limits for the subscription. */
  async listUsages(options: RequestOptions = {}): Promise<UsageListResult> {
    return this.request<UsageListResult>("GET", `${SUBSCRIPTION_PATH}/usages`, {}, undefined, options);
  }

  /** `GET .../resourceGroups/{resourceGroupName}/.../storageAccounts` — list accounts in a resource group. */
  async listByResourceGroup(resourceGroupName: string, options: RequestOptions = {}): Promise<StorageAccountListResult> {
    return this.request<StorageAccountListResult>(
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts",
      { resourceGroupName },
      undefined,
      options
    );
  }

  /** `GET .../storageAccounts/{accountName}` — properties of one storage account. */
  async getProperties(params: AccountParams, options: RequestOptions = {}): Promise<StorageAccount> {
    return this.request<StorageAccount>("GET", ACCOUNT_PATH, { ...params }, undefined, options);
  }

  /** `PUT .../storageAccounts/{accountName}` — create or update one storage account. */
  async create(
    params: AccountParams,
    body: StorageAccountCreateParameters,
    options: RequestOptions = {}
  ): Promise<StorageAccount> {
    return this.request<StorageAccount>("PUT", ACCOUNT_PATH, { ...params }, body, options);
  }

  /** `PATCH .../storageAccounts/{accountName}` — update SKU, encryption, tier, tags or domain. */
  async update(
    params: AccountParams,
    body: StorageAccountUpdateParameters,
    options: RequestOptions = {}
  ): Promise<StorageAccount> {
    return this.request<StorageAccount>("PATCH", ACCOUNT_PATH, { ...params }, body, options);
  }

  /** `DELETE .../storageAccounts/{accountName}` — delete one storage account. */
  async deleteAccount(params: AccountParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("DELETE", ACCOUNT_PATH, { ...params }, undefined, options);
  }

  /** `POST .../storageAccounts/{accountName}/listKeys` — list the access keys of one account. */
  async listKeys(params: AccountParams, options: RequestOptions = {}): Promise<StorageAccountKeys> {
    return this.request<StorageAccountKeys>("POST", `${ACCOUNT_PATH}/listKeys`, { ...params }, undefined, options);
  }

  /** `POST .../storageAccounts/{accountName}/regenerateKey` — regenerate one access key. */
  async regenerateKey(
    params: AccountParams,
    body: StorageAccountRegenerateKeyParameters,
    options: RequestOptions = {}
  ): Promise<StorageAccountKeys> {
    return this.request<StorageAccountKeys>("POST", `${ACCOUNT_PATH}/regenerateKey`, { ...params }, body, options);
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
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(pathTemplate, pathParams, {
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
