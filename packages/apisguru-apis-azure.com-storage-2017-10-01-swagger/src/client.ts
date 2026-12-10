/**
 * Zero-dependency TypeScript SDK for the Azure Storage Resource Provider
 * (`apisguru-apis-azure.com-storage-2017-10-01-swagger`).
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
  { method: "GET", path: "/providers/Microsoft.Storage/operations", operationId: "Operations_List" },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Storage/checkNameAvailability",
    operationId: "StorageAccounts_CheckNameAvailability",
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

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Error description and code explaining why the storage provider failed. */
export interface ErrorDefinition {
  readonly code: number;
  readonly message: string;
}

/** Display metadata of one storage provider operation. */
export interface OperationsDisplayDefinition {
  readonly operation?: string;
  readonly provider?: string;
  readonly resource?: string;
}

/** Definition object with the name and properties of an operation. */
export interface OperationsDefinition {
  readonly display?: OperationsDisplayDefinition;
  readonly name?: string;
  readonly origin?: string;
}

/** Result of the operations list request. */
export interface OperationListResult {
  readonly value?: readonly OperationsDefinition[];
}

/** The SKU capability information of a storage account offer. */
export interface SkuCapability {
  readonly name?: string;
  readonly value?: string;
}

/** The restriction because of which a SKU cannot be used. */
export interface Restriction {
  readonly reasonCode?: "QuotaId" | "NotAvailableForSubscription";
  readonly type?: string;
  readonly values?: readonly string[];
}

/** The SKU of the storage account. */
export interface Sku {
  readonly capabilities?: readonly SkuCapability[];
  readonly kind?: "Storage" | "StorageV2" | "BlobStorage";
  readonly locations?: readonly string[];
  readonly name?:
    | "Standard_LRS"
    | "Standard_GRS"
    | "Standard_RAGRS"
    | "Standard_ZRS"
    | "Premium_LRS";
  readonly resourceType?: string;
  readonly restrictions?: readonly Restriction[];
  readonly tier?: "Standard" | "Premium";
}

/** The response from the List Storage SKUs operation. */
export interface StorageSkuListResult {
  readonly value?: readonly Sku[];
}

/** The custom domain assigned to a storage account. */
export interface CustomDomain {
  readonly name: string;
  readonly useSubDomainName?: boolean;
}

/** A service that allows server-side encryption to be used. */
export interface EncryptionService {
  readonly enabled?: boolean;
  readonly lastEnabledTime?: string;
}

/** A list of services that support encryption. */
export interface EncryptionServices {
  readonly blob?: EncryptionService;
  readonly file?: EncryptionService;
  readonly queue?: EncryptionService;
  readonly table?: EncryptionService;
}

/** Properties of the key vault used for encryption. */
export interface KeyVaultProperties {
  readonly keyname?: string;
  readonly keyvaulturi?: string;
  readonly keyversion?: string;
}

/** The encryption settings on the storage account. */
export interface Encryption {
  readonly keySource: "Microsoft.Storage" | "Microsoft.Keyvault";
  readonly keyvaultproperties?: KeyVaultProperties;
  readonly services?: EncryptionServices;
}

/** IP rule with a specific IP or IP range in CIDR format. */
export interface IpRule {
  readonly action?: "Allow";
  readonly value: string;
}

/** Virtual network rule. */
export interface VirtualNetworkRule {
  readonly action?: "Allow";
  readonly id: string;
  readonly state?: "provisioning" | "deprovisioning" | "succeeded" | "failed" | "networkSourceDeleted";
}

/** Network rule set of a storage account. */
export interface NetworkRuleSet {
  readonly bypass?: "None" | "Logging" | "Metrics" | "AzureServices";
  readonly defaultAction: "Allow" | "Deny";
  readonly ipRules?: readonly IpRule[];
  readonly virtualNetworkRules?: readonly VirtualNetworkRule[];
}

/** The URIs used to retrieve a public blob, queue, table or file object. */
export interface Endpoints {
  readonly blob?: string;
  readonly file?: string;
  readonly queue?: string;
  readonly table?: string;
}

