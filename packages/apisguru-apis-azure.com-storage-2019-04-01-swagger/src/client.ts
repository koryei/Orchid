/**
 * Zero-dependency TypeScript SDK for the Azure Storage Management API
 * (`apisguru-apis-azure.com-storage-2019-04-01-swagger`).
 *
 * Pure Web Standards only: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const STORAGE_ACCOUNTS =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts";
const ACCOUNT = `${STORAGE_ACCOUNTS}/{accountName}`;
const MANAGEMENT_POLICY = `${ACCOUNT}/managementPolicies/{managementPolicyName}`;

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
  { method: "GET", path: STORAGE_ACCOUNTS, operationId: "StorageAccounts_ListByResourceGroup" },
  { method: "DELETE", path: ACCOUNT, operationId: "StorageAccounts_Delete" },
  { method: "GET", path: ACCOUNT, operationId: "StorageAccounts_GetProperties" },
  { method: "PATCH", path: ACCOUNT, operationId: "StorageAccounts_Update" },
  { method: "PUT", path: ACCOUNT, operationId: "StorageAccounts_Create" },
  { method: "POST", path: `${ACCOUNT}/ListAccountSas`, operationId: "StorageAccounts_ListAccountSAS" },
  { method: "POST", path: `${ACCOUNT}/ListServiceSas`, operationId: "StorageAccounts_ListServiceSAS" },
  { method: "POST", path: `${ACCOUNT}/failover`, operationId: "StorageAccounts_Failover" },
  { method: "POST", path: `${ACCOUNT}/listKeys`, operationId: "StorageAccounts_ListKeys" },
  { method: "DELETE", path: MANAGEMENT_POLICY, operationId: "ManagementPolicies_Delete" },
  { method: "GET", path: MANAGEMENT_POLICY, operationId: "ManagementPolicies_Get" },
  { method: "PUT", path: MANAGEMENT_POLICY, operationId: "ManagementPolicies_CreateOrUpdate" },
  { method: "POST", path: `${ACCOUNT}/regenerateKey`, operationId: "StorageAccounts_RegenerateKey" },
  {
    method: "POST",
    path: `${ACCOUNT}/revokeUserDelegationKeys`,
    operationId: "StorageAccounts_RevokeUserDelegationKeys",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number | boolean;

/** Map of `{placeholder}` names to their values. */
export type PathParams = Readonly<Record<string, PathValue>>;

/** Access tiers / account kinds of the Azure Storage resource provider. */
export type StorageAccountKind = "Storage" | "StorageV2" | "BlobStorage" | "FileStorage" | "BlockBlobStorage";
/** Optional `$expand` value for `StorageAccounts_GetProperties`. */
export type StorageAccountExpand = "geoReplicationStats";
/** Optional `$expand` value for `StorageAccounts_ListKeys`. */
export type ListKeyExpand = "kerb";
/** The management policy name, always `default`. */
export type ManagementPolicyName = "default";

/** Common Azure Resource Manager resource envelope. */
export interface Resource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** Identity assigned to a storage account. */
export interface Identity {
  readonly principalId?: string;
  readonly tenantId?: string;
  readonly type: "SystemAssigned";
}

/** The SKU of a storage account. */
export interface Sku {
  readonly name: string;
  readonly tier?: string;
  readonly kind?: string;
  readonly locations?: readonly string[];
  readonly capabilities?: readonly { readonly name?: string; readonly value?: string }[];
  readonly restrictions?: readonly { readonly type?: string; readonly values?: readonly string[] }[];
  readonly resourceType?: string;
}

/** The URIs used to retrieve public blob, queue, table, file, web and dfs objects. */
export interface Endpoints {
  readonly blob?: string;
  readonly dfs?: string;
  readonly file?: string;
  readonly queue?: string;
  readonly table?: string;
  readonly web?: string;
}

/** Properties of a storage account. */
export interface StorageAccountProperties {
  readonly provisioningState?: string;
  readonly primaryEndpoints?: Endpoints;
  readonly secondaryEndpoints?: Endpoints;
  readonly primaryLocation?: string;
  readonly secondaryLocation?: string;
  readonly statusOfPrimary?: "available" | "unavailable";
  readonly statusOfSecondary?: "available" | "unavailable";
  readonly creationTime?: string;
  readonly customDomain?: { readonly name: string; readonly useSubDomainName?: boolean };
  readonly accessTier?: "Hot" | "Cool";
  readonly supportsHttpsTrafficOnly?: boolean;
  readonly isHnsEnabled?: boolean;
  readonly encryption?: Record<string, unknown>;
  readonly networkAcls?: Record<string, unknown>;
  readonly geoReplicationStats?: Record<string, unknown>;
  readonly failoverInProgress?: boolean;
  readonly largeFileSharesState?: "Disabled" | "Enabled";
  readonly lastGeoFailoverTime?: string;
}

