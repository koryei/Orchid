/**
 * Zero-dependency TypeScript SDK for the Google Cloud Channel API v1
 * (`apisguru-apis-googleapis.com-cloudchannel-v1-openapi`).
 *
 * Web Standards only: `fetch`, `URL`, `Headers` and `AbortController`.
 * Hostile input is hardened against origin overrides, path traversal,
 * prototype pollution, CRLF/header injection, oversized payloads, and
 * concurrent OAuth refresh races.
 *
 * Every operation is one row of a compact route table. The typed methods are
 * generated from that table in the constructor, so no endpoint is written out
 * twice and the minified bundle stays far below 5 KB gzipped.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Compact route table: one row per OpenAPI operation (43 operations). */
const ROWS = [
  ["GET", "/v1/products", "listProducts"],
  ["GET", "/v1/{parent}/skus", "listSkus"],
  ["GET", "/v1/{account}:listSubscribers", "listSubscribers"],
  ["POST", "/v1/{account}:register", "registerSubscriber"],
  ["POST", "/v1/{account}:unregister", "unregisterSubscriber"],
  ["GET", "/v1/{customer}:listPurchasableOffers", "listPurchasableOffers"],
  ["GET", "/v1/{customer}:listPurchasableSkus", "listPurchasableSkus"],
  ["POST", "/v1/{customer}:provisionCloudIdentity", "provisionCloudIdentity"],
  ["GET", "/v1/{customer}:queryEligibleBillingAccounts", "queryEligibleBillingAccounts"],
  ["GET", "/v1/{entitlement}:lookupOffer", "lookupOffer"],
  ["DELETE", "/v1/{name}", "deleteOperation"],
  ["GET", "/v1/{name}", "listOperations"],
  ["PATCH", "/v1/{name}", "patchCustomerRepricingConfig"],
  ["POST", "/v1/{name}:activate", "activateEntitlement"],
  ["POST", "/v1/{name}:cancel", "cancelOperation"],
  ["POST", "/v1/{name}:changeOffer", "changeOffer"],
  ["POST", "/v1/{name}:changeParameters", "changeParameters"],
  ["POST", "/v1/{name}:changeRenewalSettings", "changeRenewalSettings"],
  ["POST", "/v1/{name}:run", "runReportJob"],
  ["POST", "/v1/{name}:startPaidService", "startPaidService"],
  ["POST", "/v1/{name}:suspend", "suspendEntitlement"],
  ["GET", "/v1/{parent}/billableSkus", "listBillableSkus"],
  ["GET", "/v1/{parent}/channelPartnerLinks", "listChannelPartnerLinks"],
  ["POST", "/v1/{parent}/channelPartnerLinks", "createChannelPartnerLink"],
  ["GET", "/v1/{parent}/channelPartnerRepricingConfigs", "listChannelPartnerRepricingConfigs"],
  ["POST", "/v1/{parent}/channelPartnerRepricingConfigs", "createChannelPartnerRepricingConfig"],
  ["GET", "/v1/{parent}/customerRepricingConfigs", "listCustomerRepricingConfigs"],
  ["POST", "/v1/{parent}/customerRepricingConfigs", "createCustomerRepricingConfig"],
  ["GET", "/v1/{parent}/customers", "listCustomers"],
  ["POST", "/v1/{parent}/customers", "createCustomer"],
  ["POST", "/v1/{parent}/customers:import", "importCustomer"],
  ["GET", "/v1/{parent}/entitlements", "listEntitlements"],
  ["POST", "/v1/{parent}/entitlements", "createEntitlement"],
  ["GET", "/v1/{parent}/offers", "listOffers"],
  ["GET", "/v1/{parent}/reports", "listReports"],
  ["GET", "/v1/{parent}/skuGroups", "listSkuGroups"],
  ["POST", "/v1/{parent}:checkCloudIdentityAccountsExist", "checkCloudIdentityAccountsExist"],
  ["GET", "/v1/{parent}:listEntitlementChanges", "listEntitlementChanges"],
  ["POST", "/v1/{parent}:listTransferableOffers", "listTransferableOffers"],
  ["POST", "/v1/{parent}:listTransferableSkus", "listTransferableSkus"],
  ["POST", "/v1/{parent}:transferEntitlements", "transferEntitlements"],
  ["POST", "/v1/{parent}:transferEntitlementsToGoogle", "transferEntitlementsToGoogle"],
  ["POST", "/v1/{reportJob}:fetchReportResults", "fetchReportResults"],
] as const;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROWS.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | readonly (string | number | boolean)[] | null | undefined;