/** Identity for the storage account resource. */
export interface Identity {
  readonly principalId?: string;
  readonly tenantId?: string;
  readonly type: "SystemAssigned";
}

/** Properties of the storage account. */
export interface StorageAccountProperties {
  readonly accessTier?: "Hot" | "Cool";
  readonly creationTime?: string;
  readonly customDomain?: CustomDomain;
  readonly encryption?: Encryption;
  readonly lastGeoFailoverTime?: string;
  readonly networkAcls?: NetworkRuleSet;
  readonly primaryEndpoints?: Endpoints;
  readonly primaryLocation?: string;
  readonly provisioningState?: "Creating" | "ResolvingDNS" | "Succeeded";
  readonly secondaryEndpoints?: Endpoints;
  readonly secondaryLocation?: string;
  readonly statusOfPrimary?: "available" | "unavailable";
  readonly statusOfSecondary?: "available" | "unavailable";
  readonly supportsHttpsTrafficOnly?: boolean;
}

/** The storage account. */
export interface StorageAccount {
  readonly id?: string;
  readonly identity?: Identity;
  readonly kind?: "Storage" | "StorageV2" | "BlobStorage";
  readonly location?: string;
  readonly name?: string;
  readonly properties?: StorageAccountProperties;
  readonly sku?: Sku;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** The response from the List Storage Accounts operation. */
export interface StorageAccountListResult {
  readonly value?: readonly StorageAccount[];
}

/** The parameters used to check the availability of the storage account name. */
export interface StorageAccountCheckNameAvailabilityParameters {
  readonly name: string;
  readonly type: "Microsoft.Storage/storageAccounts";
}

/** The CheckNameAvailability operation response. */
export interface CheckNameAvailabilityResult {
  readonly message?: string;
  readonly nameAvailable?: boolean;
  readonly reason?: "AccountNameInvalid" | "AlreadyExists";
}

/** The parameters used to create the storage account. */
export interface StorageAccountPropertiesCreateParameters {
  readonly accessTier?: "Hot" | "Cool";
  readonly customDomain?: CustomDomain;
  readonly encryption?: Encryption;
  readonly networkAcls?: NetworkRuleSet;
  readonly supportsHttpsTrafficOnly?: boolean;
}

/** The parameters used when creating a storage account. */
export interface StorageAccountCreateParameters {
  readonly identity?: Identity;
  readonly kind: "Storage" | "StorageV2" | "BlobStorage";
  readonly location: string;
  readonly properties?: StorageAccountPropertiesCreateParameters;
  readonly sku: Sku;
  readonly tags?: Record<string, string>;
}

/** The parameters used when updating a storage account. */
export interface StorageAccountPropertiesUpdateParameters {
  readonly accessTier?: "Hot" | "Cool";
  readonly customDomain?: CustomDomain;
  readonly encryption?: Encryption;
  readonly networkAcls?: NetworkRuleSet;
  readonly supportsHttpsTrafficOnly?: boolean;
}

/** The parameters that can be provided when updating the storage account properties. */
export interface StorageAccountUpdateParameters {
  readonly identity?: Identity;
  readonly kind?: "Storage" | "StorageV2" | "BlobStorage";
  readonly properties?: StorageAccountPropertiesUpdateParameters;
  readonly sku?: Sku;
  readonly tags?: Record<string, string>;
}

/** An access key for the storage account. */
export interface StorageAccountKey {
  readonly keyName?: string;
  readonly permissions?: "Read" | "Full";
  readonly value?: string;
}

/** The response from the ListKeys operation. */
export interface StorageAccountListKeysResult {
  readonly keys?: readonly StorageAccountKey[];
}

/** The parameters used to regenerate a storage account key. */
export interface StorageAccountRegenerateKeyParameters {
  readonly keyName: string;
}

/** The parameters to list SAS credentials of a storage account. */
export interface AccountSasParameters {
  readonly keyToSign?: string;
  readonly signedExpiry: string;
  readonly signedIp?: string;
  readonly signedPermission: "r" | "d" | "w" | "l" | "a" | "c" | "u" | "p";
  readonly signedProtocol?: "https,http" | "https";
  readonly signedResourceTypes: "s" | "c" | "o";
  readonly signedServices: "b" | "q" | "t" | "f";
  readonly signedStart?: string;
}

/** The List SAS credentials operation response. */
export interface ListAccountSasResponse {
  readonly accountSasToken?: string;
}

/** The parameters to list service SAS credentials of a specific resource. */
export interface ServiceSasParameters {
  readonly canonicalizedResource: string;
  readonly endPk?: string;
  readonly endRk?: string;
  readonly keyToSign?: string;
  readonly rscc?: string;
  readonly rscd?: string;
  readonly rsce?: string;
  readonly rscl?: string;
  readonly rsct?: string;
  readonly signedExpiry?: string;
  readonly signedIdentifier?: string;
  readonly signedIp?: string;
  readonly signedPermission?: "r" | "d" | "w" | "l" | "a" | "c" | "u" | "p";
  readonly signedProtocol?: "https,http" | "https";
  readonly signedResource: "b" | "c" | "f" | "s";
  readonly signedStart?: string;
  readonly startPk?: string;
  readonly startRk?: string;
}

/** The List service SAS credentials operation response. */
export interface ListServiceSasResponse {
  readonly serviceSasToken?: string;
}

/** The usage names that can be used; currently limited to StorageAccount. */
export interface UsageName {
  readonly localizedValue?: string;
  readonly value?: string;
}

/** Describes Storage Resource Usage. */
export interface Usage {
  readonly currentValue?: number;
  readonly limit?: number;
  readonly name?: UsageName;
  readonly unit?: "Count" | "Bytes" | "Seconds" | "Percent" | "CountsPerSecond" | "BytesPerSecond";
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

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Options accepted by `Operations_List`. */
export interface OperationsListParams {
  apiVersion?: string;
}

/** Options for subscription-scoped operations. */
export interface SubscriptionParams {
  subscriptionId: string;
  apiVersion?: string;
}

/** Options for resource-group-scoped operations. */
export interface ResourceGroupParams extends SubscriptionParams {
  resourceGroupName: string;
}

/** Options for storage-account-scoped operations. */
export interface StorageAccountParams extends ResourceGroupParams {
  accountName: string;
}

/** Options accepted by `StorageAccounts_CheckNameAvailability`. */
export interface CheckNameAvailabilityParams extends SubscriptionParams {
  body: StorageAccountCheckNameAvailabilityParameters;
}

/** Options accepted by `StorageAccounts_Create`. */
export interface CreateStorageAccountParams extends StorageAccountParams {
  body: StorageAccountCreateParameters;
}

/** Options accepted by `StorageAccounts_Update`. */
export interface UpdateStorageAccountParams extends StorageAccountParams {
  body: StorageAccountUpdateParameters;
}

/** Options accepted by `StorageAccounts_ListAccountSAS`. */
export interface ListAccountSasParams extends StorageAccountParams {
  body: AccountSasParameters;
}

/** Options accepted by `StorageAccounts_ListServiceSAS`. */
export interface ListServiceSasParams extends StorageAccountParams {
  body: ServiceSasParameters;
}

/** Options accepted by `StorageAccounts_RegenerateKey`. */
export interface RegenerateKeyParams extends StorageAccountParams {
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
const DEFAULT_API_VERSION = "2017-10-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const ACCOUNTS_ROOT = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts";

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
 * Typed client for the Azure Storage Resource Provider.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const accounts = await client.storageAccountsList({ subscriptionId: "sub" });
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

