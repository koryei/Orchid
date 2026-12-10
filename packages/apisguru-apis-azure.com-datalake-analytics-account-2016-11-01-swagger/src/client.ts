/**
 * Zero-dependency TypeScript SDK for the Azure Data Lake Analytics account
 * management API (`apisguru-apis-azure.com-datalake-analytics-account-2016-11-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * All request surfaces are hardened against SSRF origin overrides, path
 * traversal, prototype pollution, CRLF header injection and secret leakage.
 */

import { encodeSegment, redactError, sanitizeHeaders, sanitizeHeaderValue, sanitizeJson } from "./security";

export { encodeSegment, guardInput, redactError, redactSecrets, sanitizeJson } from "./security";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SUB_BASE = "/subscriptions/{subscriptionId}/providers/Microsoft.DataLakeAnalytics";
const ACCT =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataLakeAnalytics/accounts/{accountName}";

/** 100% of the operations defined in the Data Lake Analytics account OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/providers/Microsoft.DataLakeAnalytics/operations", operationId: "Operations_List" },
  { method: "GET", path: `${SUB_BASE}/accounts`, operationId: "Accounts_List" },
  { method: "GET", path: `${SUB_BASE}/locations/{location}/capability`, operationId: "Locations_GetCapability" },
  { method: "POST", path: `${SUB_BASE}/locations/{location}/checkNameAvailability`, operationId: "Accounts_CheckNameAvailability" },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataLakeAnalytics/accounts",
    operationId: "Accounts_ListByResourceGroup",
  },
  { method: "DELETE", path: ACCT, operationId: "Accounts_Delete" },
  { method: "GET", path: ACCT, operationId: "Accounts_Get" },
  { method: "PATCH", path: ACCT, operationId: "Accounts_Update" },
  { method: "PUT", path: ACCT, operationId: "Accounts_Create" },
  { method: "GET", path: `${ACCT}/computePolicies`, operationId: "ComputePolicies_ListByAccount" },
  { method: "DELETE", path: `${ACCT}/computePolicies/{computePolicyName}`, operationId: "ComputePolicies_Delete" },
  { method: "GET", path: `${ACCT}/computePolicies/{computePolicyName}`, operationId: "ComputePolicies_Get" },
  { method: "PATCH", path: `${ACCT}/computePolicies/{computePolicyName}`, operationId: "ComputePolicies_Update" },
  { method: "PUT", path: `${ACCT}/computePolicies/{computePolicyName}`, operationId: "ComputePolicies_CreateOrUpdate" },
  { method: "GET", path: `${ACCT}/dataLakeStoreAccounts`, operationId: "DataLakeStoreAccounts_ListByAccount" },
  { method: "DELETE", path: `${ACCT}/dataLakeStoreAccounts/{dataLakeStoreAccountName}`, operationId: "DataLakeStoreAccounts_Delete" },
  { method: "GET", path: `${ACCT}/dataLakeStoreAccounts/{dataLakeStoreAccountName}`, operationId: "DataLakeStoreAccounts_Get" },
  { method: "PUT", path: `${ACCT}/dataLakeStoreAccounts/{dataLakeStoreAccountName}`, operationId: "DataLakeStoreAccounts_Add" },
  { method: "GET", path: `${ACCT}/firewallRules`, operationId: "FirewallRules_ListByAccount" },
  { method: "DELETE", path: `${ACCT}/firewallRules/{firewallRuleName}`, operationId: "FirewallRules_Delete" },
  { method: "GET", path: `${ACCT}/firewallRules/{firewallRuleName}`, operationId: "FirewallRules_Get" },
  { method: "PATCH", path: `${ACCT}/firewallRules/{firewallRuleName}`, operationId: "FirewallRules_Update" },
  { method: "PUT", path: `${ACCT}/firewallRules/{firewallRuleName}`, operationId: "FirewallRules_CreateOrUpdate" },
  { method: "GET", path: `${ACCT}/storageAccounts`, operationId: "StorageAccounts_ListByAccount" },
  { method: "DELETE", path: `${ACCT}/storageAccounts/{storageAccountName}`, operationId: "StorageAccounts_Delete" },
  { method: "GET", path: `${ACCT}/storageAccounts/{storageAccountName}`, operationId: "StorageAccounts_Get" },
  { method: "PATCH", path: `${ACCT}/storageAccounts/{storageAccountName}`, operationId: "StorageAccounts_Update" },
  { method: "PUT", path: `${ACCT}/storageAccounts/{storageAccountName}`, operationId: "StorageAccounts_Add" },
  { method: "GET", path: `${ACCT}/storageAccounts/{storageAccountName}/containers`, operationId: "StorageAccounts_ListStorageContainers" },
  { method: "GET", path: `${ACCT}/storageAccounts/{storageAccountName}/containers/{containerName}`, operationId: "StorageAccounts_GetStorageContainer" },
  { method: "POST", path: `${ACCT}/storageAccounts/{storageAccountName}/containers/{containerName}/listSasTokens`, operationId: "StorageAccounts_ListSasTokens" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** OData query options shared by the list operations. */