/** The storage account resource. */
export interface StorageAccount extends Resource {
  readonly kind?: StorageAccountKind;
  readonly location?: string;
  readonly tags?: Record<string, string>;
  readonly sku?: Sku;
  readonly identity?: Identity;
  readonly properties?: StorageAccountProperties;
}

/** The response from the List Storage Accounts operation. */
export interface StorageAccountListResult {
  readonly value?: readonly StorageAccount[];
  readonly nextLink?: string;
}

/** The response from the List Storage SKUs operation. */
export interface StorageSkuListResult {
  readonly value?: readonly Sku[];
}

/** The CheckNameAvailability operation response. */
export interface CheckNameAvailabilityResult {
  readonly nameAvailable?: boolean;
  readonly message?: string;
  readonly reason?: "AccountNameInvalid" | "AlreadyExists";
}

/** An access key for a storage account. */
export interface StorageAccountKey {
  readonly keyName?: string;
  readonly permissions?: "Read" | "Full";
  readonly value?: string;
}

/** The response from the ListKeys operation. */
export interface StorageAccountListKeysResult {
  readonly keys?: readonly StorageAccountKey[];
}

/** Describes a Storage Resource Usage. */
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

/** Storage REST API operation definition. */
export interface Operation {
  readonly name?: string;
  readonly origin?: string;
  readonly display?: {
    readonly provider?: string;
    readonly resource?: string;
    readonly operation?: string;
    readonly description?: string;
  };
  readonly properties?: Record<string, unknown>;
}

/** Result of the request to list Storage operations. */
export interface OperationListResult {
  readonly value?: readonly Operation[];
}

/** The List SAS credentials operation response. */
export interface ListAccountSasResponse {
  readonly accountSasToken?: string;
}

/** The List service SAS credentials operation response. */
export interface ListServiceSasResponse {
  readonly serviceSasToken?: string;
}

/** The Get Storage Account ManagementPolicies operation response. */
export interface ManagementPolicy extends Resource {
  readonly properties?: {
    readonly lastModifiedTime?: string;
    readonly policy?: { readonly rules?: readonly Record<string, unknown>[] };
  };
}

/** Parameters used to check the availability of a storage account name. */
export interface StorageAccountCheckNameAvailabilityParameters {
  readonly name: string;
  readonly type: "Microsoft.Storage/storageAccounts";
}

/** Parameters used when creating a storage account. */
export interface StorageAccountCreateParameters {
  readonly sku: Sku;
  readonly kind: StorageAccountKind;
  readonly location: string;
  readonly tags?: Record<string, string>;
  readonly identity?: Identity;
  readonly properties?: Record<string, unknown>;
}

/** Parameters that can be provided when updating a storage account. */
export interface StorageAccountUpdateParameters {
  readonly sku?: Sku;
  readonly kind?: StorageAccountKind;
  readonly tags?: Record<string, string>;
  readonly identity?: Identity;
  readonly properties?: Record<string, unknown>;
}

/** Parameters used to list SAS credentials of a storage account. */
export interface AccountSasParameters {
  readonly signedServices: "b" | "q" | "t" | "f";
  readonly signedResourceTypes: "s" | "c" | "o";
  readonly signedPermission: "r" | "d" | "w" | "l" | "a" | "c" | "u" | "p";
  readonly signedExpiry: string;
  readonly signedStart?: string;
  readonly signedIp?: string;
  readonly signedProtocol?: "https,http" | "https";
  readonly keyToSign?: string;
}

/** Parameters used to list service SAS credentials of a specific resource. */
export interface ServiceSasParameters {
  readonly canonicalizedResource: string;
  readonly signedResource?: "b" | "c" | "f" | "s";
  readonly signedPermission?: "r" | "d" | "w" | "l" | "a" | "c" | "u" | "p";
  readonly signedExpiry?: string;
  readonly signedStart?: string;
  readonly signedIdentifier?: string;
  readonly signedIp?: string;
  readonly signedProtocol?: "https,http" | "https";
  readonly keyToSign?: string;
  readonly startPk?: string;
  readonly endPk?: string;
  readonly startRk?: string;
  readonly endRk?: string;
  readonly rscc?: string;
  readonly rscd?: string;
  readonly rsce?: string;
  readonly rscl?: string;
  readonly rsct?: string;
}

/** Parameters used to regenerate a storage account key. */
export interface StorageAccountRegenerateKeyParameters {
  readonly keyName: string;
}

/** Path parameters shared by every subscription-scoped operation. */
export type SubscriptionPath = { readonly subscriptionId: string };

/** Path parameters shared by resource-group-scoped operations. */
export type ResourceGroupPath = SubscriptionPath & { readonly resourceGroupName: string };