  /** `GET /providers/Microsoft.Storage/operations` — list available Storage RP operations. */
  async operationsList(
    params: OperationsListParams = {},
    options: RequestOptions = {}
  ): Promise<OperationListResult> {
    return this.request<OperationListResult>(
      "GET",
      "/providers/Microsoft.Storage/operations",
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Storage/skus` — list available SKUs. */
  async skusList(params: SubscriptionParams, options: RequestOptions = {}): Promise<StorageSkuListResult> {
    return this.request<StorageSkuListResult>(
      "GET",
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}/providers/Microsoft.Storage/skus`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Storage/storageAccounts` — list accounts. */
  async storageAccountsList(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<StorageAccountListResult> {
    return this.request<StorageAccountListResult>(
      "GET",
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}/providers/Microsoft.Storage/storageAccounts`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Storage/usages` — subscription usage. */
  async usageList(params: SubscriptionParams, options: RequestOptions = {}): Promise<UsageListResult> {
    return this.request<UsageListResult>(
      "GET",
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}/providers/Microsoft.Storage/usages`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `POST .../checkNameAvailability` — check storage account name availability. */
  async storageAccountsCheckNameAvailability(
    params: CheckNameAvailabilityParams,
    options: RequestOptions = {}
  ): Promise<CheckNameAvailabilityResult> {
    return this.request<CheckNameAvailabilityResult>(
      "POST",
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}/providers/Microsoft.Storage/checkNameAvailability`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/.../storageAccounts` — list by resource group. */
  async storageAccountsListByResourceGroup(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<StorageAccountListResult> {
    return this.request<StorageAccountListResult>(
      "GET",
      this.groupRoot(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../storageAccounts/{accountName}` — get storage account properties. */
  async storageAccountsGetProperties(
    params: StorageAccountParams,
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

  /** `PUT .../storageAccounts/{accountName}` — create or update a storage account. */
  async storageAccountsCreate(
    params: CreateStorageAccountParams,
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

  /** `PATCH .../storageAccounts/{accountName}` — update SKU, encryption, tier or tags. */
  async storageAccountsUpdate(
    params: UpdateStorageAccountParams,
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

  /** `DELETE .../storageAccounts/{accountName}` — delete a storage account. */
  async storageAccountsDelete(
    params: StorageAccountParams,
    options: RequestOptions = {}
  ): Promise<undefined> {
    return this.request<undefined>(
      "DELETE",
      this.accountPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `POST .../storageAccounts/{accountName}/listKeys` — list access keys. */
  async storageAccountsListKeys(
    params: StorageAccountParams,
    options: RequestOptions = {}
  ): Promise<StorageAccountListKeysResult> {
    return this.request<StorageAccountListKeysResult>(
      "POST",
      `${this.accountPath(params)}/listKeys`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `POST .../storageAccounts/{accountName}/regenerateKey` — regenerate one access key. */
  async storageAccountsRegenerateKey(
    params: RegenerateKeyParams,
    options: RequestOptions = {}
  ): Promise<StorageAccountListKeysResult> {
    return this.request<StorageAccountListKeysResult>(
      "POST",
      `${this.accountPath(params)}/regenerateKey`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `POST .../storageAccounts/{accountName}/ListAccountSas` — list account SAS credentials. */
  async storageAccountsListAccountSas(
    params: ListAccountSasParams,
    options: RequestOptions = {}
  ): Promise<ListAccountSasResponse> {
    return this.request<ListAccountSasResponse>(
      "POST",
      `${this.accountPath(params)}/ListAccountSas`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `POST .../storageAccounts/{accountName}/ListServiceSas` — list service SAS credentials. */
  async storageAccountsListServiceSas(
    params: ListServiceSasParams,
    options: RequestOptions = {}
  ): Promise<ListServiceSasResponse> {
    return this.request<ListServiceSasResponse>(
      "POST",
      `${this.accountPath(params)}/ListServiceSas`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  private groupRoot(params: ResourceGroupParams): string {
    return (
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      `/resourceGroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}` +
      "/providers/Microsoft.Storage/storageAccounts"
    );
  }

  private accountPath(params: StorageAccountParams): string {
    return `${this.groupRoot(params)}/${encodeSegment(params.accountName, "accountName")}`;
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);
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

/** The OpenAPI path template of the storage account collection. */
export const STORAGE_ACCOUNTS_PATH = ACCOUNTS_ROOT;
