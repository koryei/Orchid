/**
 * Zero-dependency TypeScript SDK for the Azure Storage Management API
 * (`apisguru-apis-azure.com-storage-2018-03-01-preview-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const ACCOUNTS_PATH = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts";
const ACCOUNT_PATH = `${ACCOUNTS_PATH}/{accountName}`;
const POLICIES_PATH = `${ACCOUNT_PATH}/managementPolicies/{managementPolicyName}`;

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
    operationId: "Usages_List",
  },
  { method: "GET", path: ACCOUNTS_PATH, operationId: "StorageAccounts_ListByResourceGroup" },
  { method: "DELETE", path: ACCOUNT_PATH, operationId: "StorageAccounts_Delete" },
  { method: "GET", path: ACCOUNT_PATH, operationId: "StorageAccounts_GetProperties" },
  { method: "PATCH", path: ACCOUNT_PATH, operationId: "StorageAccounts_Update" },
  { method: "PUT", path: ACCOUNT_PATH, operationId: "StorageAccounts_Create" },
  { method: "POST", path: `${ACCOUNT_PATH}/ListAccountSas`, operationId: "StorageAccounts_ListAccountSAS" },
  { method: "POST", path: `${ACCOUNT_PATH}/ListServiceSas`, operationId: "StorageAccounts_ListServiceSAS" },
  { method: "POST", path: `${ACCOUNT_PATH}/listKeys`, operationId: "StorageAccounts_ListKeys" },
  { method: "DELETE", path: POLICIES_PATH, operationId: "StorageAccounts_DeleteManagementPolicies" },
  { method: "GET", path: POLICIES_PATH, operationId: "StorageAccounts_GetManagementPolicies" },
  { method: "PUT", path: POLICIES_PATH, operationId: "StorageAccounts_CreateOrUpdateManagementPolicies" },
  { method: "POST", path: `${ACCOUNT_PATH}/regenerateKey`, operationId: "StorageAccounts_RegenerateKey" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Arbitrary JSON payload accepted or returned by the Storage RP. */
export type JsonValue = string | number | boolean | null | JsonObject | readonly JsonValue[];

/** JSON object shape. */
export interface JsonObject {
  readonly [key: string]: JsonValue | undefined;
}

/** Scalar string map used for resource tags. */
export type TagsObject = Record<string, string>;

/** The SKU of the storage account. */
export interface Sku {
  readonly name?: string;
  readonly tier?: string;
  readonly kind?: string;
  readonly locations?: readonly string[];
  readonly capabilities?: readonly { readonly name?: string; readonly value?: string }[];
  readonly restrictions?: readonly {
    readonly type?: string;
    readonly values?: readonly string[];
    readonly reasonCode?: string;
  }[];
  readonly resourceType?: string;
}

/** Identity assigned to the storage account. */
export interface Identity {
  readonly principalId?: string;
  readonly tenantId?: string;
  readonly type?: string;
}

/** Custom domain assigned to the storage account. */
export interface CustomDomain {
  readonly name: string;
  readonly useSubDomainName?: boolean;
}

/** Encryption settings of the storage account. */
export interface Encryption {
  readonly keySource?: string;
  readonly keyvaultproperties?: {
    readonly keyname?: string;
    readonly keyvaulturi?: string;
    readonly keyversion?: string;
  };
  readonly services?: {
    readonly blob?: { readonly enabled?: boolean; readonly lastEnabledTime?: string };
    readonly file?: { readonly enabled?: boolean; readonly lastEnabledTime?: string };
    readonly queue?: { readonly enabled?: boolean; readonly lastEnabledTime?: string };
    readonly table?: { readonly enabled?: boolean; readonly lastEnabledTime?: string };
  };
}

/** Endpoints of a storage account. */
export interface Endpoints {
  readonly blob?: string;
  readonly dfs?: string;
  readonly file?: string;
  readonly queue?: string;
  readonly table?: string;
  readonly web?: string;
}

/** Network rule set of a storage account. */
export interface NetworkRuleSet {
  readonly bypass?: string;
  readonly defaultAction: string;
  readonly ipRules?: readonly { readonly action?: string; readonly value: string }[];
  readonly virtualNetworkRules?: readonly {
    readonly action?: string;
    readonly id: string;
    readonly state?: string;
  }[];
}

/** Mutable properties of a storage account. */
export interface StorageAccountProperties {
  readonly accessTier?: string;
  readonly creationTime?: string;
  readonly customDomain?: CustomDomain;
  readonly encryption?: Encryption;
  readonly isHnsEnabled?: boolean;
  readonly lastGeoFailoverTime?: string;
  readonly networkAcls?: NetworkRuleSet;
  readonly primaryEndpoints?: Endpoints;
  readonly primaryLocation?: string;
  readonly provisioningState?: string;
  readonly secondaryEndpoints?: Endpoints;
  readonly secondaryLocation?: string;
  readonly statusOfPrimary?: string;
  readonly statusOfSecondary?: string;
  readonly supportsHttpsTrafficOnly?: boolean;
}