/** Arbitrary JSON payload accepted as a request body. */
export type JsonObject = { readonly [key: string]: unknown };

/** Query parameters shared by every Google API operation. */
export interface CommonParams {
  dollarXgafv?: "1" | "2";
  accessToken?: string;
  alt?: "json" | "media" | "proto";
  callback?: string;
  fields?: string;
  key?: string;
  oauthToken?: string;
  prettyPrint?: boolean;
  quotaUser?: string;
  uploadType?: string;
  uploadProtocol?: string;
  readonly [param: string]: unknown;
}

/** Path parameters plus optional query parameters and JSON body. */
export interface CallArgs extends CommonParams {
  pathParams?: Record<string, string | number | boolean>;
  body?: unknown;
}

/** Constructor options for {@link CloudChannelClient}. */
export interface ClientOptions {
  baseUrl?: string;
  accessToken?: string;
  apiKey?: string;
  headers?: Record<string, string>;
  timeoutMs?: number;
  maxRetries?: number;
  baseDelayMs?: number;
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

/** Signature shared by every generated operation method. */
export type OperationMethod = (params?: CommonParams, options?: RequestOptions) => Promise<unknown>;

/**
 * Typed operation methods generated from the route table at construction
 * time. The declarations below are type-only: they are erased from the bundle
 * and each one is backed by a single table-driven closure.
 */
export interface CloudChannelClient {
  listProducts: OperationMethod;
  listSkus: OperationMethod;
  listSubscribers: OperationMethod;
  registerSubscriber: OperationMethod;
  unregisterSubscriber: OperationMethod;
  listPurchasableOffers: OperationMethod;
  listPurchasableSkus: OperationMethod;
  provisionCloudIdentity: OperationMethod;
  queryEligibleBillingAccounts: OperationMethod;
  lookupOffer: OperationMethod;
  deleteOperation: OperationMethod;
  listOperations: OperationMethod;
  patchCustomerRepricingConfig: OperationMethod;
  activateEntitlement: OperationMethod;
  cancelOperation: OperationMethod;
  changeOffer: OperationMethod;
  changeParameters: OperationMethod;
  changeRenewalSettings: OperationMethod;
  runReportJob: OperationMethod;
  startPaidService: OperationMethod;
  suspendEntitlement: OperationMethod;
  listBillableSkus: OperationMethod;
  listChannelPartnerLinks: OperationMethod;
  createChannelPartnerLink: OperationMethod;
  listChannelPartnerRepricingConfigs: OperationMethod;
  createChannelPartnerRepricingConfig: OperationMethod;
  listCustomerRepricingConfigs: OperationMethod;
  createCustomerRepricingConfig: OperationMethod;
  listCustomers: OperationMethod;
  createCustomer: OperationMethod;
  importCustomer: OperationMethod;
  listEntitlements: OperationMethod;
  createEntitlement: OperationMethod;
  listOffers: OperationMethod;
  listReports: OperationMethod;
  listSkuGroups: OperationMethod;
  checkCloudIdentityAccountsExist: OperationMethod;
  listEntitlementChanges: OperationMethod;
  listTransferableOffers: OperationMethod;
  listTransferableSkus: OperationMethod;
  transferEntitlements: OperationMethod;
  transferEntitlementsToGoogle: OperationMethod;
  fetchReportResults: OperationMethod;
}

const BASE = "https://cloudchannel.googleapis.com";
const RETRYABLE = new Set<number>([429, 502, 503, 504]);
const METHODS = new Set<string>(["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD", "OPTIONS"]);
const POLLUTED = new Set<string>(["__proto__", "constructor", "prototype"]);
const COMMON: Readonly<Record<string, string>> = {
  dollarXgafv: "$.xgafv",
  accessToken: "access_token",
  oauthToken: "oauth_token",
  uploadProtocol: "upload_protocol",
};
const RESERVED = new Set<string>(["pathParams", "body", ...Object.keys(COMMON)]);

/** Maximum accepted JSON nesting depth for request bodies (stack-safe). */
export const MAX_BODY_DEPTH = 32;
/** Maximum accepted characters of a serialized request body. */
export const MAX_BODY_BYTES = 1_048_576;
/** Maximum accepted length of any single path parameter value. */
export const MAX_PATH_PARAM_LENGTH = 1024;
/** Maximum accepted length of any single query parameter value. */
export const MAX_QUERY_VALUE_LENGTH = 8192;

/** Path placeholders of a template, for example `["parent"]` for `/v1/{parent}/skus`. */
function placeholders(path: string): string[] {
  return [...path.matchAll(/\{([^}]+)\}/g)].map((match) => match[1] ?? "");
}