export interface ODataParams {
  readonly filter?: string;
  readonly top?: number;
  readonly skip?: number;
  readonly select?: string;
  readonly orderby?: string;
  readonly count?: boolean;
}

/** The resource model definition. */
export interface Resource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly location?: string;
  readonly tags?: Readonly<Record<string, string>>;
}

/** The resource model definition for a nested resource. */
export interface SubResource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** Display information for a particular operation. */
export interface OperationDisplay {
  readonly description?: string;
  readonly operation?: string;
  readonly provider?: string;
  readonly resource?: string;
}

/** An available operation for Data Lake Analytics. */
export interface Operation {
  readonly name?: string;
  readonly display?: OperationDisplay;
  readonly origin?: string;
}

/** The list of available operations for Data Lake Analytics. */
export interface OperationListResult {
  readonly value?: readonly Operation[];
  readonly nextLink?: string;
}

/** Basic account properties of a Data Lake Analytics account. */
export interface DataLakeAnalyticsAccountPropertiesBasic {
  readonly accountId?: string;
  readonly creationTime?: string;
  readonly endpoint?: string;
  readonly lastModifiedTime?: string;
  readonly provisioningState?: string;
  readonly state?: string;
}

/** Data Lake Store account information. */
export interface DataLakeStoreAccountInformation extends SubResource {
  readonly properties?: { readonly suffix?: string };
}

/** Azure Storage account information. */
export interface StorageAccountInformation extends SubResource {
  readonly properties?: { readonly suffix?: string };
}

/** Azure Storage blob container information. */
export interface StorageContainer extends SubResource {
  readonly properties?: { readonly lastModifiedTime?: string };
}

/** The compute policy properties. */
export interface ComputePolicyProperties {
  readonly objectId?: string;
  readonly objectType?: string;
  readonly maxDegreeOfParallelismPerJob?: number;
  readonly minPriorityPerJob?: number;
}

/** Data Lake Analytics compute policy information. */
export interface ComputePolicy extends SubResource {
  readonly properties?: ComputePolicyProperties;
}

/** The firewall rule properties. */
export interface FirewallRuleProperties {
  readonly startIpAddress?: string;
  readonly endIpAddress?: string;
}

/** Data Lake Analytics firewall rule information. */
export interface FirewallRule extends SubResource {
  readonly properties?: FirewallRuleProperties;
}

/** The account specific properties of a Data Lake Analytics account. */
export interface DataLakeAnalyticsAccountProperties extends DataLakeAnalyticsAccountPropertiesBasic {
  readonly computePolicies?: readonly ComputePolicy[];
  readonly currentTier?: string;
  readonly dataLakeStoreAccounts?: readonly DataLakeStoreAccountInformation[];
  readonly defaultDataLakeStoreAccount?: string;
  readonly firewallAllowAzureIps?: string;
  readonly firewallRules?: readonly FirewallRule[];
  readonly firewallState?: string;
  readonly maxDegreeOfParallelism?: number;
  readonly maxDegreeOfParallelismPerJob?: number;
  readonly maxJobCount?: number;
  readonly minPriorityPerJob?: number;
  readonly newTier?: string;
  readonly queryStoreRetention?: number;
  readonly storageAccounts?: readonly StorageAccountInformation[];
  readonly systemMaxDegreeOfParallelism?: number;
  readonly systemMaxJobCount?: number;
}

/** A Data Lake Analytics account object. */
export interface DataLakeAnalyticsAccount extends Resource {
  readonly properties?: DataLakeAnalyticsAccountProperties;
}

