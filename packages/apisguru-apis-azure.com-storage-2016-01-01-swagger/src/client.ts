/**
 * Zero-dependency TypeScript SDK for the Azure Storage Management API
 * (`apisguru-apis-azure.com-storage-2016-01-01-swagger`).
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
const STORAGE_PROVIDER_PATH = `${SUBSCRIPTION_PATH}/providers/Microsoft.Storage`;
const RESOURCE_GROUP_PATH = `${SUBSCRIPTION_PATH}/resourceGroups/{resourceGroupName}`;
const ACCOUNT_COLLECTION_PATH = `${RESOURCE_GROUP_PATH}/providers/Microsoft.Storage/storageAccounts`;
const ACCOUNT_PATH = `${ACCOUNT_COLLECTION_PATH}/{accountName}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "POST",
    path: `${STORAGE_PROVIDER_PATH}/checkNameAvailability`,
    operationId: "StorageAccounts_CheckNameAvailability",
  },
  {
    method: "GET",
    path: `${STORAGE_PROVIDER_PATH}/storageAccounts`,
    operationId: "StorageAccounts_List",
  },
  { method: "GET", path: `${STORAGE_PROVIDER_PATH}/usages`, operationId: "Usage_List" },
  {
    method: "GET",
    path: ACCOUNT_COLLECTION_PATH,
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

/** Storage account SKU names accepted by the API. */
export type SkuName =
  | "Standard_LRS"
  | "Standard_GRS"
  | "Standard_RAGRS"
  | "Standard_ZRS"
  | "Premium_LRS";

/** Storage account SKU tiers reported by the API. */
export type SkuTier = "Standard" | "Premium";

/** Storage account kinds. */
export type Kind = "Storage" | "BlobStorage";

/** Access tiers used for billing on BlobStorage accounts. */
export type AccessTier = "Hot" | "Cool";

/** Access key permissions. */
export type KeyPermission = "READ" | "FULL";

/** Key names accepted by the regenerate-key operation. */
export type KeyName = "key1" | "key2";

/** Reason a storage account name could not be used. */
export type Reason = "AccountNameInvalid" | "AlreadyExists";

/** Provisioning state of a storage account. */
export type ProvisioningState = "Creating" | "ResolvingDNS" | "Succeeded";

/** Availability status of a primary or secondary location. */
export type AccountStatus = "Available" | "Unavailable";

/** Unit of measurement of a usage entry. */
export type UsageUnit = "Count" | "Bytes" | "Seconds" | "Percent" | "CountsPerSecond" | "BytesPerSecond";

