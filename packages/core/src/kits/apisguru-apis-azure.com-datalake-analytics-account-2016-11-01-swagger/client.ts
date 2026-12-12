/**
 * Zero-dependency TypeScript SDK for the Azure Data Lake Analytics account
 * management API.
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * One compact route table drives `SDK_ENDPOINTS` and every operation shares a
 * single hardened transport.
 */
import {
  encodeSegment,
  redactError,
  sanitizeHeaders,
  sanitizeHeaderValue,
  sanitizeJson,
} from "./security";
import type {
  CapabilityInformation,
  CheckNameAvailabilityParameters,
  ClientOptions,
  ComputePolicy,
  ComputePolicyListResult,
  DataLakeAnalyticsAccount,
  DataLakeAnalyticsAccountListResult,
  DataLakeStoreAccountInformation,
  DataLakeStoreAccountInformationListResult,
  EndpointSpec,
  FetchLike,
  FirewallRule,
  FirewallRuleListResult,
  NameAvailabilityInformation,
  ODataParams,
  OperationListResult,
  QueryValue,
  RequestOptions,
  SasTokenInformationListResult,
  StorageAccountInformation,
  StorageAccountInformationListResult,
  StorageContainer,
  StorageContainerListResult,
  AddDataLakeStoreParameters,
  AddStorageAccountParameters,
  CreateDataLakeAnalyticsAccountParameters,
  CreateOrUpdateComputePolicyParameters,
  CreateOrUpdateFirewallRuleParameters,
  UpdateComputePolicyParameters,
  UpdateDataLakeAnalyticsAccountParameters,
  UpdateFirewallRuleParameters,
  UpdateStorageAccountParameters,
} from "./models";

export type * from "./models";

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
    return this.req<StorageAccountInformationListResult>("GET", ACCT + "/storageAccounts", keys(s, g, a), o, odata(q));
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