/** A Data Lake Analytics account object as returned by list operations. */
export interface DataLakeAnalyticsAccountBasic extends Resource {
  readonly properties?: DataLakeAnalyticsAccountPropertiesBasic;
}

/** Data Lake Analytics account list information. */
export interface DataLakeAnalyticsAccountListResult {
  readonly value?: readonly DataLakeAnalyticsAccountBasic[];
  readonly nextLink?: string;
}

/** Subscription-level properties and limits for Data Lake Analytics. */
export interface CapabilityInformation {
  readonly subscriptionId?: string;
  readonly state?: string;
  readonly maxAccountCount?: number;
  readonly accountCount?: number;
  readonly migrationState?: boolean;
}

/** Data Lake Analytics account name availability check parameters. */
export interface CheckNameAvailabilityParameters {
  readonly name: string;
  readonly type: string;
}

/** Data Lake Analytics account name availability result information. */
export interface NameAvailabilityInformation {
  readonly nameAvailable?: boolean;
  readonly reason?: string;
  readonly message?: string;
}

/** The Data Lake Store account properties used when adding an account. */
export interface AddDataLakeStoreProperties {
  readonly suffix?: string;
}

/** The parameters used to add a new Data Lake Store account. */
export interface AddDataLakeStoreParameters {
  readonly properties?: AddDataLakeStoreProperties;
}

/** The Azure Storage account properties used when adding an account. */
export interface AddStorageAccountProperties {
  readonly accessKey: string;
  readonly suffix?: string;
}

/** The parameters used to add a new Azure Storage account. */
export interface AddStorageAccountParameters {
  readonly properties: AddStorageAccountProperties;
}

/** The Azure Storage account properties used when updating an account. */
export interface UpdateStorageAccountProperties {
  readonly accessKey?: string;
  readonly suffix?: string;
}

/** The parameters used to update an Azure Storage account. */
export interface UpdateStorageAccountParameters {
  readonly properties?: UpdateStorageAccountProperties;
}

/** The compute policy properties to use when creating a policy. */
export interface CreateOrUpdateComputePolicyProperties {
  readonly objectId: string;
  readonly objectType: "User" | "Group" | "ServicePrincipal";
  readonly maxDegreeOfParallelismPerJob?: number;
  readonly minPriorityPerJob?: number;
}

/** The parameters used to create a new compute policy. */
export interface CreateOrUpdateComputePolicyParameters {
  readonly properties: CreateOrUpdateComputePolicyProperties;
}

/** The compute policy properties to use when updating a policy. */
export interface UpdateComputePolicyProperties {
  readonly objectId?: string;
  readonly objectType?: "User" | "Group" | "ServicePrincipal";
  readonly maxDegreeOfParallelismPerJob?: number;
  readonly minPriorityPerJob?: number;
}

/** The parameters used to update a compute policy. */
export interface UpdateComputePolicyParameters {
  readonly properties?: UpdateComputePolicyProperties;
}

/** The firewall rule properties to use when creating a rule. */
export interface CreateOrUpdateFirewallRuleProperties {
  readonly startIpAddress: string;
  readonly endIpAddress: string;
}

/** The parameters used to create a new firewall rule. */
export interface CreateOrUpdateFirewallRuleParameters {
  readonly properties: CreateOrUpdateFirewallRuleProperties;
}

/** The firewall rule properties to use when updating a rule. */
export interface UpdateFirewallRuleProperties {
  readonly startIpAddress?: string;
  readonly endIpAddress?: string;
}

/** The parameters used to update a firewall rule. */
export interface UpdateFirewallRuleParameters {
  readonly properties?: UpdateFirewallRuleProperties;
}

/** The properties to use when creating a Data Lake Analytics account. */
export interface CreateDataLakeAnalyticsAccountProperties {
  readonly defaultDataLakeStoreAccount: string;
  readonly dataLakeStoreAccounts: readonly { readonly name: string; readonly properties?: AddDataLakeStoreProperties }[];
  readonly computePolicies?: readonly { readonly name: string; readonly properties: CreateOrUpdateComputePolicyProperties }[];
  readonly firewallRules?: readonly { readonly name: string; readonly properties: CreateOrUpdateFirewallRuleProperties }[];
  readonly storageAccounts?: readonly { readonly name: string; readonly properties: AddStorageAccountProperties }[];
  readonly firewallAllowAzureIps?: "Enabled" | "Disabled";
  readonly firewallState?: "Enabled" | "Disabled";
  readonly maxDegreeOfParallelism?: number;
  readonly maxDegreeOfParallelismPerJob?: number;
  readonly maxJobCount?: number;
  readonly minPriorityPerJob?: number;
  readonly newTier?: string;
  readonly queryStoreRetention?: number;
}

