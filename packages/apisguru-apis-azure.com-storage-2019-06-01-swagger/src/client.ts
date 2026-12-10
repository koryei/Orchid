/**
 * Zero-dependency TypeScript SDK for the Azure Storage management API
 * (`apisguru-apis-azure.com-storage-2019-06-01-swagger`).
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
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}/failover",
    operationId: "StorageAccounts_Failover",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}/listKeys",
    operationId: "StorageAccounts_ListKeys",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}/managementPolicies/{managementPolicyName}",
    operationId: "ManagementPolicies_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}/managementPolicies/{managementPolicyName}",
    operationId: "ManagementPolicies_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}/managementPolicies/{managementPolicyName}",
    operationId: "ManagementPolicies_CreateOrUpdate",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}/privateEndpointConnections/{privateEndpointConnectionName}",
    operationId: "PrivateEndpointConnections_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}/privateEndpointConnections/{privateEndpointConnectionName}",
    operationId: "PrivateEndpointConnections_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}/privateEndpointConnections/{privateEndpointConnectionName}",
    operationId: "PrivateEndpointConnections_Put",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}/privateLinkResources",
    operationId: "PrivateLinkResources_ListByStorageAccount",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}/regenerateKey",
    operationId: "StorageAccounts_RegenerateKey",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}/restoreBlobRanges",
    operationId: "StorageAccounts_RestoreBlobRanges",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}/revokeUserDelegationKeys",
    operationId: "StorageAccounts_RevokeUserDelegationKeys",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number | boolean;

/** Parameters identifying one storage account. */
export interface AccountParams {
  readonly resourceGroupName: string;
  readonly accountName: string;
}

/** Parameters identifying one management policy. */
export interface ManagementPolicyParams extends AccountParams {
  readonly managementPolicyName: string;
}

/** Parameters identifying one private endpoint connection. */
export interface PrivateEndpointConnectionParams extends AccountParams {
  readonly privateEndpointConnectionName: string;
}

/** The SKU of a storage account. */
export interface Sku {
  readonly name?: string;
  readonly tier?: string;
}

/** Identity for a resource. */
export interface Identity {
  readonly principalId?: string;
  readonly tenantId?: string;
  readonly type?: string;
}

/** A custom domain assigned to a storage account. */
export interface CustomDomain {
  readonly name: string;
  readonly useSubDomainName?: boolean;
}

/** IP ACL rule. */
export interface IpRule {
  readonly action?: string;
  readonly value: string;
}

/** Virtual network ACL rule. */
export interface VirtualNetworkRule {
  readonly action?: string;
  readonly id: string;
  readonly state?: string;
}

/** Network rule set of a storage account. */
export interface NetworkRuleSet {
  readonly bypass?: string;
  readonly defaultAction: string;
  readonly ipRules?: readonly IpRule[];
  readonly virtualNetworkRules?: readonly VirtualNetworkRule[];
}

/** The private endpoint connection of a storage account. */
export interface PrivateEndpointConnection {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: {
    readonly privateEndpoint?: { readonly id?: string };
    readonly privateLinkServiceConnectionState: {
      readonly actionRequired?: string;
      readonly description?: string;
      readonly status?: string;
    };
    readonly provisioningState?: string;
  };
}

/** A tagged Azure resource. */
export interface Resource {
  readonly id?: string;
  readonly kind?: string;
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
  readonly sku?: Sku;
  readonly identity?: Identity;
}

/** The storage account properties returned by the API. */
export interface StorageAccountProperties {
  readonly accessTier?: string;
  readonly creationTime?: string;
  readonly customDomain?: CustomDomain;
  readonly failoverInProgress?: boolean;
  readonly isHnsEnabled?: boolean;
  readonly lastGeoFailoverTime?: string;
  readonly networkAcls?: NetworkRuleSet;
  readonly primaryEndpoints?: Record<string, string | undefined>;
  readonly primaryLocation?: string;
  readonly privateEndpointConnections?: readonly PrivateEndpointConnection[];
  readonly provisioningState?: string;
  readonly secondaryEndpoints?: Record<string, string | undefined>;
  readonly secondaryLocation?: string;
  readonly statusOfPrimary?: string;
  readonly statusOfSecondary?: string;
  readonly supportsHttpsTrafficOnly?: boolean;
}

/** A storage account. */
export interface StorageAccount extends Resource {
  readonly properties?: StorageAccountProperties;
}

/** The response from the List Storage Accounts operation. */
export interface StorageAccountListResult {
  readonly nextLink?: string;
  readonly value?: readonly StorageAccount[];
}