/** Split params into path parameters (by placeholder name) and query/body. */
function toArgs(path: string, params: Record<string, unknown>): CallArgs {
  const pathParams: Record<string, string | number | boolean> = {};
  const rest: Record<string, unknown> = { ...params };
  for (const name of placeholders(path)) {
    const value = rest[name];
    delete rest[name];
    if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
      pathParams[name] = value;
    }
  }
  return { ...rest, pathParams };
}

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
function safeText(value: string, label: string, max: number): string {
  if (value.length > max) {
    throw new Error(`${label} exceeds the maximum length of ${max} characters`);
  }
  if (/[\u0000-\u001f\u007f]/.test(value)) {
    throw new Error(`${label} contains control characters`);
  }
  return value;
}

/** Reject CRLF and NUL in a header value (header injection). */
function headerValue(value: string): string {
  if (/[\r\n\u0000]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/** Reject traversal, encoded slashes, origin overrides and CRLF in a path parameter. */
function pathParam(value: string | number | boolean, name: string): string {
  const raw = String(value).replace(/^\/+/, "");
  if (raw.length === 0) {
    throw new Error(`Empty path parameter: ${name}`);
  }
  safeText(raw, `Path parameter ${name}`, MAX_PATH_PARAM_LENGTH);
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

/** True when the caller signal is already aborted (narrowing-free helper). */
function callerAborted(options: RequestOptions): boolean {
  const signal: AbortSignal | undefined = options.signal;
  return signal !== undefined && signal.aborted;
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

function isScalar(value: unknown): boolean {
  return typeof value === "string" || typeof value === "number" || typeof value === "boolean";
}

function isQueryValue(value: unknown): value is Exclude<QueryValue, null | undefined> {
  return isScalar(value) || (Array.isArray(value) && value.every(isScalar));
}

function queryText(value: Exclude<QueryValue, null | undefined>): string {
  if (Array.isArray(value)) {
    return value.map(String).join(",");
  }
  return String(value);
}

/** Single stack-safe walk: reject prototype pollution and cap nesting depth. */
function inspect(body: unknown): void {
  const stack: { node: unknown; depth: number }[] = [{ node: body, depth: 1 }];
  while (stack.length > 0) {
    const entry = stack.pop();
    if (!entry) {
      continue;
    }
    if (entry.depth > MAX_BODY_DEPTH) {
      throw new Error(`Request body exceeds the maximum nesting depth of ${MAX_BODY_DEPTH}`);
    }
    const node = entry.node;
    if (node === null || typeof node !== "object") {
      continue;
    }
    if (Array.isArray(node)) {
      for (const child of node) {
        stack.push({ node: child, depth: entry.depth + 1 });
      }
      continue;
    }
    for (const [key, child] of Object.entries(node as Record<string, unknown>)) {
      if (POLLUTED.has(key)) {
        throw new Error(`Unsafe property "${key}" in request body (prototype pollution blocked)`);
      }
      stack.push({ node: child, depth: entry.depth + 1 });
    }
  }
}

/** Validate and serialize a request body (pollution, depth, size). */
function serializeBody(body: unknown): string {
  inspect(body);
  const payload = JSON.stringify(body);
  if (payload.length > MAX_BODY_BYTES) {
    throw new Error(`Request body exceeds the maximum size of ${MAX_BODY_BYTES} bytes`);
  }
  return payload;
}

/** Maximum nodes visited while summarising an error payload (bounded work). */
const MAX_SUMMARY_NODES = 64;

/**
 * Reduce a hostile payload to a short summary without echoing nested
 * structures. Walks at most {@link MAX_SUMMARY_NODES} nodes, so a deeply
 * nested or cyclic body cannot stall error reporting.
 */
function summarize(payload: unknown): string {
  if (typeof payload === "string") {
    return payload.length > 200 ? payload.slice(0, 200) : payload;
  }
  if (payload === null || typeof payload !== "object") {
    return String(payload);
  }
  const stack: unknown[] = [payload];
  let visited = 0;
  let firstObject: Record<string, unknown> | null = null;
  while (stack.length > 0 && visited < MAX_SUMMARY_NODES) {
    const node = stack.shift();
    visited += 1;
    if (node === null || typeof node !== "object") {
      continue;
    }
    if (Array.isArray(node)) {
      for (const child of node.slice(0, 8)) {
        stack.push(child);
      }
      continue;
    }
    const record = node as Record<string, unknown>;
    firstObject ??= record;
    for (const key of ["error", "message", "error_description"]) {
      const value = record[key];
      if (typeof value === "string" && value.length > 0) {
        return value.length > 200 ? value.slice(0, 200) : value;
      }
    }
    for (const key of ["error", "message", "errors", "details"]) {
      const value = record[key];
      if (value !== null && typeof value === "object") {
        stack.push(value);
      }
    }
  }
  const keys = firstObject === null ? [] : Object.keys(firstObject).slice(0, 8);
  return `object with keys [${keys.join(", ")}]`;
}

/** Strip bearer material and configured secrets from an error message. */
function redact(text: string, secrets: readonly string[]): string {
  let output = text;
  for (const secret of secrets) {
    if (secret.length > 0) {
      output = output.split(secret).join("[REDACTED]");
    }
  }
  return output.replace(/Bearer\s+[A-Za-z0-9._~+/=-]+/gi, "Bearer [REDACTED]");
}

/** Typed client for the Google Cloud Channel API v1. */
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
    this.baseUrl = options.baseUrl ?? BASE;
    this.accessToken = options.accessToken;
    this.apiKey = options.apiKey;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    const generated = this as unknown as Record<string, unknown>;
    for (const [method, path, operationId] of ROWS) {
      generated[operationId] = (params: Record<string, unknown> = {}, callOptions?: RequestOptions): Promise<unknown> =>
        this.call(method, path, toArgs(path, params), callOptions);
    }
  }

  /** Register the OAuth refresh callback used when a token expires. */
  setRefreshHandler(refresh: () => Promise<string>): void {
    this.refreshFn = refresh;
  }

  /** Current bearer token, or `undefined` when the client is anonymous. */
  get token(): string | undefined {
    return this.accessToken;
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
    const template = safeText(pathTemplate, "Path template", MAX_QUERY_VALUE_LENGTH);
    if (!template.startsWith("/") || template.includes("..") || template.includes("\\") || template.includes("://")) {
      throw new Error(`Unsafe path template: ${template}`);
    }
    const params = Object.create(null) as Record<string, string | number | boolean>;
    for (const [key, value] of Object.entries(pathParams)) {
      if (POLLUTED.has(key)) {
        throw new Error(`Unsafe path parameter name: ${key}`);
      }
      params[key] = value;
    }
    const resolved = template.replace(/\{([^}]+)\}/g, (_match, name: string) => {
      const value = params[name];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${name}`);
      }
      return pathParam(value, name);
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
      if (POLLUTED.has(key)) {
        throw new Error(`Unsafe query parameter name: ${key}`);
      }
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, safeText(queryText(value), `Query parameter ${key}`, MAX_QUERY_VALUE_LENGTH));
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
    if (!METHODS.has(verb)) {
      throw new Error(`Unsupported HTTP method: ${method}`);
    }
    const query: Record<string, QueryValue> = {};
    for (const [key, value] of Object.entries(args)) {
      if (RESERVED.has(key) || !isQueryValue(value)) {
        continue;
      }
      if (POLLUTED.has(key)) {
        throw new Error(`Unsafe query parameter name: ${key}`);
      }
      query[COMMON[key] ?? key] = value;
    }
    if (this.apiKey !== undefined && query["key"] === undefined) {
      query["key"] = this.apiKey;
    }
    const url = this.buildUrl(pathTemplate, args.pathParams, query);
    const payload = args.body === undefined ? undefined : serializeBody(args.body);

    for (let attempt = 0; ; attempt += 1) {
      if (callerAborted(options)) {
        throw new Error(`Request aborted: ${verb} ${pathTemplate}`);
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      const retryable = attempt < this.maxRetries;
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(safeText(key, "Header name", 256), headerValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.accessToken !== undefined) {
          headers.set("Authorization", headerValue(`Bearer ${this.accessToken}`));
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
        const parsed = parseBody(await response.text(), response.ok);
        if (response.ok) {
          return parsed as T;
        }
        if (response.status === 401 && this.refreshFn !== null && retryable) {
          await this.refreshAccessToken();
          continue;
        }
        if (RETRYABLE.has(response.status) && retryable) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        const secrets = [this.accessToken ?? "", this.apiKey ?? ""];
        throw new ApiError(
          redact(`${verb} ${pathTemplate} failed with HTTP ${response.status}: ${summarize(parsed)}`, secrets),
          response.status,
          parsed
        );
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        const giveUp = !retryable || controller.signal.aborted || callerAborted(options);
        if (giveUp) {
          throw error;
        }
        await sleep(this.baseDelayMs * (attempt + 1));
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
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

/** Convenience factory mirroring `new CloudChannelClient(options)`. */
export function createClient(options: ClientOptions = {}): CloudChannelClient {
  return new CloudChannelClient(options);
}