/** The parameters to use for creating a Data Lake Analytics account. */
export interface CreateDataLakeAnalyticsAccountParameters {
  readonly location: string;
  readonly tags?: Readonly<Record<string, string>>;
  readonly properties: CreateDataLakeAnalyticsAccountProperties;
}

/** The properties to update on an existing Data Lake Analytics account. */
export interface UpdateDataLakeAnalyticsAccountProperties {
  readonly computePolicies?: readonly { readonly name: string; readonly properties?: UpdateComputePolicyProperties }[];
  readonly dataLakeStoreAccounts?: readonly { readonly name: string; readonly properties?: AddDataLakeStoreProperties }[];
  readonly firewallRules?: readonly { readonly name: string; readonly properties?: UpdateFirewallRuleProperties }[];
  readonly storageAccounts?: readonly { readonly name: string; readonly properties?: UpdateStorageAccountProperties }[];
  readonly firewallAllowAzureIps?: "Enabled" | "Disabled";
  readonly firewallState?: "Enabled" | "Disabled";
  readonly maxDegreeOfParallelism?: number;
  readonly maxDegreeOfParallelismPerJob?: number;
  readonly maxJobCount?: number;
  readonly minPriorityPerJob?: number;
  readonly newTier?: string;
  readonly queryStoreRetention?: number;
}

/** The parameters that can be used to update an existing Data Lake Analytics account. */
export interface UpdateDataLakeAnalyticsAccountParameters {
  readonly tags?: Readonly<Record<string, string>>;
  readonly properties?: UpdateDataLakeAnalyticsAccountProperties;
}

/** The list of compute policies in the account. */
export interface ComputePolicyListResult {
  readonly value?: readonly ComputePolicy[];
  readonly nextLink?: string;
}

/** Data Lake Analytics firewall rule list information. */
export interface FirewallRuleListResult {
  readonly value?: readonly FirewallRule[];
  readonly nextLink?: string;
}

/** Data Lake Store account list information. */
export interface DataLakeStoreAccountInformationListResult {
  readonly value?: readonly DataLakeStoreAccountInformation[];
  readonly nextLink?: string;
}

/** Azure Storage account list information. */
export interface StorageAccountInformationListResult {
  readonly value?: readonly StorageAccountInformation[];
  readonly nextLink?: string;
}

/** The list of blob containers associated with a storage account. */
export interface StorageContainerListResult {
  readonly value?: readonly StorageContainer[];
  readonly nextLink?: string;
}

/** SAS token information. */
export interface SasTokenInformation {
  readonly accessToken?: string;
}

/** The SAS response that contains the storage account, container and SAS token. */
export interface SasTokenInformationListResult {
  readonly value?: readonly SasTokenInformation[];
  readonly nextLink?: string;
}

/** Constructor options for {@link DataLakeAnalyticsClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2016-11-01`. */
  apiVersion?: string;
  /** OAuth2 bearer token sent as `Authorization: Bearer <token>`. */
  token?: string;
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
const DEFAULT_API_VERSION = "2016-11-01";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);
const ALLOWED_PROTOCOLS: ReadonlySet<string> = new Set(["https:", "http:"]);

/** Raw response returned by the internal transport. */
interface RawResult {
  readonly status: number;
  readonly headers: Headers;
  readonly data: unknown;
}

/** Extra request settings used by the internal transport. */
interface SendOptions {
  readonly query?: Record<string, QueryValue>;
  readonly body?: unknown;
  readonly signal?: AbortSignal;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function fillPath(template: string, params: Readonly<Record<string, string>>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, rawKey: string) => {
    const key = rawKey.trim();
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeSegment(key, value);
  });
}

function odataQuery(params: ODataParams): Record<string, QueryValue> {
  return {
    "$filter": params.filter,
    "$top": params.top,
    "$skip": params.skip,
    "$select": params.select,
    "$orderby": params.orderby,
    "$count": params.count,
  };
}