/** Base Azure resource shape. */
export interface Resource {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** The SKU of a storage account. */
export interface Sku {
  readonly name: SkuName;
  readonly tier?: SkuTier;
}

/** Endpoint URIs of a storage account. */
export interface Endpoints {
  readonly blob?: string;
  readonly file?: string;
  readonly queue?: string;
  readonly table?: string;
}

/** The custom domain assigned to a storage account. */
export interface CustomDomain {
  readonly name: string;
  readonly useSubDomainName?: boolean;
}

/** Server-side encryption settings of a single service. */
export interface EncryptionService {
  readonly enabled?: boolean;
  readonly lastEnabledTime?: string;
}

/** The services that support encryption. */
export interface EncryptionServices {
  readonly blob?: EncryptionService;
}

/** The encryption settings on the storage account. */
export interface Encryption {
  readonly keySource: "Microsoft.Storage";
  readonly services?: EncryptionServices;
}

/** Properties of an existing storage account. */
export interface StorageAccountProperties {
  readonly accessTier?: AccessTier;
  readonly creationTime?: string;
  readonly customDomain?: CustomDomain;
  readonly encryption?: Encryption;
  readonly lastGeoFailoverTime?: string;
  readonly primaryEndpoints?: Endpoints;
  readonly primaryLocation?: string;
  readonly provisioningState?: ProvisioningState;
  readonly secondaryEndpoints?: Endpoints;
  readonly secondaryLocation?: string;
  readonly statusOfPrimary?: AccountStatus;
  readonly statusOfSecondary?: AccountStatus;
}

/** Properties accepted when creating a storage account. */
export interface StorageAccountPropertiesCreateParameters {
  readonly accessTier?: AccessTier;
  readonly customDomain?: CustomDomain;
  readonly encryption?: Encryption;
}

/** Properties accepted when updating a storage account. */
export interface StorageAccountPropertiesUpdateParameters {
  readonly accessTier?: AccessTier;
  readonly customDomain?: CustomDomain;
  readonly encryption?: Encryption;
}

/** The storage account. */
export interface StorageAccount extends Resource {
  readonly kind?: Kind;
  readonly properties?: StorageAccountProperties;
  readonly sku?: Sku;
}

/** Parameters used to check storage account name availability. */
export interface StorageAccountCheckNameAvailabilityParameters {
  readonly name: string;
  readonly type: "Microsoft.Storage/storageAccounts";
}

/** The CheckNameAvailability operation response. */
export interface CheckNameAvailabilityResult {
  readonly message?: string;
  readonly nameAvailable?: boolean;
  readonly reason?: Reason;
}

/** The parameters used when creating a storage account. */
export interface StorageAccountCreateParameters {
  readonly kind: Kind;
  readonly location: string;
  readonly properties?: StorageAccountPropertiesCreateParameters;
  readonly sku: Sku;
  readonly tags?: Record<string, string>;
}

/** The parameters that can be provided when updating a storage account. */
export interface StorageAccountUpdateParameters {
  readonly properties?: StorageAccountPropertiesUpdateParameters;
  readonly sku?: Sku;
  readonly tags?: Record<string, string>;
}

/** Parameters of the regenerate-key operation. */
export interface StorageAccountRegenerateKeyParameters {
  readonly keyName: KeyName | string;
}

/** An access key for a storage account. */
export interface StorageAccountKey {
  readonly keyName?: string;
  readonly permissions?: KeyPermission;
  readonly value?: string;
}

/** The response from the ListKeys operation. */
export interface StorageAccountListKeysResult {
  readonly keys?: readonly StorageAccountKey[];
}

/** The response from the List Storage Accounts operation. */
export interface StorageAccountListResult {
  readonly value?: readonly StorageAccount[];
}

/** Usage names that can be used; currently limited to StorageAccount. */
export interface UsageName {
  readonly localizedValue?: string;
  readonly value?: string;
}

/** Describes Storage Resource Usage. */
export interface Usage {
  readonly currentValue?: number;
  readonly limit?: number;
  readonly name?: UsageName;
  readonly unit?: UsageUnit;
}

/** The response from the List Usages operation. */
export interface UsageListResult {
  readonly value?: readonly Usage[];
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter (defaults to the spec version). */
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

/** Parameters shared by every operation. */
export interface CommonParams {
  /** The subscription that owns the resources. */
  subscriptionId: string;
  /** Overrides the client `api-version`. */
  apiVersion?: string;
  /** Aborts the in-flight request. */
  signal?: AbortSignal;
}

/** Parameters of the storage accounts collection operations. */
export interface ResourceGroupParams extends CommonParams {
  /** The name of the resource group within the user's subscription. */
  resourceGroupName: string;
}

/** Parameters of the storage account item operations. */
export interface AccountParams extends ResourceGroupParams {
  /** The name of the storage account within the resource group. */
  accountName: string;
}

/** Parameters of `StorageAccounts_CheckNameAvailability`. */
export interface CheckNameAvailabilityParams extends CommonParams {
  /** The storage account name to check. */
  body: StorageAccountCheckNameAvailabilityParameters;
}

/** Parameters of `StorageAccounts_Create`. */
export interface CreateAccountParams extends AccountParams {
  /** The parameters to provide for the created account. */
  body: StorageAccountCreateParameters;
}

/** Parameters of `StorageAccounts_Update`. */
export interface UpdateAccountParams extends AccountParams {
  /** The parameters to provide for the updated account. */
  body: StorageAccountUpdateParameters;
}

/** Parameters of `StorageAccounts_RegenerateKey`. */
export interface RegenerateKeyParams extends AccountParams {
  /** Specifies the name of the key which should be regenerated. */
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
const DEFAULT_API_VERSION = "2016-01-01";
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

function decode<T>(text: string): T {
  if (text.length === 0) {
    return undefined as T;
  }
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new ApiError("Malformed JSON response", 200, text);
  }
}

function headerRecord(headers: Headers): Record<string, string> {
  const out: Record<string, string> = {};
  headers.forEach((value, key) => {
    out[key.toLowerCase()] = value;
  });
  return out;
}

/**
 * Typed client for the Azure Storage Management API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const accounts = await client.listStorageAccounts({ subscriptionId: sub });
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

  /** `POST .../checkNameAvailability` — checks that a storage account name is valid and unused. */
  async checkNameAvailability(
    params: CheckNameAvailabilityParams
  ): Promise<CheckNameAvailabilityResult> {
    return this.json<CheckNameAvailabilityResult>(
      "POST",
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}/providers/Microsoft.Storage/checkNameAvailability`,
      this.query(params),
      params.body,
      params.signal
    );
  }

  /** `GET .../storageAccounts` — lists all storage accounts of the subscription. */
  async listStorageAccounts(params: CommonParams): Promise<StorageAccountListResult> {
    return this.json<StorageAccountListResult>(
      "GET",
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}/providers/Microsoft.Storage/storageAccounts`,
      this.query(params),
      undefined,
      params.signal
    );
  }