/** The parameters used to create a storage account. */
export interface StorageAccountCreateParameters {
  readonly identity?: Identity;
  readonly kind: string;
  readonly location: string;
  readonly properties?: Record<string, unknown>;
  readonly sku: Sku;
  readonly tags?: Record<string, string>;
}

/** The parameters that can be provided when updating a storage account. */
export interface StorageAccountUpdateParameters {
  readonly identity?: Identity;
  readonly kind?: string;
  readonly properties?: Record<string, unknown>;
  readonly sku?: Sku;
  readonly tags?: Record<string, string>;
}

/** The parameters used to check the availability of a storage account name. */
export interface StorageAccountCheckNameAvailabilityParameters {
  readonly name: string;
  readonly type: string;
}

/** The CheckNameAvailability operation response. */
export interface CheckNameAvailabilityResult {
  readonly message?: string;
  readonly nameAvailable?: boolean;
  readonly reason?: string;
}

/** The parameters to list SAS credentials of a storage account. */
export interface AccountSasParameters {
  readonly keyToSign?: string;
  readonly signedExpiry: string;
  readonly signedIp?: string;
  readonly signedPermission: string;
  readonly signedProtocol?: string;
  readonly signedResourceTypes: string;
  readonly signedServices: string;
  readonly signedStart?: string;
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
  readonly signedPermission?: string;
  readonly signedProtocol?: string;
  readonly signedResource?: string;
  readonly signedStart?: string;
  readonly startPk?: string;
  readonly startRk?: string;
}

/** The List SAS credentials operation response. */
export interface ListAccountSasResponse {
  readonly accountSasToken?: string;
}

/** The List service SAS credentials operation response. */
export interface ListServiceSasResponse {
  readonly serviceSasToken?: string;
}

/** The parameters used to regenerate a storage account key. */
export interface StorageAccountRegenerateKeyParameters {
  readonly keyName: string;
}

/** An access key for a storage account. */
export interface StorageAccountKey {
  readonly keyName?: string;
  readonly permissions?: string;
  readonly value?: string;
}

/** The response from the ListKeys operation. */
export interface StorageAccountListKeysResult {
  readonly keys?: readonly StorageAccountKey[];
}

/** The ManagementPolicy set on a storage account. */
export interface ManagementPolicy extends Resource {
  readonly properties?: {
    readonly lastModifiedTime?: string;
    readonly policy: Record<string, unknown>;
  };
}

/** A private link resource. */
export interface PrivateLinkResource extends Resource {
  readonly properties?: {
    readonly groupId?: string;
    readonly requiredMembers?: readonly string[];
    readonly requiredZoneNames?: readonly string[];
  };
}

/** A list of private link resources. */
export interface PrivateLinkResourceListResult {
  readonly value?: readonly PrivateLinkResource[];
}

/** Blob restore parameters. */
export interface BlobRestoreParameters {
  readonly blobRanges: readonly { readonly startRange: string; readonly endRange: string }[];
  readonly timeToRestore: string;
}

/** Blob restore status. */
export interface BlobRestoreStatus {
  readonly failureReason?: string;
  readonly parameters?: BlobRestoreParameters;
  readonly restoreId?: string;
  readonly status?: string;
}

/** Describes Storage Resource Usage. */
export interface Usage {
  readonly currentValue?: number;
  readonly limit?: number;
  readonly name?: { readonly localizedValue?: string; readonly value?: string };
  readonly unit?: string;
}

/** The response from the List Usages operation. */
export interface UsageListResult {
  readonly value?: readonly Usage[];
}

/** A storage SKU and its properties. */
export interface SkuInformation extends Resource {
  readonly capabilities?: readonly { readonly name?: string; readonly value?: string }[];
  readonly locations?: readonly string[];
  readonly resourceType?: string;
  readonly restrictions?: readonly {
    readonly reasonCode?: string;
    readonly type?: string;
    readonly values?: readonly string[];
  }[];
}

/** The response from the List Storage SKUs operation. */
export interface StorageSkuListResult {
  readonly value?: readonly SkuInformation[];
}

/** Storage REST API operation definition. */
export interface Operation {
  readonly display?: {
    readonly description?: string;
    readonly operation?: string;
    readonly provider?: string;
    readonly resource?: string;
  };
  readonly name?: string;
  readonly origin?: string;
  readonly properties?: Record<string, unknown>;
}