function parseBody(text: string, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return sanitizeJson(JSON.parse(text));
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

/**
 * Typed client for the Azure Data Lake Analytics account management API.
 *
 * @example
 * const client = new DataLakeAnalyticsClient({ token: process.env.AZURE_TOKEN });
 * const accounts = await client.listAccounts(subscriptionId);
 */
export class DataLakeAnalyticsClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    const base = new URL(options.baseUrl ?? DEFAULT_BASE_URL);
    if (!ALLOWED_PROTOCOLS.has(base.protocol)) {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    if (base.username.length > 0 || base.password.length > 0) {
      throw new Error("Base URL must not embed credentials");
    }
    this.baseUrl = base.toString().replace(/\/$/, "");
    this.apiVersion = sanitizeHeaderValue(options.apiVersion ?? DEFAULT_API_VERSION);
    this.token = options.token === undefined ? undefined : sanitizeHeaderValue(options.token);
    this.headers = sanitizeHeaders(options.headers ?? {});
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const origin = new URL(this.baseUrl).origin;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${this.baseUrl}${relative}`);
    if (!ALLOWED_PROTOCOLS.has(url.protocol)) {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.username.length > 0 || url.password.length > 0) {
      throw new Error("URL credentials are not allowed (SSRF blocked)");
    }
    if (url.origin !== origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /providers/Microsoft.DataLakeAnalytics/operations` - list every available operation. */
  async listOperations(options: RequestOptions = {}): Promise<OperationListResult> {
    return this.exec("GET", "/providers/Microsoft.DataLakeAnalytics/operations", {}, { signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.DataLakeAnalytics/accounts`. */
  async listAccounts(
    subscriptionId: string,
    params: ODataParams = {},
    options: RequestOptions = {}
  ): Promise<DataLakeAnalyticsAccountListResult> {
    return this.exec("GET", `${SUB_BASE}/accounts`, { subscriptionId }, {
      query: odataQuery(params),
      signal: options.signal,
    });
  }

  /** `GET .../locations/{location}/capability`. */
  async getCapability(
    subscriptionId: string,
    location: string,
    options: RequestOptions = {}
  ): Promise<CapabilityInformation> {
    return this.exec("GET", `${SUB_BASE}/locations/{location}/capability`, { subscriptionId, location }, {
      signal: options.signal,
    });
  }

  /** `POST .../locations/{location}/checkNameAvailability`. */
  async checkNameAvailability(
    subscriptionId: string,
    location: string,
    body: CheckNameAvailabilityParameters,
    options: RequestOptions = {}
  ): Promise<NameAvailabilityInformation> {
    return this.exec("POST", `${SUB_BASE}/locations/{location}/checkNameAvailability`, { subscriptionId, location }, {
      body,
      signal: options.signal,
    });
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataLakeAnalytics/accounts`. */
  async listAccountsByResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    params: ODataParams = {},
    options: RequestOptions = {}
  ): Promise<DataLakeAnalyticsAccountListResult> {
    return this.exec(
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataLakeAnalytics/accounts",
      { subscriptionId, resourceGroupName },
      { query: odataQuery(params), signal: options.signal }
    );
  }

  /** `DELETE .../accounts/{accountName}` - begins the delete process. */
  async deleteAccount(
    subscriptionId: string,
    resourceGroupName: string,
    accountName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.sendRaw("DELETE", fillPath(ACCT, { subscriptionId, resourceGroupName, accountName }), {
      signal: options.signal,
    });
  }

  /** `GET .../accounts/{accountName}`. */
  async getAccount(
    subscriptionId: string,
    resourceGroupName: string,
    accountName: string,
    options: RequestOptions = {}
  ): Promise<DataLakeAnalyticsAccount> {
    return this.exec("GET", ACCT, { subscriptionId, resourceGroupName, accountName }, { signal: options.signal });
  }

  /** `PATCH .../accounts/{accountName}`. */
  async updateAccount(
    subscriptionId: string,
    resourceGroupName: string,
    accountName: string,
    body: UpdateDataLakeAnalyticsAccountParameters,
    options: RequestOptions = {}
  ): Promise<DataLakeAnalyticsAccount> {
    return this.exec("PATCH", ACCT, { subscriptionId, resourceGroupName, accountName }, {
      body,
      signal: options.signal,
    });
  }

  /** `PUT .../accounts/{accountName}`. */
  async createAccount(
    subscriptionId: string,
    resourceGroupName: string,
    accountName: string,
    body: CreateDataLakeAnalyticsAccountParameters,
    options: RequestOptions = {}
  ): Promise<DataLakeAnalyticsAccount> {
    return this.exec("PUT", ACCT, { subscriptionId, resourceGroupName, accountName }, {
      body,
      signal: options.signal,
    });
  }

  /** `GET .../accounts/{accountName}/computePolicies`. */
  async listComputePolicies(
    subscriptionId: string,
    resourceGroupName: string,
    accountName: string,
    options: RequestOptions = {}
  ): Promise<ComputePolicyListResult> {
    return this.exec("GET", `${ACCT}/computePolicies`, { subscriptionId, resourceGroupName, accountName }, {
      signal: options.signal,
    });
  }

  /** `DELETE .../computePolicies/{computePolicyName}`. */
  async deleteComputePolicy(
    subscriptionId: string,
    resourceGroupName: string,
    accountName: string,
    computePolicyName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.sendRaw(
      "DELETE",
      fillPath(`${ACCT}/computePolicies/{computePolicyName}`, {
        subscriptionId,
        resourceGroupName,
        accountName,
        computePolicyName,
      }),
      { signal: options.signal }
    );
  }

  /** `GET .../computePolicies/{computePolicyName}`. */
  async getComputePolicy(
    subscriptionId: string,
    resourceGroupName: string,
    accountName: string,
    computePolicyName: string,
    options: RequestOptions = {}
  ): Promise<ComputePolicy> {
    return this.exec("GET", `${ACCT}/computePolicies/{computePolicyName}`, {
      subscriptionId,
      resourceGroupName,
      accountName,
      computePolicyName,
    }, { signal: options.signal });
  }

  /** `PATCH .../computePolicies/{computePolicyName}`. */
  async updateComputePolicy(
    subscriptionId: string,
    resourceGroupName: string,
    accountName: string,
    computePolicyName: string,
    body: UpdateComputePolicyParameters,
    options: RequestOptions = {}
  ): Promise<ComputePolicy> {
    return this.exec("PATCH", `${ACCT}/computePolicies/{computePolicyName}`, {
      subscriptionId,
      resourceGroupName,
      accountName,
      computePolicyName,
    }, { body, signal: options.signal });
  }

  /** `PUT .../computePolicies/{computePolicyName}`. */
  async createOrUpdateComputePolicy(
    subscriptionId: string,
    resourceGroupName: string,
    accountName: string,
    computePolicyName: string,
    body: CreateOrUpdateComputePolicyParameters,
    options: RequestOptions = {}
  ): Promise<ComputePolicy> {
    return this.exec("PUT", `${ACCT}/computePolicies/{computePolicyName}`, {
      subscriptionId,
      resourceGroupName,
      accountName,
      computePolicyName,
    }, { body, signal: options.signal });
  }

  /** `GET .../accounts/{accountName}/dataLakeStoreAccounts`. */
  async listDataLakeStoreAccounts(
    subscriptionId: string,
    resourceGroupName: string,
    accountName: string,
    params: ODataParams = {},
    options: RequestOptions = {}
  ): Promise<DataLakeStoreAccountInformationListResult> {
    return this.exec("GET", `${ACCT}/dataLakeStoreAccounts`, { subscriptionId, resourceGroupName, accountName }, {
      query: odataQuery(params),
      signal: options.signal,
    });
  }

  /** `DELETE .../dataLakeStoreAccounts/{dataLakeStoreAccountName}`. */
  async deleteDataLakeStoreAccount(
    subscriptionId: string,
    resourceGroupName: string,
    accountName: string,
    dataLakeStoreAccountName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.sendRaw(
      "DELETE",
      fillPath(`${ACCT}/dataLakeStoreAccounts/{dataLakeStoreAccountName}`, {
        subscriptionId,
        resourceGroupName,
        accountName,
        dataLakeStoreAccountName,
      }),
      { signal: options.signal }
    );
  }

  /** `GET .../dataLakeStoreAccounts/{dataLakeStoreAccountName}`. */
  async getDataLakeStoreAccount(
    subscriptionId: string,
    resourceGroupName: string,
    accountName: string,
    dataLakeStoreAccountName: string,
    options: RequestOptions = {}
  ): Promise<DataLakeStoreAccountInformation> {
    return this.exec("GET", `${ACCT}/dataLakeStoreAccounts/{dataLakeStoreAccountName}`, {
      subscriptionId,
      resourceGroupName,
      accountName,
      dataLakeStoreAccountName,
    }, { signal: options.signal });
  }

  /** `PUT .../dataLakeStoreAccounts/{dataLakeStoreAccountName}`. */
  async addDataLakeStoreAccount(
    subscriptionId: string,
    resourceGroupName: string,
    accountName: string,
    dataLakeStoreAccountName: string,
    body: AddDataLakeStoreParameters = {},
    options: RequestOptions = {}
  ): Promise<void> {
    await this.sendRaw(
      "PUT",
      fillPath(`${ACCT}/dataLakeStoreAccounts/{dataLakeStoreAccountName}`, {
        subscriptionId,
        resourceGroupName,
        accountName,
        dataLakeStoreAccountName,
      }),
      { body, signal: options.signal }
    );
  }

  /** `GET .../accounts/{accountName}/firewallRules`. */
  async listFirewallRules(
    subscriptionId: string,
    resourceGroupName: string,
    accountName: string,
    options: RequestOptions = {}
  ): Promise<FirewallRuleListResult> {
    return this.exec("GET", `${ACCT}/firewallRules`, { subscriptionId, resourceGroupName, accountName }, {
      signal: options.signal,
    });
  }

  /** `DELETE .../firewallRules/{firewallRuleName}`. */
  async deleteFirewallRule(
    subscriptionId: string,
    resourceGroupName: string,
    accountName: string,
    firewallRuleName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.sendRaw(
      "DELETE",
      fillPath(`${ACCT}/firewallRules/{firewallRuleName}`, {
        subscriptionId,
        resourceGroupName,
        accountName,
        firewallRuleName,
      }),
      { signal: options.signal }
    );
  }

  /** `GET .../firewallRules/{firewallRuleName}`. */
  async getFirewallRule(
    subscriptionId: string,
    resourceGroupName: string,
    accountName: string,
    firewallRuleName: string,
    options: RequestOptions = {}
  ): Promise<FirewallRule> {
    return this.exec("GET", `${ACCT}/firewallRules/{firewallRuleName}`, {
      subscriptionId,
      resourceGroupName,
      accountName,
      firewallRuleName,
    }, { signal: options.signal });
  }

  /** `PATCH .../firewallRules/{firewallRuleName}`. */
  async updateFirewallRule(
    subscriptionId: string,
    resourceGroupName: string,
    accountName: string,
    firewallRuleName: string,
    body: UpdateFirewallRuleParameters,
    options: RequestOptions = {}
  ): Promise<FirewallRule> {
    return this.exec("PATCH", `${ACCT}/firewallRules/{firewallRuleName}`, {
      subscriptionId,
      resourceGroupName,
      accountName,
      firewallRuleName,
    }, { body, signal: options.signal });
  }

  /** `PUT .../firewallRules/{firewallRuleName}`. */
  async createOrUpdateFirewallRule(
    subscriptionId: string,
    resourceGroupName: string,
    accountName: string,
    firewallRuleName: string,
    body: CreateOrUpdateFirewallRuleParameters,
    options: RequestOptions = {}
  ): Promise<FirewallRule> {
    return this.exec("PUT", `${ACCT}/firewallRules/{firewallRuleName}`, {
      subscriptionId,
      resourceGroupName,
      accountName,
      firewallRuleName,
    }, { body, signal: options.signal });
  }

  /** `GET .../accounts/{accountName}/storageAccounts`. */
  async listStorageAccounts(
    subscriptionId: string,
    resourceGroupName: string,
    accountName: string,
    params: ODataParams = {},
    options: RequestOptions = {}
  ): Promise<StorageAccountInformationListResult> {
    return this.exec("GET", `${ACCT}/storageAccounts`, { subscriptionId, resourceGroupName, accountName }, {
      query: odataQuery(params),
      signal: options.signal,
    });
  }

  /** `DELETE .../storageAccounts/{storageAccountName}`. */
  async deleteStorageAccount(
    subscriptionId: string,
    resourceGroupName: string,
    accountName: string,
    storageAccountName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.sendRaw(
      "DELETE",
      fillPath(`${ACCT}/storageAccounts/{storageAccountName}`, {
        subscriptionId,
        resourceGroupName,
        accountName,
        storageAccountName,
      }),
      { signal: options.signal }
    );
  }

  /** `GET .../storageAccounts/{storageAccountName}`. */
  async getStorageAccount(
    subscriptionId: string,
    resourceGroupName: string,
    accountName: string,
    storageAccountName: string,
    options: RequestOptions = {}
  ): Promise<StorageAccountInformation> {
    return this.exec("GET", `${ACCT}/storageAccounts/{storageAccountName}`, {
      subscriptionId,
      resourceGroupName,
      accountName,
      storageAccountName,
    }, { signal: options.signal });
  }

  /** `PATCH .../storageAccounts/{storageAccountName}`. */
  async updateStorageAccount(
    subscriptionId: string,
    resourceGroupName: string,
    accountName: string,
    storageAccountName: string,
    body: UpdateStorageAccountParameters,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.sendRaw(
      "PATCH",
      fillPath(`${ACCT}/storageAccounts/{storageAccountName}`, {
        subscriptionId,
        resourceGroupName,
        accountName,
        storageAccountName,
      }),
      { body, signal: options.signal }
    );
  }

  /** `PUT .../storageAccounts/{storageAccountName}`. */
  async addStorageAccount(
    subscriptionId: string,
    resourceGroupName: string,
    accountName: string,
    storageAccountName: string,
    body: AddStorageAccountParameters,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.sendRaw(
      "PUT",
      fillPath(`${ACCT}/storageAccounts/{storageAccountName}`, {
        subscriptionId,
        resourceGroupName,
        accountName,
        storageAccountName,
      }),
      { body, signal: options.signal }
    );
  }

  /** `GET .../storageAccounts/{storageAccountName}/containers`. */
  async listStorageContainers(
    subscriptionId: string,
    resourceGroupName: string,
    accountName: string,
    storageAccountName: string,
    options: RequestOptions = {}
  ): Promise<StorageContainerListResult> {
    return this.exec("GET", `${ACCT}/storageAccounts/{storageAccountName}/containers`, {
      subscriptionId,
      resourceGroupName,
      accountName,
      storageAccountName,
    }, { signal: options.signal });
  }

  /** `GET .../storageAccounts/{storageAccountName}/containers/{containerName}`. */
  async getStorageContainer(
    subscriptionId: string,
    resourceGroupName: string,
    accountName: string,
    storageAccountName: string,
    containerName: string,
    options: RequestOptions = {}
  ): Promise<StorageContainer> {
    return this.exec("GET", `${ACCT}/storageAccounts/{storageAccountName}/containers/{containerName}`, {
      subscriptionId,
      resourceGroupName,
      accountName,
      storageAccountName,
      containerName,
    }, { signal: options.signal });
  }

  /** `POST .../storageAccounts/{storageAccountName}/containers/{containerName}/listSasTokens`. */
  async listSasTokens(
    subscriptionId: string,
    resourceGroupName: string,
    accountName: string,
    storageAccountName: string,
    containerName: string,
    options: RequestOptions = {}
  ): Promise<SasTokenInformationListResult> {
    return this.exec(
      "POST",
      `${ACCT}/storageAccounts/{storageAccountName}/containers/{containerName}/listSasTokens`,
      { subscriptionId, resourceGroupName, accountName, storageAccountName, containerName },
      { signal: options.signal }
    );
  }

  private async exec<T>(
    method: string,
    template: string,
    params: Readonly<Record<string, string>>,
    options: SendOptions
  ): Promise<T> {
    const result = await this.sendRaw(method, fillPath(template, params), options);
    return result.data as T;
  }

  private async sendRaw(method: string, path: string, options: SendOptions): Promise<RawResult> {
    const url = this.buildUrl(path, { ...options.query, "api-version": this.apiVersion });
    const bodyText = options.body === undefined ? undefined : JSON.stringify(sanitizeJson(options.body));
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
        if (bodyText !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: bodyText,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return { status: response.status, headers: response.headers, data: parsed };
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
        throw redactError(error);
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw redactError(lastError);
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

/** Convenience factory mirroring `new DataLakeAnalyticsClient(options)`. */
export function createClient(options: ClientOptions = {}): DataLakeAnalyticsClient {
  return new DataLakeAnalyticsClient(options);
}