  /** `GET .../usages` — gets the current usage count and limit of the subscription. */
  async listUsages(params: CommonParams): Promise<UsageListResult> {
    return this.json<UsageListResult>(
      "GET",
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}/providers/Microsoft.Storage/usages`,
      this.query(params),
      undefined,
      params.signal
    );
  }

  /** `GET .../storageAccounts` (resource group) — lists storage accounts of a resource group. */
  async listStorageAccountsByResourceGroup(
    params: ResourceGroupParams
  ): Promise<StorageAccountListResult> {
    return this.json<StorageAccountListResult>(
      "GET",
      this.collectionPath(params),
      this.query(params),
      undefined,
      params.signal
    );
  }

  /** `DELETE .../storageAccounts/{accountName}` — deletes a storage account. */
  async deleteStorageAccount(params: AccountParams): Promise<void> {
    const response = await this.send(
      "DELETE",
      this.accountPath(params),
      this.query(params),
      undefined,
      params.signal
    );
    await response.text();
  }

  /** `GET .../storageAccounts/{accountName}` — returns the properties of a storage account. */
  async getStorageAccountProperties(params: AccountParams): Promise<StorageAccount> {
    return this.json<StorageAccount>(
      "GET",
      this.accountPath(params),
      this.query(params),
      undefined,
      params.signal
    );
  }

  /** `PATCH .../storageAccounts/{accountName}` — updates a storage account. */
  async updateStorageAccount(params: UpdateAccountParams): Promise<StorageAccount> {
    return this.json<StorageAccount>(
      "PATCH",
      this.accountPath(params),
      this.query(params),
      params.body,
      params.signal
    );
  }

  /** `PUT .../storageAccounts/{accountName}` — creates or replaces a storage account. */
  async createStorageAccount(params: CreateAccountParams): Promise<StorageAccount | undefined> {
    return this.json<StorageAccount | undefined>(
      "PUT",
      this.accountPath(params),
      this.query(params),
      params.body,
      params.signal
    );
  }

  /** `POST .../storageAccounts/{accountName}/listKeys` — lists the access keys of an account. */
  async listKeys(params: AccountParams): Promise<StorageAccountListKeysResult> {
    return this.json<StorageAccountListKeysResult>(
      "POST",
      `${this.accountPath(params)}/listKeys`,
      this.query(params),
      undefined,
      params.signal
    );
  }

  /** `POST .../storageAccounts/{accountName}/regenerateKey` — regenerates one access key. */
  async regenerateKey(params: RegenerateKeyParams): Promise<StorageAccountListKeysResult> {
    return this.json<StorageAccountListKeysResult>(
      "POST",
      `${this.accountPath(params)}/regenerateKey`,
      this.query(params),
      params.body,
      params.signal
    );
  }

  /** Status and headers of the account collection, useful for health checks. */
  async headStorageAccounts(params: ResourceGroupParams): Promise<{
    status: number;
    headers: Record<string, string>;
  }> {
    const response = await this.send(
      "GET",
      this.collectionPath(params),
      this.query(params),
      undefined,
      params.signal
    );
    return { status: response.status, headers: headerRecord(response.headers) };
  }

  private collectionPath(params: ResourceGroupParams): string {
    return `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}/resourceGroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}/providers/Microsoft.Storage/storageAccounts`;
  }

  private accountPath(params: AccountParams): string {
    return `${this.collectionPath(params)}/${encodeSegment(params.accountName, "accountName")}`;
  }

  private query(params: CommonParams): Record<string, QueryValue> {
    return { "api-version": params.apiVersion ?? this.apiVersion };
  }

  private async json<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    signal: AbortSignal | undefined
  ): Promise<T> {
    const response = await this.send(method, path, query, body, signal);
    return decode<T>(await response.text());
  }

  private async send(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    signal: AbortSignal | undefined
  ): Promise<Response> {
    const url = this.buildUrl(path, query);

    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      signal?.addEventListener("abort", forwardAbort, { once: true });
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
        if (response.ok) {
          return response;
        }
        const text = await response.text();
        let parsed: unknown = text;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text) as unknown;
          } catch {
            parsed = text;
          }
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
        signal?.removeEventListener("abort", forwardAbort);
      }
    }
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
