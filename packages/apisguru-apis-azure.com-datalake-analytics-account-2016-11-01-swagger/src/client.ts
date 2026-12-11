/**
 * Zero-dependency TypeScript SDK for the Azure Data Lake Analytics account
 * management API (`apisguru-apis-azure.com-datalake-analytics-account-2016-11-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Request surfaces are hardened against SSRF origin overrides, path traversal,
 * prototype pollution, CRLF header injection and secret leakage.
 *
 * The bundle is kept minimal: one compact route table drives `SDK_ENDPOINTS`,
 * every operation shares a single transport, and MCP-only hardening primitives
 * (`guardInput`) live in `./security` so they are tree-shaken out of the SDK.
 */

import { encodeSegment, redactError, sanitizeHeaders, sanitizeHeaderValue, sanitizeJson } from "./security";

export { encodeSegment, redactError, redactSecrets, sanitizeJson } from "./security";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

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
  /**
   * Single-flight OAuth2 refresh callback. Invoked at most once for a burst of
   * concurrent `401` responses; the returned token replaces the current one.
   */
  refreshToken?: () => Promise<string>;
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

const ROOT = "/providers/Microsoft.DataLakeAnalytics";
const SUB = "/subscriptions/{subscriptionId}" + ROOT;
const GROUP = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}" + ROOT + "/accounts";
const ACCT = GROUP + "/{accountName}";
const CP = ACCT + "/computePolicies/{computePolicyName}";
const ADLS = ACCT + "/dataLakeStoreAccounts/{dataLakeStoreAccountName}";
const RULE = ACCT + "/firewallRules/{firewallRuleName}";
const STORAGE = ACCT + "/storageAccounts/{storageAccountName}";
const CONTAINER = STORAGE + "/containers/{containerName}";

/** Compact route table: `[method, path, operationId]` for every OpenAPI operation. */
const ROUTES: readonly (readonly [string, string, string])[] = [
  ["GET", ROOT + "/operations", "Operations_List"],
  ["GET", SUB + "/accounts", "Accounts_List"],
  ["GET", SUB + "/locations/{location}/capability", "Locations_GetCapability"],
  ["POST", SUB + "/locations/{location}/checkNameAvailability", "Accounts_CheckNameAvailability"],
  ["GET", GROUP, "Accounts_ListByResourceGroup"],
  ["DELETE", ACCT, "Accounts_Delete"],
  ["GET", ACCT, "Accounts_Get"],
  ["PATCH", ACCT, "Accounts_Update"],
  ["PUT", ACCT, "Accounts_Create"],
  ["GET", ACCT + "/computePolicies", "ComputePolicies_ListByAccount"],
  ["DELETE", CP, "ComputePolicies_Delete"],
  ["GET", CP, "ComputePolicies_Get"],
  ["PATCH", CP, "ComputePolicies_Update"],
  ["PUT", CP, "ComputePolicies_CreateOrUpdate"],
  ["GET", ACCT + "/dataLakeStoreAccounts", "DataLakeStoreAccounts_ListByAccount"],
  ["DELETE", ADLS, "DataLakeStoreAccounts_Delete"],
  ["GET", ADLS, "DataLakeStoreAccounts_Get"],
  ["PUT", ADLS, "DataLakeStoreAccounts_Add"],
  ["GET", ACCT + "/firewallRules", "FirewallRules_ListByAccount"],
  ["DELETE", RULE, "FirewallRules_Delete"],
  ["GET", RULE, "FirewallRules_Get"],
  ["PATCH", RULE, "FirewallRules_Update"],
  ["PUT", RULE, "FirewallRules_CreateOrUpdate"],
  ["GET", ACCT + "/storageAccounts", "StorageAccounts_ListByAccount"],
  ["DELETE", STORAGE, "StorageAccounts_Delete"],
  ["GET", STORAGE, "StorageAccounts_Get"],
  ["PATCH", STORAGE, "StorageAccounts_Update"],
  ["PUT", STORAGE, "StorageAccounts_Add"],
  ["GET", STORAGE + "/containers", "StorageAccounts_ListStorageContainers"],
  ["GET", CONTAINER, "StorageAccounts_GetStorageContainer"],
  ["POST", CONTAINER + "/listSasTokens", "StorageAccounts_ListSasTokens"],
];