/** A storage account resource. */
export interface StorageAccount {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly location: string;
  readonly tags?: TagsObject;
  readonly kind?: string;
  readonly sku?: Sku;
  readonly identity?: Identity;
  readonly properties?: StorageAccountProperties;
}

/** List of storage accounts. */
export interface StorageAccountListResult {
  readonly value?: readonly StorageAccount[];
}

/** An access key of the storage account. */
export interface StorageAccountKey {
  readonly keyName?: string;
  readonly permissions?: string;
  readonly value?: string;
}

/** Response of the listKeys and regenerateKey operations. */
export interface StorageAccountListKeysResult {
  readonly keys?: readonly StorageAccountKey[];
}

/** Parameters used to check name availability. */
export interface StorageAccountCheckNameAvailabilityParameters {
  readonly name: string;
  readonly type: "Microsoft.Storage/storageAccounts";
}

/** Response of the check name availability operation. */
export interface CheckNameAvailabilityResult {
  readonly message?: string;
  readonly nameAvailable?: boolean;
  readonly reason?: string;
}

/** Parameters used to create a storage account. */
export interface StorageAccountCreateParameters {
  readonly location: string;
  readonly sku: Sku;
  readonly kind: "Storage" | "StorageV2" | "BlobStorage";
  readonly tags?: TagsObject;
  readonly identity?: Identity;
  readonly properties?: {
    readonly accessTier?: string;
    readonly customDomain?: CustomDomain;
    readonly encryption?: Encryption;
    readonly isHnsEnabled?: boolean;
    readonly networkAcls?: NetworkRuleSet;
    readonly supportsHttpsTrafficOnly?: boolean;
  };
}

/** Parameters used to update a storage account. */
export interface StorageAccountUpdateParameters {
  readonly tags?: TagsObject;
  readonly kind?: "Storage" | "StorageV2" | "BlobStorage";
  readonly sku?: Sku;
  readonly identity?: Identity;
  readonly properties?: {
    readonly accessTier?: string;
    readonly customDomain?: CustomDomain;
    readonly encryption?: Encryption;
    readonly networkAcls?: NetworkRuleSet;
    readonly supportsHttpsTrafficOnly?: boolean;
  };
}

/** Parameters of the ListAccountSas operation. */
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

/** Response of the ListAccountSas operation. */
export interface ListAccountSasResponse {
  readonly accountSasToken?: string;
}

/** Parameters of the ListServiceSas operation. */
export interface ServiceSasParameters {
  readonly canonicalizedResource: string;
  readonly signedResource?: string;
  readonly signedPermission?: string;
  readonly signedExpiry?: string;
  readonly signedStart?: string;
  readonly signedIdentifier?: string;
  readonly signedIp?: string;
  readonly signedProtocol?: string;
  readonly startPk?: string;
  readonly startRk?: string;
  readonly endPk?: string;
  readonly endRk?: string;
  readonly keyToSign?: string;
  readonly rscc?: string;
  readonly rscd?: string;
  readonly rsce?: string;
  readonly rscl?: string;
  readonly rsct?: string;
}

/** Response of the ListServiceSas operation. */
export interface ListServiceSasResponse {
  readonly serviceSasToken?: string;
}

/** Parameters of the regenerateKey operation. */
export interface StorageAccountRegenerateKeyParameters {
  readonly keyName: string;
}

/** Storage account management policies payload. */
export interface ManagementPoliciesRules {
  readonly policy?: JsonObject;
}

/** ManagementPolicies rules set parameter. */
export interface ManagementPoliciesRulesSetParameter {
  readonly properties?: ManagementPoliciesRules;
}

/** Management policies resource. */
export interface StorageAccountManagementPolicies {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: ManagementPoliciesRules & { readonly lastModifiedTime?: string };
}

/** One usage entry for a subscription or location. */
export interface Usage {
  readonly currentValue?: number;
  readonly limit?: number;
  readonly name?: { readonly localizedValue?: string; readonly value?: string };
  readonly unit?: string;
}

/** Response of the usages operations. */
export interface UsageListResult {
  readonly value?: readonly Usage[];
}

/** Response of the SKUs operation. */
export interface StorageSkuListResult {
  readonly value?: readonly Sku[];
}

/** One Storage RP operation definition. */
export interface Operation {
  readonly name?: string;
  readonly origin?: string;
  readonly display?: {
    readonly description?: string;
    readonly operation?: string;
    readonly provider?: string;
    readonly resource?: string;
  };
  readonly properties?: {
    readonly serviceSpecification?: {
      readonly metricSpecifications?: readonly JsonObject[];
    };
  };
}

