/**
 * Zero-dependency TypeScript SDK for the Google Cloud Channel API v1
 * (`apisguru-apis-googleapis.com-cloudchannel-v1-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document (43 operations). */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/v1/products", operationId: "listProducts" },
  { method: "GET", path: "/v1/{parent}/skus", operationId: "listSkus" },
  { method: "GET", path: "/v1/{account}:listSubscribers", operationId: "listSubscribers" },
  { method: "POST", path: "/v1/{account}:register", operationId: "registerSubscriber" },
  { method: "POST", path: "/v1/{account}:unregister", operationId: "unregisterSubscriber" },
  { method: "GET", path: "/v1/{customer}:listPurchasableOffers", operationId: "listPurchasableOffers" },
  { method: "GET", path: "/v1/{customer}:listPurchasableSkus", operationId: "listPurchasableSkus" },
  { method: "POST", path: "/v1/{customer}:provisionCloudIdentity", operationId: "provisionCloudIdentity" },
  { method: "GET", path: "/v1/{customer}:queryEligibleBillingAccounts", operationId: "queryEligibleBillingAccounts" },
  { method: "GET", path: "/v1/{entitlement}:lookupOffer", operationId: "lookupOffer" },
  { method: "DELETE", path: "/v1/{name}", operationId: "deleteOperation" },
  { method: "GET", path: "/v1/{name}", operationId: "listOperations" },
  { method: "PATCH", path: "/v1/{name}", operationId: "patchCustomerRepricingConfig" },
  { method: "POST", path: "/v1/{name}:activate", operationId: "activateEntitlement" },
  { method: "POST", path: "/v1/{name}:cancel", operationId: "cancelOperation" },
  { method: "POST", path: "/v1/{name}:changeOffer", operationId: "changeOffer" },
  { method: "POST", path: "/v1/{name}:changeParameters", operationId: "changeParameters" },
  { method: "POST", path: "/v1/{name}:changeRenewalSettings", operationId: "changeRenewalSettings" },
  { method: "POST", path: "/v1/{name}:run", operationId: "runReportJob" },
  { method: "POST", path: "/v1/{name}:startPaidService", operationId: "startPaidService" },
  { method: "POST", path: "/v1/{name}:suspend", operationId: "suspendEntitlement" },
  { method: "GET", path: "/v1/{parent}/billableSkus", operationId: "listBillableSkus" },
  { method: "GET", path: "/v1/{parent}/channelPartnerLinks", operationId: "listChannelPartnerLinks" },
  { method: "POST", path: "/v1/{parent}/channelPartnerLinks", operationId: "createChannelPartnerLink" },
  { method: "GET", path: "/v1/{parent}/channelPartnerRepricingConfigs", operationId: "listChannelPartnerRepricingConfigs" },
  { method: "POST", path: "/v1/{parent}/channelPartnerRepricingConfigs", operationId: "createChannelPartnerRepricingConfig" },
  { method: "GET", path: "/v1/{parent}/customerRepricingConfigs", operationId: "listCustomerRepricingConfigs" },
  { method: "POST", path: "/v1/{parent}/customerRepricingConfigs", operationId: "createCustomerRepricingConfig" },
  { method: "GET", path: "/v1/{parent}/customers", operationId: "listCustomers" },
  { method: "POST", path: "/v1/{parent}/customers", operationId: "createCustomer" },
  { method: "POST", path: "/v1/{parent}/customers:import", operationId: "importCustomer" },
  { method: "GET", path: "/v1/{parent}/entitlements", operationId: "listEntitlements" },
  { method: "POST", path: "/v1/{parent}/entitlements", operationId: "createEntitlement" },
  { method: "GET", path: "/v1/{parent}/offers", operationId: "listOffers" },
  { method: "GET", path: "/v1/{parent}/reports", operationId: "listReports" },
  { method: "GET", path: "/v1/{parent}/skuGroups", operationId: "listSkuGroups" },
  { method: "POST", path: "/v1/{parent}:checkCloudIdentityAccountsExist", operationId: "checkCloudIdentityAccountsExist" },
  { method: "GET", path: "/v1/{parent}:listEntitlementChanges", operationId: "listEntitlementChanges" },
  { method: "POST", path: "/v1/{parent}:listTransferableOffers", operationId: "listTransferableOffers" },
  { method: "POST", path: "/v1/{parent}:listTransferableSkus", operationId: "listTransferableSkus" },
  { method: "POST", path: "/v1/{parent}:transferEntitlements", operationId: "transferEntitlements" },
  { method: "POST", path: "/v1/{parent}:transferEntitlementsToGoogle", operationId: "transferEntitlementsToGoogle" },
  { method: "POST", path: "/v1/{reportJob}:fetchReportResults", operationId: "fetchReportResults" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | readonly (string | number | boolean)[] | null | undefined;

/** Arbitrary JSON payload accepted as a request body. */
export type JsonObject = { readonly [key: string]: unknown };

/**
 * Query parameters shared by every Google API operation (`$.xgafv`, `alt`, `key`,
 * `prettyPrint`, `quotaUser`, ...). Any additional operation-specific query
 * parameter can be passed through the index signature.
 */
export interface CommonParams {
  /** V1 error format (`1` or `2`). */
  dollarXgafv?: "1" | "2";
  /** OAuth access token. */
  accessToken?: string;
  /** Data format for the response. */
  alt?: "json" | "media" | "proto";
  /** JSONP callback name. */
  callback?: string;
  /** Selector specifying which fields to include in a partial response. */
  fields?: string;
  /** API key identifying your project. */
  key?: string;
  /** OAuth 2.0 token for the current user. */
  oauthToken?: string;
  /** Returns the response with indentations and line breaks. */
  prettyPrint?: boolean;
  /** Arbitrary quota identifier for server-side applications. */
  quotaUser?: string;
  /** Legacy upload protocol for media (`media`, `multipart`). */
  uploadType?: string;
  /** Upload protocol for media (`raw`, `multipart`). */
  uploadProtocol?: string;
  /** Operation-specific query parameters (for example `pageSize`, `filter`). */
  readonly [param: string]: unknown;
}

/** Path parameters plus optional query parameters and JSON body. */
export interface CallArgs extends CommonParams {
  /** Values substituted into `{placeholder}` segments of the path template. */
  pathParams?: Record<string, string | number | boolean>;
  /** JSON request body for `POST`/`PATCH` operations. */
  body?: unknown;
}

/** Constructor options for {@link CloudChannelClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Bearer token sent in the `Authorization` header. */
  accessToken?: string;
  /** Static API key sent as the `key` query parameter. */
  apiKey?: string;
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

const DEFAULT_BASE_URL = "https://cloudchannel.googleapis.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const COMMON_QUERY: Readonly<Record<string, string>> = {
  dollarXgafv: "$.xgafv",
  accessToken: "access_token",
  alt: "alt",
  callback: "callback",
  fields: "fields",
  key: "key",
  oauthToken: "oauth_token",
  prettyPrint: "prettyPrint",
  quotaUser: "quotaUser",
  uploadType: "uploadType",
  uploadProtocol: "upload_protocol",
};
const RESERVED_ARGS = new Set<string>(["pathParams", "body", ...Object.keys(COMMON_QUERY)]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(value: string | number | boolean, name: string): string {
  const raw = String(value).replace(/^\/+/, "");
  if (raw.length === 0) {
    throw new Error(`Empty path parameter: ${name}`);
  }
  if (raw.includes("..") || raw.includes("\\") || raw.includes("?") || raw.includes("#")) {
    throw new Error(`Unsafe path parameter ${name}: ${raw}`);
  }
  if (/[\r\n]/.test(raw)) {
    throw new Error(`Invalid CRLF sequence in path parameter ${name}`);
  }
  return raw
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");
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

function normalizeQueryValue(value: Exclude<QueryValue, null | undefined>): string {
  if (typeof value === "string") {
    return value;
  }
  if (typeof value === "number" || typeof value === "boolean") {
    return String(value);
  }
  return value.map(String).join(",");
}

function isQueryValue(value: unknown): value is Exclude<QueryValue, null | undefined> {
  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
    return true;
  }
  return (
    Array.isArray(value) &&
    value.every((item) => typeof item === "string" || typeof item === "number" || typeof item === "boolean")
  );
}

/**
 * Typed client for the Google Cloud Channel API v1.
 *
 * @example
 * const client = new CloudChannelClient({ accessToken: process.env.GOOGLE_TOKEN });
 * const products = await client.listProducts({ account: "accounts/A1" });
 */
export class CloudChannelClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly apiKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
    this.apiKey = options.apiKey;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path template. */
  buildUrl(
    pathTemplate: string,
    pathParams: Record<string, string | number | boolean> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, name: string) => {
      const value = pathParams[name];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${name}`);
      }
      return sanitizePathParam(value, name);
    });
    const prefix = base.pathname.replace(/\/+$/, "");
    const url = new URL(`${base.origin}${prefix}${resolved.startsWith("/") ? resolved : `/${resolved}`}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, normalizeQueryValue(value));
      }
    }
    return url;
  }

  /** Execute a raw operation by template, path parameters, query and body. */
  async call<T = unknown>(
    method: string,
    pathTemplate: string,
    args: CallArgs = {},
    options: RequestOptions = {}
  ): Promise<T> {
    const query: Record<string, QueryValue> = {};
    for (const [key, value] of Object.entries(args)) {
      if (RESERVED_ARGS.has(key) || !isQueryValue(value)) {
        continue;
      }
      query[COMMON_QUERY[key] ?? key] = value;
    }
    if (this.apiKey !== undefined && query["key"] === undefined) {
      query["key"] = this.apiKey;
    }
    const url = this.buildUrl(pathTemplate, args.pathParams, query);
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
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${this.accessToken}`));
        }
        let payload: string | undefined;
        if (args.body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(args.body);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);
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

  /** `GET /v1/products` — lists the Products the reseller is authorized to sell. */
  listProducts(params: CommonParams & { account?: string; languageCode?: string; pageSize?: number; pageToken?: string } = {}, options: RequestOptions = {}): Promise<unknown> {
    return this.call("GET", "/v1/products", params, options);
  }

  /** `GET /v1/{parent}/skus` — lists the SKUs for a product. */
  listSkus(params: CommonParams & { parent: string; account?: string; languageCode?: string; pageSize?: number; pageToken?: string }, options: RequestOptions = {}): Promise<unknown> {
    const { parent, ...rest } = params;
    return this.call("GET", "/v1/{parent}/skus", { ...rest, pathParams: { parent } }, options);
  }

  /** `GET /v1/{account}:listSubscribers` — lists service accounts with subscriber privileges. */
  listSubscribers(params: CommonParams & { account: string; pageSize?: number; pageToken?: string }, options: RequestOptions = {}): Promise<unknown> {
    const { account, ...rest } = params;
    return this.call("GET", "/v1/{account}:listSubscribers", { ...rest, pathParams: { account } }, options);
  }

  /** `POST /v1/{account}:register` — registers a service account as subscriber. */
  registerSubscriber(params: CommonParams & { account: string; body?: unknown }, options: RequestOptions = {}): Promise<unknown> {
    const { account, body, ...rest } = params;
    return this.call("POST", "/v1/{account}:register", { ...rest, body, pathParams: { account } }, options);
  }

  /** `POST /v1/{account}:unregister` — unregisters a service account as subscriber. */
  unregisterSubscriber(params: CommonParams & { account: string; body?: unknown }, options: RequestOptions = {}): Promise<unknown> {
    const { account, body, ...rest } = params;
    return this.call("POST", "/v1/{account}:unregister", { ...rest, body, pathParams: { account } }, options);
  }

  /** `GET /v1/{customer}:listPurchasableOffers` — lists Offers purchasable for a customer. */
  listPurchasableOffers(params: CommonParams & { customer: string; languageCode?: string; pageSize?: number; pageToken?: string }, options: RequestOptions = {}): Promise<unknown> {
    const { customer, ...rest } = params;
    return this.call("GET", "/v1/{customer}:listPurchasableOffers", { ...rest, pathParams: { customer } }, options);
  }

  /** `GET /v1/{customer}:listPurchasableSkus` — lists SKUs purchasable for a customer. */
  listPurchasableSkus(params: CommonParams & { customer: string; languageCode?: string; pageSize?: number; pageToken?: string }, options: RequestOptions = {}): Promise<unknown> {
    const { customer, ...rest } = params;
    return this.call("GET", "/v1/{customer}:listPurchasableSkus", { ...rest, pathParams: { customer } }, options);
  }

  /** `POST /v1/{customer}:provisionCloudIdentity` — provisions a Cloud Identity. */
  provisionCloudIdentity(params: CommonParams & { customer: string; body?: unknown }, options: RequestOptions = {}): Promise<unknown> {
    const { customer, body, ...rest } = params;
    return this.call("POST", "/v1/{customer}:provisionCloudIdentity", { ...rest, body, pathParams: { customer } }, options);
  }

  /** `GET /v1/{customer}:queryEligibleBillingAccounts` — lists eligible billing accounts. */
  queryEligibleBillingAccounts(params: CommonParams & { customer: string; skus?: readonly string[] }, options: RequestOptions = {}): Promise<unknown> {
    const { customer, ...rest } = params;
    return this.call("GET", "/v1/{customer}:queryEligibleBillingAccounts", { ...rest, pathParams: { customer } }, options);
  }

  /** `GET /v1/{entitlement}:lookupOffer` — returns the Offer of an entitlement. */
  lookupOffer(params: CommonParams & { entitlement: string }, options: RequestOptions = {}): Promise<unknown> {
    const { entitlement, ...rest } = params;
    return this.call("GET", "/v1/{entitlement}:lookupOffer", { ...rest, pathParams: { entitlement } }, options);
  }

  /** `DELETE /v1/{name}` — deletes a long-running operation. */
  deleteOperation(params: CommonParams & { name: string }, options: RequestOptions = {}): Promise<unknown> {
    const { name, ...rest } = params;
    return this.call("DELETE", "/v1/{name}", { ...rest, pathParams: { name } }, options);
  }

  /** `GET /v1/{name}` — lists operations matching a filter. */
  listOperations(params: CommonParams & { name: string; filter?: string; pageSize?: number; pageToken?: string }, options: RequestOptions = {}): Promise<unknown> {
    const { name, ...rest } = params;
    return this.call("GET", "/v1/{name}", { ...rest, pathParams: { name } }, options);
  }

  /** `PATCH /v1/{name}` — updates a CustomerRepricingConfig. */
  patchCustomerRepricingConfig(params: CommonParams & { name: string; updateMask?: string; body?: unknown }, options: RequestOptions = {}): Promise<unknown> {
    const { name, body, ...rest } = params;
    return this.call("PATCH", "/v1/{name}", { ...rest, body, pathParams: { name } }, options);
  }

  /** `POST /v1/{name}:activate` — activates a suspended entitlement. */
  activateEntitlement(params: CommonParams & { name: string; body?: unknown }, options: RequestOptions = {}): Promise<unknown> {
    const { name, body, ...rest } = params;
    return this.call("POST", "/v1/{name}:activate", { ...rest, body, pathParams: { name } }, options);
  }

  /** `POST /v1/{name}:cancel` — starts asynchronous cancellation of an operation. */
  cancelOperation(params: CommonParams & { name: string; body?: unknown }, options: RequestOptions = {}): Promise<unknown> {
    const { name, body, ...rest } = params;
    return this.call("POST", "/v1/{name}:cancel", { ...rest, body, pathParams: { name } }, options);
  }

  /** `POST /v1/{name}:changeOffer` — updates the Offer of an entitlement. */
  changeOffer(params: CommonParams & { name: string; body?: unknown }, options: RequestOptions = {}): Promise<unknown> {
    const { name, body, ...rest } = params;
    return this.call("POST", "/v1/{name}:changeOffer", { ...rest, body, pathParams: { name } }, options);
  }

  /** `POST /v1/{name}:changeParameters` — changes entitlement parameters. */
  changeParameters(params: CommonParams & { name: string; body?: unknown }, options: RequestOptions = {}): Promise<unknown> {
    const { name, body, ...rest } = params;
    return this.call("POST", "/v1/{name}:changeParameters", { ...rest, body, pathParams: { name } }, options);
  }

  /** `POST /v1/{name}:changeRenewalSettings` — updates renewal settings. */
  changeRenewalSettings(params: CommonParams & { name: string; body?: unknown }, options: RequestOptions = {}): Promise<unknown> {
    const { name, body, ...rest } = params;
    return this.call("POST", "/v1/{name}:changeRenewalSettings", { ...rest, body, pathParams: { name } }, options);
  }

  /** `POST /v1/{name}:run` — begins generation of report data. */
  runReportJob(params: CommonParams & { name: string; body?: unknown }, options: RequestOptions = {}): Promise<unknown> {
    const { name, body, ...rest } = params;
    return this.call("POST", "/v1/{name}:run", { ...rest, body, pathParams: { name } }, options);
  }

  /** `POST /v1/{name}:startPaidService` — starts paid service for a trial entitlement. */
  startPaidService(params: CommonParams & { name: string; body?: unknown }, options: RequestOptions = {}): Promise<unknown> {
    const { name, body, ...rest } = params;
    return this.call("POST", "/v1/{name}:startPaidService", { ...rest, body, pathParams: { name } }, options);
  }

  /** `POST /v1/{name}:suspend` — suspends a fulfilled entitlement. */
  suspendEntitlement(params: CommonParams & { name: string; body?: unknown }, options: RequestOptions = {}): Promise<unknown> {
    const { name, body, ...rest } = params;
    return this.call("POST", "/v1/{name}:suspend", { ...rest, body, pathParams: { name } }, options);
  }

  /** `GET /v1/{parent}/billableSkus` — lists the Billable SKUs in a SKU group. */
  listBillableSkus(params: CommonParams & { parent: string; pageSize?: number; pageToken?: string }, options: RequestOptions = {}): Promise<unknown> {
    const { parent, ...rest } = params;
    return this.call("GET", "/v1/{parent}/billableSkus", { ...rest, pathParams: { parent } }, options);
  }

  /** `GET /v1/{parent}/channelPartnerLinks` — lists ChannelPartnerLinks of a distributor. */
  listChannelPartnerLinks(params: CommonParams & { parent: string; pageSize?: number; pageToken?: string; view?: string }, options: RequestOptions = {}): Promise<unknown> {
    const { parent, ...rest } = params;
    return this.call("GET", "/v1/{parent}/channelPartnerLinks", { ...rest, pathParams: { parent } }, options);
  }

  /** `POST /v1/{parent}/channelPartnerLinks` — initiates a channel partner link. */
  createChannelPartnerLink(params: CommonParams & { parent: string; body?: unknown }, options: RequestOptions = {}): Promise<unknown> {
    const { parent, body, ...rest } = params;
    return this.call("POST", "/v1/{parent}/channelPartnerLinks", { ...rest, body, pathParams: { parent } }, options);
  }

  /** `GET /v1/{parent}/channelPartnerRepricingConfigs` — lists channel partner repricing configs. */
  listChannelPartnerRepricingConfigs(params: CommonParams & { parent: string; filter?: string; pageSize?: number; pageToken?: string }, options: RequestOptions = {}): Promise<unknown> {
    const { parent, ...rest } = params;
    return this.call("GET", "/v1/{parent}/channelPartnerRepricingConfigs", { ...rest, pathParams: { parent } }, options);
  }

  /** `POST /v1/{parent}/channelPartnerRepricingConfigs` — creates a channel partner repricing config. */
  createChannelPartnerRepricingConfig(params: CommonParams & { parent: string; body?: unknown }, options: RequestOptions = {}): Promise<unknown> {
    const { parent, body, ...rest } = params;
    return this.call("POST", "/v1/{parent}/channelPartnerRepricingConfigs", { ...rest, body, pathParams: { parent } }, options);
  }

  /** `GET /v1/{parent}/customerRepricingConfigs` — lists customer repricing configs. */
  listCustomerRepricingConfigs(params: CommonParams & { parent: string; filter?: string; pageSize?: number; pageToken?: string }, options: RequestOptions = {}): Promise<unknown> {
    const { parent, ...rest } = params;
    return this.call("GET", "/v1/{parent}/customerRepricingConfigs", { ...rest, pathParams: { parent } }, options);
  }

  /** `POST /v1/{parent}/customerRepricingConfigs` — creates a customer repricing config. */
  createCustomerRepricingConfig(params: CommonParams & { parent: string; body?: unknown }, options: RequestOptions = {}): Promise<unknown> {
    const { parent, body, ...rest } = params;
    return this.call("POST", "/v1/{parent}/customerRepricingConfigs", { ...rest, body, pathParams: { parent } }, options);
  }

  /** `GET /v1/{parent}/customers` — lists customers. */
  listCustomers(params: CommonParams & { parent: string; filter?: string; pageSize?: number; pageToken?: string }, options: RequestOptions = {}): Promise<unknown> {
    const { parent, ...rest } = params;
    return this.call("GET", "/v1/{parent}/customers", { ...rest, pathParams: { parent } }, options);
  }

  /** `POST /v1/{parent}/customers` — creates a customer. */
  createCustomer(params: CommonParams & { parent: string; body?: unknown }, options: RequestOptions = {}): Promise<unknown> {
    const { parent, body, ...rest } = params;
    return this.call("POST", "/v1/{parent}/customers", { ...rest, body, pathParams: { parent } }, options);
  }

  /** `POST /v1/{parent}/customers:import` — imports a customer from Cloud Identity. */
  importCustomer(params: CommonParams & { parent: string; body?: unknown }, options: RequestOptions = {}): Promise<unknown> {
    const { parent, body, ...rest } = params;
    return this.call("POST", "/v1/{parent}/customers:import", { ...rest, body, pathParams: { parent } }, options);
  }

  /** `GET /v1/{parent}/entitlements` — lists entitlements of a customer. */
  listEntitlements(params: CommonParams & { parent: string; pageSize?: number; pageToken?: string }, options: RequestOptions = {}): Promise<unknown> {
    const { parent, ...rest } = params;
    return this.call("GET", "/v1/{parent}/entitlements", { ...rest, pathParams: { parent } }, options);
  }

  /** `POST /v1/{parent}/entitlements` — creates an entitlement. */
  createEntitlement(params: CommonParams & { parent: string; body?: unknown }, options: RequestOptions = {}): Promise<unknown> {
    const { parent, body, ...rest } = params;
    return this.call("POST", "/v1/{parent}/entitlements", { ...rest, body, pathParams: { parent } }, options);
  }

  /** `GET /v1/{parent}/offers` — lists the Offers the reseller can sell. */
  listOffers(params: CommonParams & { parent: string; filter?: string; languageCode?: string; pageSize?: number; pageToken?: string; showFutureOffers?: boolean }, options: RequestOptions = {}): Promise<unknown> {
    const { parent, ...rest } = params;
    return this.call("GET", "/v1/{parent}/offers", { ...rest, pathParams: { parent } }, options);
  }

  /** `GET /v1/{parent}/reports` — lists the reports RunReportJob can run. */
  listReports(params: CommonParams & { parent: string; languageCode?: string; pageSize?: number; pageToken?: string }, options: RequestOptions = {}): Promise<unknown> {
    const { parent, ...rest } = params;
    return this.call("GET", "/v1/{parent}/reports", { ...rest, pathParams: { parent } }, options);
  }

  /** `GET /v1/{parent}/skuGroups` — lists rebilling supported SKU groups. */
  listSkuGroups(params: CommonParams & { parent: string; pageSize?: number; pageToken?: string }, options: RequestOptions = {}): Promise<unknown> {
    const { parent, ...rest } = params;
    return this.call("GET", "/v1/{parent}/skuGroups", { ...rest, pathParams: { parent } }, options);
  }

  /** `POST /v1/{parent}:checkCloudIdentityAccountsExist` — confirms Cloud Identity accounts. */
  checkCloudIdentityAccountsExist(params: CommonParams & { parent: string; body?: unknown }, options: RequestOptions = {}): Promise<unknown> {
    const { parent, body, ...rest } = params;
    return this.call("POST", "/v1/{parent}:checkCloudIdentityAccountsExist", { ...rest, body, pathParams: { parent } }, options);
  }

  /** `GET /v1/{parent}:listEntitlementChanges` — lists entitlement history. */
  listEntitlementChanges(params: CommonParams & { parent: string; filter?: string; pageSize?: number; pageToken?: string }, options: RequestOptions = {}): Promise<unknown> {
    const { parent, ...rest } = params;
    return this.call("GET", "/v1/{parent}:listEntitlementChanges", { ...rest, pathParams: { parent } }, options);
  }

  /** `POST /v1/{parent}:listTransferableOffers` — lists transferable Offers. */
  listTransferableOffers(params: CommonParams & { parent: string; body?: unknown }, options: RequestOptions = {}): Promise<unknown> {
    const { parent, body, ...rest } = params;
    return this.call("POST", "/v1/{parent}:listTransferableOffers", { ...rest, body, pathParams: { parent } }, options);
  }

  /** `POST /v1/{parent}:listTransferableSkus` — lists transferable SKUs. */
  listTransferableSkus(params: CommonParams & { parent: string; body?: unknown }, options: RequestOptions = {}): Promise<unknown> {
    const { parent, body, ...rest } = params;
    return this.call("POST", "/v1/{parent}:listTransferableSkus", { ...rest, body, pathParams: { parent } }, options);
  }

  /** `POST /v1/{parent}:transferEntitlements` — transfers entitlements to a new reseller. */
  transferEntitlements(params: CommonParams & { parent: string; body?: unknown }, options: RequestOptions = {}): Promise<unknown> {
    const { parent, body, ...rest } = params;
    return this.call("POST", "/v1/{parent}:transferEntitlements", { ...rest, body, pathParams: { parent } }, options);
  }

  /** `POST /v1/{parent}:transferEntitlementsToGoogle` — transfers entitlements to Google. */
  transferEntitlementsToGoogle(params: CommonParams & { parent: string; body?: unknown }, options: RequestOptions = {}): Promise<unknown> {
    const { parent, body, ...rest } = params;
    return this.call("POST", "/v1/{parent}:transferEntitlementsToGoogle", { ...rest, body, pathParams: { parent } }, options);
  }

  /** `POST /v1/{reportJob}:fetchReportResults` — retrieves report data. */
  fetchReportResults(params: CommonParams & { reportJob: string; body?: unknown }, options: RequestOptions = {}): Promise<unknown> {
    const { reportJob, body, ...rest } = params;
    return this.call("POST", "/v1/{reportJob}:fetchReportResults", { ...rest, body, pathParams: { reportJob } }, options);
  }
}

/** Convenience factory mirroring `new CloudChannelClient(options)`. */
export function createClient(options: ClientOptions = {}): CloudChannelClient {
  return new CloudChannelClient(options);
}