/** Path parameters shared by storage-account-scoped operations. */
export type StorageAccountPath = ResourceGroupPath & { readonly accountName: string };

/** Path parameters of the management policy operations. */
export type ManagementPolicyPath = StorageAccountPath & { readonly managementPolicyName: ManagementPolicyName };

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value (default `2019-04-01`). */
  apiVersion?: string;
  /** Azure AD bearer token, or a function returning one. */
  token?: string | (() => string | Promise<string>);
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
export interface CallOptions {
  readonly signal?: AbortSignal;
  readonly headers?: Record<string, string>;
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
const DEFAULT_API_VERSION = "2019-04-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodePathParam(value: PathValue): string {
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
 * const client = new OrchidClient({ token: process.env.AZURE_TOKEN });
 * const accounts = await client.storageAccountsList({ subscriptionId: "0000" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly token: string | (() => string | Promise<string>) | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.token = options.token;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 30_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path template. */
  buildUrl(
    pathTemplate: string,
    pathParams: PathParams = {},
    query: Readonly<Record<string, QueryValue>> = {}
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return encodePathParam(value);
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const url = new URL(`${base.origin}${basePath}${resolved}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    url.searchParams.set("api-version", this.apiVersion);
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /providers/Microsoft.Storage/operations` — list all available operations. */
  async operationsList(call: CallOptions = {}): Promise<OperationListResult> {
    return this.request<OperationListResult>("GET", "/providers/Microsoft.Storage/operations", {}, call);
  }

  /** `POST .../checkNameAvailability` — check that a storage account name is valid and unused. */
  async storageAccountsCheckNameAvailability(
    path: SubscriptionPath,
    body: StorageAccountCheckNameAvailabilityParameters,
    call: CallOptions = {}
  ): Promise<CheckNameAvailabilityResult> {
    return this.request<CheckNameAvailabilityResult>(
      "POST",
      "/subscriptions/{subscriptionId}/providers/Microsoft.Storage/checkNameAvailability",
      { pathParams: path, body },
      call
    );
  }

  /** `GET .../locations/{location}/usages` — usage count and limit for a location. */
  async usagesListByLocation(
    path: SubscriptionPath & { readonly location: string },
    call: CallOptions = {}
  ): Promise<UsageListResult> {
    return this.request<UsageListResult>(
      "GET",
      "/subscriptions/{subscriptionId}/providers/Microsoft.Storage/locations/{location}/usages",
      { pathParams: path },
      call
    );
  }

  /** `GET .../skus` — list the SKUs supported by Microsoft.Storage. */
  async skusList(path: SubscriptionPath, call: CallOptions = {}): Promise<StorageSkuListResult> {
    return this.request<StorageSkuListResult>(
      "GET",
      "/subscriptions/{subscriptionId}/providers/Microsoft.Storage/skus",
      { pathParams: path },
      call
    );
  }

  /** `GET .../storageAccounts` — list every storage account in the subscription. */
  async storageAccountsList(path: SubscriptionPath, call: CallOptions = {}): Promise<StorageAccountListResult> {
    return this.request<StorageAccountListResult>(
      "GET",
      "/subscriptions/{subscriptionId}/providers/Microsoft.Storage/storageAccounts",
      { pathParams: path },
      call
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/.../storageAccounts` — list accounts in a group. */
  async storageAccountsListByResourceGroup(
    path: ResourceGroupPath,
    call: CallOptions = {}
  ): Promise<StorageAccountListResult> {
    return this.request<StorageAccountListResult>("GET", STORAGE_ACCOUNTS, { pathParams: path }, call);
  }

  /** `DELETE .../storageAccounts/{accountName}` — delete a storage account. */
  async storageAccountsDelete(path: StorageAccountPath, call: CallOptions = {}): Promise<void> {
    return this.request<void>("DELETE", ACCOUNT, { pathParams: path }, call);
  }

  /** `GET .../storageAccounts/{accountName}` — storage account properties. */
  async storageAccountsGetProperties(
    path: StorageAccountPath,
    query: { readonly expand?: StorageAccountExpand } = {},
    call: CallOptions = {}
  ): Promise<StorageAccount> {
    return this.request<StorageAccount>(
      "GET",
      ACCOUNT,
      { pathParams: path, query: { $expand: query.expand } },
      call
    );
  }

  /** `PATCH .../storageAccounts/{accountName}` — update SKU, encryption, tier, tags or domain. */
  async storageAccountsUpdate(
    path: StorageAccountPath,
    body: StorageAccountUpdateParameters,
    call: CallOptions = {}
  ): Promise<StorageAccount> {
    return this.request<StorageAccount>("PATCH", ACCOUNT, { pathParams: path, body }, call);
  }

  /** `PUT .../storageAccounts/{accountName}` — create or update a storage account. */
  async storageAccountsCreate(
    path: StorageAccountPath,
    body: StorageAccountCreateParameters,
    call: CallOptions = {}
  ): Promise<StorageAccount> {
    return this.request<StorageAccount>("PUT", ACCOUNT, { pathParams: path, body }, call);
  }

  /** `POST .../storageAccounts/{accountName}/ListAccountSas` — account SAS credentials. */
  async storageAccountsListAccountSas(
    path: StorageAccountPath,
    body: AccountSasParameters,
    call: CallOptions = {}
  ): Promise<ListAccountSasResponse> {
    return this.request<ListAccountSasResponse>(
      "POST",
      `${ACCOUNT}/ListAccountSas`,
      { pathParams: path, body },
      call
    );
  }

  /** `POST .../storageAccounts/{accountName}/ListServiceSas` — service SAS credentials. */
  async storageAccountsListServiceSas(
    path: StorageAccountPath,
    body: ServiceSasParameters,
    call: CallOptions = {}
  ): Promise<ListServiceSasResponse> {
    return this.request<ListServiceSasResponse>(
      "POST",
      `${ACCOUNT}/ListServiceSas`,
      { pathParams: path, body },
      call
    );
  }

  /** `POST .../storageAccounts/{accountName}/failover` — fail over to the secondary cluster. */
  async storageAccountsFailover(path: StorageAccountPath, call: CallOptions = {}): Promise<void> {
    return this.request<void>("POST", `${ACCOUNT}/failover`, { pathParams: path }, call);
  }

  /** `POST .../storageAccounts/{accountName}/listKeys` — list access or Kerberos keys. */
  async storageAccountsListKeys(
    path: StorageAccountPath,
    query: { readonly expand?: ListKeyExpand } = {},
    call: CallOptions = {}
  ): Promise<StorageAccountListKeysResult> {
    return this.request<StorageAccountListKeysResult>(
      "POST",
      `${ACCOUNT}/listKeys`,
      { pathParams: path, query: { $expand: query.expand } },
      call
    );
  }

  /** `DELETE .../managementPolicies/{managementPolicyName}` — delete a management policy. */
  async managementPoliciesDelete(path: ManagementPolicyPath, call: CallOptions = {}): Promise<void> {
    return this.request<void>("DELETE", MANAGEMENT_POLICY, { pathParams: path }, call);
  }

  /** `GET .../managementPolicies/{managementPolicyName}` — get a management policy. */
  async managementPoliciesGet(path: ManagementPolicyPath, call: CallOptions = {}): Promise<ManagementPolicy> {
    return this.request<ManagementPolicy>("GET", MANAGEMENT_POLICY, { pathParams: path }, call);
  }

  /** `PUT .../managementPolicies/{managementPolicyName}` — set a management policy. */
  async managementPoliciesCreateOrUpdate(
    path: ManagementPolicyPath,
    body: ManagementPolicy,
    call: CallOptions = {}
  ): Promise<ManagementPolicy> {
    return this.request<ManagementPolicy>("PUT", MANAGEMENT_POLICY, { pathParams: path, body }, call);
  }

  /** `POST .../storageAccounts/{accountName}/regenerateKey` — regenerate one access key. */
  async storageAccountsRegenerateKey(
    path: StorageAccountPath,
    body: StorageAccountRegenerateKeyParameters,
    call: CallOptions = {}
  ): Promise<StorageAccountListKeysResult> {
    return this.request<StorageAccountListKeysResult>(
      "POST",
      `${ACCOUNT}/regenerateKey`,
      { pathParams: path, body },
      call
    );
  }

  /** `POST .../storageAccounts/{accountName}/revokeUserDelegationKeys` — revoke delegation keys. */
  async storageAccountsRevokeUserDelegationKeys(path: StorageAccountPath, call: CallOptions = {}): Promise<void> {
    return this.request<void>("POST", `${ACCOUNT}/revokeUserDelegationKeys`, { pathParams: path }, call);
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    params: {
      pathParams?: PathParams;
      query?: Readonly<Record<string, QueryValue>>;
      body?: unknown;
    },
    call: CallOptions
  ): Promise<T> {
    const url = this.buildUrl(pathTemplate, params.pathParams ?? {}, params.query ?? {});
    const bodyText = params.body === undefined ? undefined : JSON.stringify(params.body);
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      call.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        for (const [key, value] of Object.entries(call.headers ?? {})) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        const token = typeof this.token === "function" ? await this.token() : this.token;
        if (token) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
        }
        headers.set("Accept", "application/json");
        if (bodyText !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: bodyText,
          signal: controller.signal,
        });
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
        if (attempt < this.maxRetries && !controller.signal.aborted) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error instanceof Error ? error : new Error(String(error));
      } finally {
        clearTimeout(timer);
        call.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    throw lastError instanceof Error ? lastError : new Error(`Request failed: ${method} ${pathTemplate}`);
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
