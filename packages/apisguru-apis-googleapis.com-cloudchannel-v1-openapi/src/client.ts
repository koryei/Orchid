/**
 * Zero-dependency TypeScript SDK for the Google Cloud Channel API v1
 * (`apisguru-apis-googleapis.com-cloudchannel-v1-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Every outbound value is hardened against hostile input: origin overrides,
 * path traversal, prototype pollution, CRLF/header injection, oversized or
 * deeply nested payloads, and concurrent OAuth refresh races.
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
  /** API key sent as the `key` query parameter. */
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
const ALLOWED_METHODS = new Set<string>(["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD", "OPTIONS"]);
const POLLUTION_KEYS = new Set<string>(["__proto__", "constructor", "prototype"]);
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

/** Maximum accepted JSON nesting depth for request bodies (stack-safe). */
export const MAX_BODY_DEPTH = 32;
/** Maximum accepted characters of a serialized request body. */
export const MAX_BODY_BYTES = 1_048_576;
/** Maximum accepted length of any single path parameter value. */
export const MAX_PATH_PARAM_LENGTH = 1024;
/** Maximum accepted length of any single query parameter value. */
export const MAX_QUERY_VALUE_LENGTH = 8192;

/** Decode every layer of percent-encoding so `%2e%2e` cannot hide a traversal. */
function fullyDecode(value: string): string {
  let current = value;
  for (let round = 0; round < 5; round += 1) {
    let next: string;
    try {
      next = decodeURIComponent(current);
    } catch {
      return current;
    }
    if (next === current) {
      return current;
    }
    current = next;
  }
  return current;
}

/** Enforce a hard length cap and reject control characters. */
function assertSafeText(value: string, label: string, maxLength: number): string {
  if (value.length > maxLength) {
    throw new Error(`${label} exceeds the maximum length of ${maxLength} characters`);
  }
  if (/[\u0000-\u001f\u007f]/.test(value)) {
    throw new Error(`${label} contains control characters`);
  }
  return value;
}