/** Result of the request to list Storage operations. */
export interface OperationListResult {
  readonly value?: readonly Operation[];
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
const DEFAULT_API_VERSION = "2019-06-01";
const OPERATIONS_PATH = "/providers/Microsoft.Storage/operations";
const SUBSCRIPTION_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.Storage";
const ACCOUNTS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts";
const ACCOUNT_PATH = `${ACCOUNTS_PATH}/{accountName}`;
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
 * Typed client for the Azure Storage management API.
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

  /** `GET /providers/Microsoft.Storage/operations` — list provider operations. */
  async listOperations(options: RequestOptions = {}): Promise<OperationListResult> {
    return this.request<OperationListResult>(
      "GET",
      OPERATIONS_PATH,
      {},
      { "api-version": options.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `POST .../checkNameAvailability` — check whether a storage account name is available. */
  async checkNameAvailability(
    body: StorageAccountCheckNameAvailabilityParameters,
    options: RequestOptions = {}
  ): Promise<CheckNameAvailabilityResult> {
    return this.request<CheckNameAvailabilityResult>(
      "POST",
      `${SUBSCRIPTION_PATH}/checkNameAvailability`,
      {},
      { "api-version": options.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `GET .../locations/{location}/usages` — usage count and limit for a location. */
  async listUsages(location: string, options: RequestOptions = {}): Promise<UsageListResult> {
    return this.request<UsageListResult>(
      "GET",
      `${SUBSCRIPTION_PATH}/locations/{location}/usages`,
      { location },
      { "api-version": options.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../skus` — list the storage SKUs available to the subscription. */
  async listSkus(options: RequestOptions = {}): Promise<StorageSkuListResult> {
    return this.request<StorageSkuListResult>(
      "GET",
      `${SUBSCRIPTION_PATH}/skus`,
      {},
      { "api-version": options.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../storageAccounts` — list every storage account in the subscription. */
  async listStorageAccounts(options: RequestOptions = {}): Promise<StorageAccountListResult> {
    return this.request<StorageAccountListResult>(
      "GET",
      `${SUBSCRIPTION_PATH}/storageAccounts`,
      {},
      { "api-version": options.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/.../storageAccounts` — list accounts in a group. */
  async listByResourceGroup(resourceGroupName: string, options: RequestOptions = {}): Promise<StorageAccountListResult> {
    return this.request<StorageAccountListResult>(
      "GET",
      ACCOUNTS_PATH,
      { resourceGroupName },
      { "api-version": options.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../storageAccounts/{accountName}` — get one storage account. */
  async getAccount(params: AccountParams, expand?: string, options: RequestOptions = {}): Promise<StorageAccount> {
    return this.request<StorageAccount>(
      "GET",
      ACCOUNT_PATH,
      { ...params },
      { $expand: expand, "api-version": options.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PUT .../storageAccounts/{accountName}` — create or update a storage account. */
  async createAccount(
    params: AccountParams,
    body: StorageAccountCreateParameters,
    options: RequestOptions = {}
  ): Promise<StorageAccount> {
    return this.request<StorageAccount>(
      "PUT",
      ACCOUNT_PATH,
      { ...params },
      { "api-version": options.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `PATCH .../storageAccounts/{accountName}` — update a storage account. */
  async updateAccount(
    params: AccountParams,
    body: StorageAccountUpdateParameters,
    options: RequestOptions = {}
  ): Promise<StorageAccount> {
    return this.request<StorageAccount>(
      "PATCH",
      ACCOUNT_PATH,
      { ...params },
      { "api-version": options.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `DELETE .../storageAccounts/{accountName}` — delete a storage account. */
  async deleteAccount(params: AccountParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      ACCOUNT_PATH,
      { ...params },
      { "api-version": options.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `POST .../ListAccountSas` — list account SAS credentials. */
  async listAccountSas(
    params: AccountParams,
    body: AccountSasParameters,
    options: RequestOptions = {}
  ): Promise<ListAccountSasResponse> {
    return this.request<ListAccountSasResponse>(
      "POST",
      `${ACCOUNT_PATH}/ListAccountSas`,
      { ...params },
      { "api-version": options.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `POST .../ListServiceSas` — list service SAS credentials. */
  async listServiceSas(
    params: AccountParams,
    body: ServiceSasParameters,
    options: RequestOptions = {}
  ): Promise<ListServiceSasResponse> {
    return this.request<ListServiceSasResponse>(
      "POST",
      `${ACCOUNT_PATH}/ListServiceSas`,
      { ...params },
      { "api-version": options.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `POST .../failover` — trigger a failover for a storage account. */
  async failover(params: AccountParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>(
      "POST",
      `${ACCOUNT_PATH}/failover`,
      { ...params },
      { "api-version": options.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `POST .../listKeys` — list the access keys of a storage account. */
  async listKeys(
    params: AccountParams,
    expand?: string,
    options: RequestOptions = {}
  ): Promise<StorageAccountListKeysResult> {
    return this.request<StorageAccountListKeysResult>(
      "POST",
      `${ACCOUNT_PATH}/listKeys`,
      { ...params },
      { $expand: expand, "api-version": options.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `POST .../regenerateKey` — regenerate one access key. */
  async regenerateKey(
    params: AccountParams,
    body: StorageAccountRegenerateKeyParameters,
    options: RequestOptions = {}
  ): Promise<StorageAccountListKeysResult> {
    return this.request<StorageAccountListKeysResult>(
      "POST",
      `${ACCOUNT_PATH}/regenerateKey`,
      { ...params },
      { "api-version": options.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `GET .../managementPolicies/{managementPolicyName}` — get a management policy. */
  async getManagementPolicy(params: ManagementPolicyParams, options: RequestOptions = {}): Promise<ManagementPolicy> {
    return this.request<ManagementPolicy>(
      "GET",
      `${ACCOUNT_PATH}/managementPolicies/{managementPolicyName}`,
      { ...params },
      { "api-version": options.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PUT .../managementPolicies/{managementPolicyName}` — set a management policy. */
  async createManagementPolicy(
    params: ManagementPolicyParams,
    body: ManagementPolicy,
    options: RequestOptions = {}
  ): Promise<ManagementPolicy> {
    return this.request<ManagementPolicy>(
      "PUT",
      `${ACCOUNT_PATH}/managementPolicies/{managementPolicyName}`,
      { ...params },
      { "api-version": options.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `DELETE .../managementPolicies/{managementPolicyName}` — delete a management policy. */
  async deleteManagementPolicy(params: ManagementPolicyParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      `${ACCOUNT_PATH}/managementPolicies/{managementPolicyName}`,
      { ...params },
      { "api-version": options.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../privateEndpointConnections/{privateEndpointConnectionName}`. */
  async getPrivateEndpointConnection(
    params: PrivateEndpointConnectionParams,
    options: RequestOptions = {}
  ): Promise<PrivateEndpointConnection> {
    return this.request<PrivateEndpointConnection>(
      "GET",
      `${ACCOUNT_PATH}/privateEndpointConnections/{privateEndpointConnectionName}`,
      { ...params },
      { "api-version": options.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PUT .../privateEndpointConnections/{privateEndpointConnectionName}`. */
  async putPrivateEndpointConnection(
    params: PrivateEndpointConnectionParams,
    body: PrivateEndpointConnection,
    options: RequestOptions = {}
  ): Promise<PrivateEndpointConnection> {
    return this.request<PrivateEndpointConnection>(
      "PUT",
      `${ACCOUNT_PATH}/privateEndpointConnections/{privateEndpointConnectionName}`,
      { ...params },
      { "api-version": options.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `DELETE .../privateEndpointConnections/{privateEndpointConnectionName}`. */
  async deletePrivateEndpointConnection(
    params: PrivateEndpointConnectionParams,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      `${ACCOUNT_PATH}/privateEndpointConnections/{privateEndpointConnectionName}`,
      { ...params },
      { "api-version": options.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../privateLinkResources` — private link resources of a storage account. */
  async listPrivateLinkResources(
    params: AccountParams,
    options: RequestOptions = {}
  ): Promise<PrivateLinkResourceListResult> {
    return this.request<PrivateLinkResourceListResult>(
      "GET",
      `${ACCOUNT_PATH}/privateLinkResources`,
      { ...params },
      { "api-version": options.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `POST .../restoreBlobRanges` — restore blobs in the specified ranges. */
  async restoreBlobRanges(
    params: AccountParams,
    body: BlobRestoreParameters,
    options: RequestOptions = {}
  ): Promise<BlobRestoreStatus> {
    return this.request<BlobRestoreStatus>(
      "POST",
      `${ACCOUNT_PATH}/restoreBlobRanges`,
      { ...params },
      { "api-version": options.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `POST .../revokeUserDelegationKeys` — revoke user delegation keys. */
  async revokeUserDelegationKeys(params: AccountParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>(
      "POST",
      `${ACCOUNT_PATH}/revokeUserDelegationKeys`,
      { ...params },
      { "api-version": options.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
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
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(pathTemplate, pathParams, query);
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