/** Response of the operations list. */
export interface OperationListResult {
  readonly value?: readonly Operation[];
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

/** Parameters addressing a subscription-scoped collection. */
export interface SubscriptionParams {
  subscriptionId: string;
  apiVersion?: string;
}

/** Parameters addressing a storage account. */
export interface StorageAccountParams {
  subscriptionId: string;
  resourceGroupName: string;
  accountName: string;
  apiVersion?: string;
}

/** Parameters addressing a management policy. */
export interface ManagementPolicyParams extends StorageAccountParams {
  managementPolicyName: string;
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
const DEFAULT_API_VERSION = "2018-03-01-preview";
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
    if (relative.startsWith("//") || /^\/[a-z][a-z0-9+.-]*:/i.test(relative)) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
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

  /** `GET /providers/Microsoft.Storage/operations` — list Storage RP operations. */
  async operationsList(
    params: { apiVersion?: string } = {},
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

  /** `POST .../checkNameAvailability` — check the storage account name. */
  async storageAccountsCheckNameAvailability(
    params: SubscriptionParams & { body: StorageAccountCheckNameAvailabilityParameters },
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

  /** `GET .../storageAccounts` under a subscription. */
  async storageAccountsList(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<StorageAccountListResult> {
    return this.request<StorageAccountListResult>(
      "GET",
      this.subPath(params, "/storageAccounts"),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../skus` under a subscription. */
  async skusList(params: SubscriptionParams, options: RequestOptions = {}): Promise<StorageSkuListResult> {
    return this.request<StorageSkuListResult>(
      "GET",
      this.subPath(params, "/skus"),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../usages` under a subscription. */
  async usagesList(params: SubscriptionParams, options: RequestOptions = {}): Promise<UsageListResult> {
    return this.request<UsageListResult>(
      "GET",
      this.subPath(params, "/usages"),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../locations/{location}/usages` under a subscription. */
  async usagesListByLocation(
    params: SubscriptionParams & { location: string },
    options: RequestOptions = {}
  ): Promise<UsageListResult> {
    return this.request<UsageListResult>(
      "GET",
      this.subPath(params, `/locations/${encodeSegment(params.location, "location")}/usages`),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../storageAccounts` under a resource group. */
  async storageAccountsListByResourceGroup(
    params: Omit<StorageAccountParams, "accountName">,
    options: RequestOptions = {}
  ): Promise<StorageAccountListResult> {
    return this.request<StorageAccountListResult>(
      "GET",
      this.groupPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../storageAccounts/{accountName}` — account properties. */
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

  /** `PUT .../storageAccounts/{accountName}` — create or update an account. */
  async storageAccountsCreate(
    params: StorageAccountParams & { body: StorageAccountCreateParameters },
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

  /** `PATCH .../storageAccounts/{accountName}` — update an account. */
  async storageAccountsUpdate(
    params: StorageAccountParams & { body: StorageAccountUpdateParameters },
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

  /** `DELETE .../storageAccounts/{accountName}`. */
  async storageAccountsDelete(
    params: StorageAccountParams,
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

  /** `POST .../{accountName}/listKeys`. */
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

  /** `POST .../{accountName}/regenerateKey`. */
  async storageAccountsRegenerateKey(
    params: StorageAccountParams & { body: StorageAccountRegenerateKeyParameters },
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

  /** `POST .../{accountName}/ListAccountSas`. */
  async storageAccountsListAccountSAS(
    params: StorageAccountParams & { body: AccountSasParameters },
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

  /** `POST .../{accountName}/ListServiceSas`. */
  async storageAccountsListServiceSAS(
    params: StorageAccountParams & { body: ServiceSasParameters },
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

  /** `GET .../{accountName}/managementPolicies/{managementPolicyName}`. */
  async storageAccountsGetManagementPolicies(
    params: ManagementPolicyParams,
    options: RequestOptions = {}
  ): Promise<StorageAccountManagementPolicies> {
    return this.request<StorageAccountManagementPolicies>(
      "GET",
      this.policyPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PUT .../{accountName}/managementPolicies/{managementPolicyName}`. */
  async storageAccountsCreateOrUpdateManagementPolicies(
    params: ManagementPolicyParams & { body: ManagementPoliciesRulesSetParameter },
    options: RequestOptions = {}
  ): Promise<StorageAccountManagementPolicies> {
    return this.request<StorageAccountManagementPolicies>(
      "PUT",
      this.policyPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `DELETE .../{accountName}/managementPolicies/{managementPolicyName}`. */
  async storageAccountsDeleteManagementPolicies(
    params: ManagementPolicyParams,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      this.policyPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  private subPath(params: SubscriptionParams, suffix: string): string {
    return `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}/providers/Microsoft.Storage${suffix}`;
  }

  private groupPath(params: Omit<StorageAccountParams, "accountName">): string {
    return (
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      `/resourceGroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}` +
      "/providers/Microsoft.Storage/storageAccounts"
    );
  }

  private accountPath(params: StorageAccountParams): string {
    return `${this.groupPath(params)}/${encodeSegment(params.accountName, "accountName")}`;
  }

  private policyPath(params: ManagementPolicyParams): string {
    return `${this.accountPath(params)}/managementPolicies/${encodeSegment(params.managementPolicyName, "managementPolicyName")}`;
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