/** Reject CRLF and control characters in a header value (header injection). */
function sanitizeHeaderValue(value: string): string {
  if (/[\r\n\u0000]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/** Reject traversal, encoded slashes, origin overrides and CRLF in a path parameter. */
function sanitizePathParam(value: string | number | boolean, name: string): string {
  const raw = String(value).replace(/^\/+/, "");
  if (raw.length === 0) {
    throw new Error(`Empty path parameter: ${name}`);
  }
  assertSafeText(raw, `Path parameter ${name}`, MAX_PATH_PARAM_LENGTH);
  const decoded = fullyDecode(raw);
  if (
    decoded.includes("..") ||
    raw.includes("..") ||
    decoded.includes("\\") ||
    raw.includes("\\") ||
    decoded.includes("?") ||
    decoded.includes("#") ||
    /[%\/]2e|%2f|%5c/i.test(raw)
  ) {
    throw new Error(`Unsafe path parameter ${name}: ${raw}`);
  }
  if (/[\r\n]/.test(decoded)) {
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

/** Reject prototype-pollution keys anywhere in a request body (iterative, stack-safe). */
function assertNoPrototypePollution(value: unknown): void {
  const stack: unknown[] = [value];
  while (stack.length > 0) {
    const current = stack.pop();
    if (Array.isArray(current)) {
      for (const item of current) {
        stack.push(item);
      }
      continue;
    }
    if (current === null || typeof current !== "object") {
      continue;
    }
    for (const key of Object.keys(current as Record<string, unknown>)) {
      if (POLLUTION_KEYS.has(key)) {
        throw new Error(`Unsafe property "${key}" in request body (prototype pollution blocked)`);
      }
      stack.push((current as Record<string, unknown>)[key]);
    }
  }
}

/** Measure JSON nesting depth iteratively so hostile payloads cannot blow the stack. */
function measureDepth(value: unknown): number {
  const stack: { node: unknown; depth: number }[] = [{ node: value, depth: 1 }];
  let deepest = 0;
  while (stack.length > 0) {
    const entry = stack.pop();
    if (!entry) {
      continue;
    }
    const { node, depth } = entry;
    if (depth > deepest) {
      deepest = depth;
    }
    if (node === null || typeof node !== "object") {
      continue;
    }
    const children = Array.isArray(node) ? node : Object.values(node as Record<string, unknown>);
    for (const child of children) {
      stack.push({ node: child, depth: depth + 1 });
    }
  }
  return deepest;
}

/** Serialize a request body after depth, size and prototype-pollution validation. */
function serializeBody(body: unknown): string {
  assertNoPrototypePollution(body);
  if (measureDepth(body) > MAX_BODY_DEPTH) {
    throw new Error(`Request body exceeds the maximum nesting depth of ${MAX_BODY_DEPTH}`);
  }
  const payload = JSON.stringify(body);
  if (payload.length > MAX_BODY_BYTES) {
    throw new Error(`Request body exceeds the maximum size of ${MAX_BODY_BYTES} bytes`);
  }
  return payload;
}

/** Reduce a hostile payload to a short summary without echoing nested structures. */
function summarize(payload: unknown): string {
  if (typeof payload === "string") {
    return payload.length > 200 ? `${payload.slice(0, 200)}` : payload;
  }
  if (payload === null || payload === undefined) {
    return String(payload);
  }
  if (typeof payload === "object") {
    const record = payload as Record<string, unknown>;
    const message = record["error"];
    if (typeof message === "string") {
      return message;
    }
    const nested = record["message"];
    if (typeof nested === "string") {
      return nested;
    }
    return `object with keys [${Object.keys(record).slice(0, 8).join(", ")}]`;
  }
  return String(payload);
}

function redactSecrets(text: string, secrets: readonly string[]): string {
  let output = text;
  for (const secret of secrets) {
    if (secret.length > 0) {
      output = output.split(secret).join("[REDACTED]");
    }
  }
  return output.replace(/Bearer\s+[A-Za-z0-9._~+/=-]+/gi, "Bearer [REDACTED]");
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
  private accessToken: string | undefined;
  private readonly apiKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;
  private refreshPromise: Promise<string> | null = null;
  private refreshFn: (() => Promise<string>) | null = null;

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

  /** Register the OAuth refresh callback used when a token expires. */
  setRefreshHandler(refresh: () => Promise<string>): void {
    this.refreshFn = refresh;
  }

  /**
   * Refresh the access token with single-flight semantics: concurrent callers
   * share one in-flight refresh so a token is never fetched twice or leaked.
   */
  async refreshAccessToken(): Promise<string> {
    if (this.refreshPromise === null) {
      const refresh = this.refreshFn;
      if (!refresh) {
        throw new Error("No OAuth refresh handler registered");
      }
      this.refreshPromise = refresh()
        .then((token) => {
          if (typeof token !== "string" || token.length === 0 || /[\r\n]/.test(token)) {
            throw new Error("OAuth refresh returned an invalid access token");
          }
          this.accessToken = token;
          return token;
        })
        .finally(() => {
          this.refreshPromise = null;
        });
    }
    return this.refreshPromise;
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
    if (base.username.length > 0 || base.password.length > 0) {
      throw new Error("Credentials in the base URL are not allowed");
    }
    const template = assertSafeText(pathTemplate, "Path template", MAX_QUERY_VALUE_LENGTH);
    if (!template.startsWith("/") || template.includes("..") || template.includes("\\") || template.includes("://")) {
      throw new Error(`Unsafe path template: ${template}`);
    }
    const params = Object.create(null) as Record<string, string | number | boolean>;
    for (const [key, value] of Object.entries(pathParams)) {
      if (POLLUTION_KEYS.has(key)) {
        throw new Error(`Unsafe path parameter name: ${key}`);
      }
      params[key] = value;
    }
    const resolved = template.replace(/\{([^}]+)\}/g, (_match, name: string) => {
      const value = params[name];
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
    if (url.protocol !== base.protocol) {
      throw new Error("URL protocol mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (POLLUTION_KEYS.has(key)) {
        throw new Error(`Unsafe query parameter name: ${key}`);
      }
      if (value !== undefined && value !== null && value !== "") {
        const normalized = assertSafeText(normalizeQueryValue(value), `Query parameter ${key}`, MAX_QUERY_VALUE_LENGTH);
        url.searchParams.set(key, normalized);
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
    const verb = method.toUpperCase();
    if (!ALLOWED_METHODS.has(verb)) {
      throw new Error(`Unsupported HTTP method: ${method}`);
    }
    const query: Record<string, QueryValue> = {};
    for (const [key, value] of Object.entries(args)) {
      if (RESERVED_ARGS.has(key) || !isQueryValue(value)) {
        continue;
      }
      if (POLLUTION_KEYS.has(key)) {
        throw new Error(`Unsafe query parameter name: ${key}`);
      }
      query[COMMON_QUERY[key] ?? key] = value;
    }
    if (this.apiKey !== undefined && query["key"] === undefined) {
      query["key"] = this.apiKey;
    }
    const url = this.buildUrl(pathTemplate, args.pathParams, query);
    const payload = args.body === undefined ? undefined : serializeBody(args.body);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(assertSafeText(key, "Header name", 256), sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.accessToken !== undefined) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${this.accessToken}`));
        }
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method: verb,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);
        if (response.ok) {
          return parsed as T;
        }
        if (response.status === 401 && this.refreshFn !== null && attempt < this.maxRetries) {
          await this.refreshAccessToken();
          continue;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        const secrets = [this.accessToken ?? "", this.apiKey ?? ""];
        throw new ApiError(
          redactSecrets(`${verb} ${pathTemplate} failed with HTTP ${response.status}: ${summarize(parsed)}`, secrets),
          response.status,
          parsed
        );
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
    throw new Error(`Request failed: ${verb}`);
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