/** 100% of the operations defined in the Data Lake Analytics account OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2016-11-01";
const RETRYABLE: ReadonlySet<number> = new Set([429, 502, 503, 504]);
const PROTOCOLS: ReadonlySet<string> = new Set(["https:", "http:"]);
const ODATA = ["filter", "top", "skip", "select", "orderby", "count"] as const;

function abortError(): Error {
  const error = new Error("The operation was aborted");
  error.name = "AbortError";
  return error;
}

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted === true) {
      reject(abortError());
      return;
    }
    const onAbort = (): void => {
      clearTimeout(timer);
      reject(abortError());
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

function fillPath(template: string, params: Readonly<Record<string, string>>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeSegment(key, value);
  });
}

function keys(s: string, g: string, a: string): Record<string, string> {
  return { subscriptionId: s, resourceGroupName: g, accountName: a };
}

function odata(p: ODataParams): Record<string, QueryValue> {
  const out: Record<string, QueryValue> = {};
  for (const key of ODATA) {
    out[`$${key}`] = p[key];
  }
  return out;
}

function parse(text: string, ok: boolean): unknown {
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
  private token: string | undefined;
  private readonly refreshFn: (() => Promise<string>) | undefined;
  private refreshing: Promise<string> | null = null;
  private readonly extra: Readonly<Record<string, string>>;
  private readonly timeout: number;
  private readonly retries: number;
  private readonly delay: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    const base = new URL(options.baseUrl ?? DEFAULT_BASE_URL);
    if (!PROTOCOLS.has(base.protocol)) {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    if (base.username.length > 0 || base.password.length > 0) {
      throw new Error("Base URL must not embed credentials");
    }
    this.baseUrl = base.toString().replace(/\/$/, "");
    this.apiVersion = sanitizeHeaderValue(options.apiVersion ?? DEFAULT_API_VERSION);
    this.token = options.token === undefined ? undefined : sanitizeHeaderValue(options.token);
    this.refreshFn = options.refreshToken;
    this.extra = sanitizeHeaders(options.headers ?? {});
    this.timeout = options.timeoutMs ?? 15_000;
    this.retries = options.maxRetries ?? 2;
    this.delay = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const origin = new URL(this.baseUrl).origin;
    const url = new URL(`${this.baseUrl}${path.startsWith("/") ? path : `/${path}`}`);
    if (!PROTOCOLS.has(url.protocol)) {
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
  listOperations(o: RequestOptions = {}): Promise<OperationListResult> {
    return this.req<OperationListResult>("GET", ROOT + "/operations", {}, o);
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.DataLakeAnalytics/accounts`. */
  listAccounts(s: string, q: ODataParams = {}, o: RequestOptions = {}): Promise<DataLakeAnalyticsAccountListResult> {
    return this.req<DataLakeAnalyticsAccountListResult>("GET", SUB + "/accounts", { subscriptionId: s }, o, odata(q));
  }

  /** `GET .../locations/{location}/capability`. */
  getCapability(s: string, l: string, o: RequestOptions = {}): Promise<CapabilityInformation> {
    return this.req<CapabilityInformation>(
      "GET",
      SUB + "/locations/{location}/capability",
      { subscriptionId: s, location: l },
      o
    );
  }

  /** `POST .../locations/{location}/checkNameAvailability`. */
  checkNameAvailability(
    s: string,
    l: string,
    b: CheckNameAvailabilityParameters,
    o: RequestOptions = {}
  ): Promise<NameAvailabilityInformation> {
    return this.req<NameAvailabilityInformation>(
      "POST",
      SUB + "/locations/{location}/checkNameAvailability",
      { subscriptionId: s, location: l },
      o,
      undefined,
      b
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/.../accounts`. */
  listAccountsByResourceGroup(
    s: string,
    g: string,
    q: ODataParams = {},
    o: RequestOptions = {}
  ): Promise<DataLakeAnalyticsAccountListResult> {
    return this.req<DataLakeAnalyticsAccountListResult>(
      "GET",
      GROUP,
      { subscriptionId: s, resourceGroupName: g },
      o,
      odata(q)
    );
  }

  /** `DELETE .../accounts/{accountName}` - begins the delete process. */
  async deleteAccount(s: string, g: string, a: string, o: RequestOptions = {}): Promise<void> {
    await this.send("DELETE", fillPath(ACCT, keys(s, g, a)), o);
  }

  /** `GET .../accounts/{accountName}`. */
  getAccount(s: string, g: string, a: string, o: RequestOptions = {}): Promise<DataLakeAnalyticsAccount> {
    return this.req<DataLakeAnalyticsAccount>("GET", ACCT, keys(s, g, a), o);
  }

  /** `PATCH .../accounts/{accountName}`. */
  updateAccount(
    s: string,
    g: string,
    a: string,
    b: UpdateDataLakeAnalyticsAccountParameters,
    o: RequestOptions = {}
  ): Promise<DataLakeAnalyticsAccount> {
    return this.req<DataLakeAnalyticsAccount>("PATCH", ACCT, keys(s, g, a), o, undefined, b);
  }

  /** `PUT .../accounts/{accountName}`. */
  createAccount(
    s: string,
    g: string,
    a: string,
    b: CreateDataLakeAnalyticsAccountParameters,
    o: RequestOptions = {}
  ): Promise<DataLakeAnalyticsAccount> {
    return this.req<DataLakeAnalyticsAccount>("PUT", ACCT, keys(s, g, a), o, undefined, b);
  }

  /** `GET .../accounts/{accountName}/computePolicies`. */
  listComputePolicies(s: string, g: string, a: string, o: RequestOptions = {}): Promise<ComputePolicyListResult> {
    return this.req<ComputePolicyListResult>("GET", ACCT + "/computePolicies", keys(s, g, a), o);
  }

  /** `DELETE .../computePolicies/{computePolicyName}`. */
  async deleteComputePolicy(s: string, g: string, a: string, p: string, o: RequestOptions = {}): Promise<void> {
    await this.send("DELETE", fillPath(CP, { ...keys(s, g, a), computePolicyName: p }), o);
  }

  /** `GET .../computePolicies/{computePolicyName}`. */
  getComputePolicy(s: string, g: string, a: string, p: string, o: RequestOptions = {}): Promise<ComputePolicy> {
    return this.req<ComputePolicy>("GET", CP, { ...keys(s, g, a), computePolicyName: p }, o);
  }

  /** `PATCH .../computePolicies/{computePolicyName}`. */
  updateComputePolicy(
    s: string,
    g: string,
    a: string,
    p: string,
    b: UpdateComputePolicyParameters,
    o: RequestOptions = {}
  ): Promise<ComputePolicy> {
    return this.req<ComputePolicy>("PATCH", CP, { ...keys(s, g, a), computePolicyName: p }, o, undefined, b);
  }

  /** `PUT .../computePolicies/{computePolicyName}`. */
  createOrUpdateComputePolicy(
    s: string,
    g: string,
    a: string,
    p: string,
    b: CreateOrUpdateComputePolicyParameters,
    o: RequestOptions = {}
  ): Promise<ComputePolicy> {
    return this.req<ComputePolicy>("PUT", CP, { ...keys(s, g, a), computePolicyName: p }, o, undefined, b);
  }

  /** `GET .../accounts/{accountName}/dataLakeStoreAccounts`. */
  listDataLakeStoreAccounts(
    s: string,
    g: string,
    a: string,
    q: ODataParams = {},
    o: RequestOptions = {}
  ): Promise<DataLakeStoreAccountInformationListResult> {
    return this.req<DataLakeStoreAccountInformationListResult>(
      "GET",
      ACCT + "/dataLakeStoreAccounts",
      keys(s, g, a),
      o,
      odata(q)
    );
  }

  /** `DELETE .../dataLakeStoreAccounts/{dataLakeStoreAccountName}`. */
  async deleteDataLakeStoreAccount(s: string, g: string, a: string, d: string, o: RequestOptions = {}): Promise<void> {
    await this.send("DELETE", fillPath(ADLS, { ...keys(s, g, a), dataLakeStoreAccountName: d }), o);
  }

  /** `GET .../dataLakeStoreAccounts/{dataLakeStoreAccountName}`. */
  getDataLakeStoreAccount(
    s: string,
    g: string,
    a: string,
    d: string,
    o: RequestOptions = {}
  ): Promise<DataLakeStoreAccountInformation> {
    return this.req<DataLakeStoreAccountInformation>("GET", ADLS, { ...keys(s, g, a), dataLakeStoreAccountName: d }, o);
  }

  /** `PUT .../dataLakeStoreAccounts/{dataLakeStoreAccountName}`. */
  async addDataLakeStoreAccount(
    s: string,
    g: string,
    a: string,
    d: string,
    b: AddDataLakeStoreParameters = {},
    o: RequestOptions = {}
  ): Promise<void> {
    await this.send("PUT", fillPath(ADLS, { ...keys(s, g, a), dataLakeStoreAccountName: d }), o, undefined, b);
  }

  /** `GET .../accounts/{accountName}/firewallRules`. */
  listFirewallRules(s: string, g: string, a: string, o: RequestOptions = {}): Promise<FirewallRuleListResult> {
    return this.req<FirewallRuleListResult>("GET", ACCT + "/firewallRules", keys(s, g, a), o);
  }

  /** `DELETE .../firewallRules/{firewallRuleName}`. */
  async deleteFirewallRule(s: string, g: string, a: string, r: string, o: RequestOptions = {}): Promise<void> {
    await this.send("DELETE", fillPath(RULE, { ...keys(s, g, a), firewallRuleName: r }), o);
  }

  /** `GET .../firewallRules/{firewallRuleName}`. */
  getFirewallRule(s: string, g: string, a: string, r: string, o: RequestOptions = {}): Promise<FirewallRule> {
    return this.req<FirewallRule>("GET", RULE, { ...keys(s, g, a), firewallRuleName: r }, o);
  }

  /** `PATCH .../firewallRules/{firewallRuleName}`. */
  updateFirewallRule(
    s: string,
    g: string,
    a: string,
    r: string,
    b: UpdateFirewallRuleParameters,
    o: RequestOptions = {}
  ): Promise<FirewallRule> {
    return this.req<FirewallRule>("PATCH", RULE, { ...keys(s, g, a), firewallRuleName: r }, o, undefined, b);
  }

  /** `PUT .../firewallRules/{firewallRuleName}`. */
  createOrUpdateFirewallRule(
    s: string,
    g: string,
    a: string,
    r: string,
    b: CreateOrUpdateFirewallRuleParameters,
    o: RequestOptions = {}
  ): Promise<FirewallRule> {
    return this.req<FirewallRule>("PUT", RULE, { ...keys(s, g, a), firewallRuleName: r }, o, undefined, b);
  }

  /** `GET .../accounts/{accountName}/storageAccounts`. */
  listStorageAccounts(
    s: string,
    g: string,
    a: string,
    q: ODataParams = {},
    o: RequestOptions = {}
  ): Promise<StorageAccountInformationListResult> {
    return this.req<StorageAccountInformationListResult>(
      "GET",
      ACCT + "/storageAccounts",
      keys(s, g, a),
      o,
      odata(q)
    );
  }

  /** `DELETE .../storageAccounts/{storageAccountName}`. */
  async deleteStorageAccount(s: string, g: string, a: string, t: string, o: RequestOptions = {}): Promise<void> {
    await this.send("DELETE", fillPath(STORAGE, { ...keys(s, g, a), storageAccountName: t }), o);
  }

  /** `GET .../storageAccounts/{storageAccountName}`. */
  getStorageAccount(
    s: string,
    g: string,
    a: string,
    t: string,
    o: RequestOptions = {}
  ): Promise<StorageAccountInformation> {
    return this.req<StorageAccountInformation>("GET", STORAGE, { ...keys(s, g, a), storageAccountName: t }, o);
  }

  /** `PATCH .../storageAccounts/{storageAccountName}`. */
  async updateStorageAccount(
    s: string,
    g: string,
    a: string,
    t: string,
    b: UpdateStorageAccountParameters,
    o: RequestOptions = {}
  ): Promise<void> {
    await this.send("PATCH", fillPath(STORAGE, { ...keys(s, g, a), storageAccountName: t }), o, undefined, b);
  }

  /** `PUT .../storageAccounts/{storageAccountName}`. */
  async addStorageAccount(
    s: string,
    g: string,
    a: string,
    t: string,
    b: AddStorageAccountParameters,
    o: RequestOptions = {}
  ): Promise<void> {
    await this.send("PUT", fillPath(STORAGE, { ...keys(s, g, a), storageAccountName: t }), o, undefined, b);
  }

  /** `GET .../storageAccounts/{storageAccountName}/containers`. */
  listStorageContainers(
    s: string,
    g: string,
    a: string,
    t: string,
    o: RequestOptions = {}
  ): Promise<StorageContainerListResult> {
    return this.req<StorageContainerListResult>(
      "GET",
      STORAGE + "/containers",
      { ...keys(s, g, a), storageAccountName: t },
      o
    );
  }

  /** `GET .../storageAccounts/{storageAccountName}/containers/{containerName}`. */
  getStorageContainer(
    s: string,
    g: string,
    a: string,
    t: string,
    c: string,
    o: RequestOptions = {}
  ): Promise<StorageContainer> {
    return this.req<StorageContainer>(
      "GET",
      CONTAINER,
      { ...keys(s, g, a), storageAccountName: t, containerName: c },
      o
    );
  }

  /** `POST .../storageAccounts/{storageAccountName}/containers/{containerName}/listSasTokens`. */
  listSasTokens(
    s: string,
    g: string,
    a: string,
    t: string,
    c: string,
    o: RequestOptions = {}
  ): Promise<SasTokenInformationListResult> {
    return this.req<SasTokenInformationListResult>(
      "POST",
      CONTAINER + "/listSasTokens",
      { ...keys(s, g, a), storageAccountName: t, containerName: c },
      o
    );
  }

  private async req<T>(
    method: string,
    template: string,
    params: Readonly<Record<string, string>>,
    options: RequestOptions = {},
    query?: Record<string, QueryValue>,
    body?: unknown
  ): Promise<T> {
    return (await this.send(method, fillPath(template, params), options, query, body)) as T;
  }

  /** Single-flight OAuth2 token refresh shared by every concurrent request. */
  private refresh(): Promise<string> {
    const fn = this.refreshFn;
    if (fn === undefined) {
      return Promise.reject(new Error("No token refresh handler configured"));
    }
    if (this.refreshing === null) {
      this.refreshing = fn()
        .then((token) => {
          this.token = sanitizeHeaderValue(token);
          return this.token;
        })
        .finally(() => {
          this.refreshing = null;
        });
    }
    return this.refreshing;
  }

  private async send(
    method: string,
    path: string,
    options: RequestOptions,
    query?: Record<string, QueryValue>,
    body?: unknown
  ): Promise<unknown> {
    const url = this.buildUrl(path, { ...query, "api-version": this.apiVersion });
    const payload = body === undefined ? undefined : JSON.stringify(sanitizeJson(body));
    let attempt = 0;
    let refreshed = false;

    for (;;) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeout);
      const forward = (): void => controller.abort();
      options.signal?.addEventListener("abort", forward, { once: true });
      let retryDelay: number | null = null;
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.extra)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const data = parse(await response.text(), response.ok);

        if (response.ok) {
          return data;
        }
        if (response.status === 401 && !refreshed && this.refreshFn !== undefined) {
          refreshed = true;
          try {
            await this.refresh();
          } catch (refreshError) {
            throw new ApiError("Token refresh failed", 401, redactError(refreshError).message);
          }
          continue;
        }
        if (RETRYABLE.has(response.status) && attempt < this.retries) {
          retryDelay = this.backoff(response, attempt);
        } else {
          throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, data);
        }
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (options.signal?.aborted === true) {
          throw redactError(error);
        }
        if (attempt < this.retries) {
          retryDelay = this.delay * (attempt + 1);
        } else {
          throw redactError(error);
        }
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forward);
      }

      attempt += 1;
      if (retryDelay !== null) {
        await sleep(retryDelay, options.signal);
      }
    }
  }

  private backoff(response: Response, attempt: number): number {
    const header = response.headers.get("Retry-After") ?? "";
    const seconds = Number(header);
    if (header.length > 0 && Number.isFinite(seconds) && seconds > 0) {
      return Math.min(seconds * 1000, 2_000);
    }
    const date = Date.parse(header);
    if (Number.isFinite(date) && date > Date.now()) {
      return Math.min(date - Date.now(), 2_000);
    }
    return this.delay * (attempt + 1);
  }
}

/** Convenience factory mirroring `new DataLakeAnalyticsClient(options)`. */
export function createClient(options: ClientOptions = {}): DataLakeAnalyticsClient {
  return new DataLakeAnalyticsClient(options);
}
