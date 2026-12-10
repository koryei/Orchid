/**
 * Zero-dependency TypeScript SDK for the Google Cloud Billing API (v1beta).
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
  { method: "GET", path: "/v1beta/skuGroups", operationId: "cloudbilling.skuGroups.list" },
  {
    method: "POST",
    path: "/v1beta/{billingAccount}:estimateCostScenario",
    operationId: "cloudbilling.billingAccounts.estimateCostScenario",
  },
  { method: "GET", path: "/v1beta/{name}", operationId: "cloudbilling.skus.price.get" },
  { method: "GET", path: "/v1beta/{parent}/prices", operationId: "cloudbilling.skus.prices.list" },
  {
    method: "GET",
    path: "/v1beta/{parent}/services",
    operationId: "cloudbilling.billingAccounts.services.list",
  },
  {
    method: "GET",
    path: "/v1beta/{parent}/skuGroups",
    operationId: "cloudbilling.billingAccounts.skuGroups.list",
  },
  { method: "GET", path: "/v1beta/{parent}/skus", operationId: "cloudbilling.skuGroups.skus.list" },
  { method: "POST", path: "/v1beta:estimateCostScenario", operationId: "cloudbilling.estimateCostScenario" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number;

/** Loosely typed JSON object used for deeply nested Google payloads. */
export type JsonObject = Record<string, unknown>;

/** Represents an amount of money with its currency type. */
export interface Money {
  readonly currencyCode?: string;
  readonly units?: string;
  readonly nanos?: number;
}

/** A representation of a decimal value, such as 2.5. */
export interface Decimal {
  readonly value?: string;
}

/** Encapsulates a publicly listed SKU group. */
export interface SkuGroup {
  readonly name?: string;
  readonly displayName?: string;
}

/** Encapsulates the latest price for a SKU. */
export interface Price {
  readonly name?: string;
  readonly currencyCode?: string;
  readonly valueType?: string;
  readonly rate?: JsonObject;
}

/** Encapsulates a Google Cloud service visible to a billing account. */
export interface BillingAccountService {
  readonly name?: string;
  readonly serviceId?: string;
  readonly displayName?: string;
}

/** Encapsulates a SKU group visible to a billing account. */
export interface BillingAccountSkuGroup {
  readonly name?: string;
  readonly displayName?: string;
}

/** Encapsulates a SKU that is part of a publicly listed SKU group. */
export interface SkuGroupSku {
  readonly name?: string;
  readonly skuId?: string;
  readonly displayName?: string;
  readonly service?: string;
}

/** Response message for ListSkuGroups. */
export interface ListSkuGroupsResponse {
  readonly skuGroups?: readonly SkuGroup[];
  readonly nextPageToken?: string;
}

/** Response message for ListPrices. */
export interface ListPricesResponse {
  readonly prices?: readonly Price[];
  readonly nextPageToken?: string;
}

/** Response message for ListBillingAccountServices. */
export interface ListBillingAccountServicesResponse {
  readonly billingAccountServices?: readonly BillingAccountService[];
  readonly nextPageToken?: string;
}

/** Response message for ListBillingAccountSkuGroups. */
export interface ListBillingAccountSkuGroupsResponse {
  readonly billingAccountSkuGroups?: readonly BillingAccountSkuGroup[];
  readonly nextPageToken?: string;
}

/** Response message for ListSkuGroupSkus. */
export interface ListSkuGroupSkusResponse {
  readonly skuGroupSkus?: readonly SkuGroupSku[];
  readonly nextPageToken?: string;
}

/** Cost estimation result envelope shared by both estimate operations. */
export interface EstimateCostScenarioResponse {
  readonly costEstimationResult?: JsonObject;
}

/** Query parameters shared by every operation of the Cloud Billing API. */
export interface CommonQuery {
  /** V1 error format. */
  xgafv?: "1" | "2";
  /** OAuth access token. */
  accessToken?: string;
  /** Data format for response. */
  alt?: "json" | "media" | "proto";
  /** JSONP callback. */
  callback?: string;
  /** Selector specifying which fields to include in a partial response. */
  fields?: string;
  /** API key. */
  key?: string;
  /** OAuth 2.0 token for the current user. */
  oauthToken?: string;
  /** Returns response with indentations and line breaks. */
  prettyPrint?: boolean;
  /** Quota bucket for server-side applications. */
  quotaUser?: string;
  /** Upload protocol for media (for example "raw" or "multipart"). */
  uploadProtocol?: string;
  /** Legacy upload protocol for media (for example "media" or "multipart"). */
  uploadType?: string;
}

/** Pagination parameters used by the list operations. */
export interface Paging {
  pageSize?: number;
  pageToken?: string;
}

/** Constructor options for {@link CloudBillingClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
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

const DEFAULT_BASE_URL = "https://cloudbilling.googleapis.com/";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

const COMMON_QUERY_KEYS: readonly (readonly [string, string])[] = [
  ["xgafv", "$.xgafv"],
  ["accessToken", "access_token"],
  ["alt", "alt"],
  ["callback", "callback"],
  ["fields", "fields"],
  ["key", "key"],
  ["oauthToken", "oauth_token"],
  ["prettyPrint", "prettyPrint"],
  ["quotaUser", "quotaUser"],
  ["uploadProtocol", "upload_protocol"],
  ["uploadType", "uploadType"],
];

const EXTRA_QUERY_KEYS: readonly string[] = ["pageSize", "pageToken", "currencyCode"];

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(value: PathValue): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Empty path parameter");
  }
  if (raw.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return raw
    .split("/")
    .map((segment) => {
      if (segment.length === 0 || segment === "." || segment === ".." || /%2e|%2f|%5c/i.test(segment)) {
        throw new Error(`Unsafe path parameter: ${raw}`);
      }
      return encodeURIComponent(segment);
    })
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

/**
 * Typed client for the Google Cloud Billing API.
 *
 * @example
 * const client = new CloudBillingClient({ headers: { Authorization: `Bearer ${token}` } });
 * const groups = await client.listSkuGroups({ pageSize: 10 });
 */
export class CloudBillingClient {
  readonly baseUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(
    path: string,
    pathParams: Record<string, PathValue> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = path.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams[key];
      if (value === undefined) {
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

  /** `GET /v1beta/skuGroups` — lists all publicly listed SKU groups. */
  async listSkuGroups(
    params: Paging & CommonQuery = {},
    options: RequestOptions = {}
  ): Promise<ListSkuGroupsResponse> {
    return this.request<ListSkuGroupsResponse>(
      "GET",
      "/v1beta/skuGroups",
      {},
      queryOf(params),
      undefined,
      options
    );
  }

  /** `POST /v1beta/{billingAccount}:estimateCostScenario` — custom pricing estimate. */
  async estimateCostScenarioForBillingAccount(
    billingAccount: string,
    body: JsonObject,
    params: CommonQuery = {},
    options: RequestOptions = {}
  ): Promise<EstimateCostScenarioResponse> {
    return this.request<EstimateCostScenarioResponse>(
      "POST",
      "/v1beta/{billingAccount}:estimateCostScenario",
      { billingAccount },
      queryOf(params),
      body,
      options
    );
  }

  /** `GET /v1beta/{name}` — gets the latest price for the given SKU. */
  async getSkuPrice(
    name: string,
    params: { currencyCode?: string } & CommonQuery = {},
    options: RequestOptions = {}
  ): Promise<Price> {
    return this.request<Price>("GET", "/v1beta/{name}", { name }, queryOf(params), undefined, options);
  }

  /** `GET /v1beta/{parent}/prices` — lists the latest prices for all SKUs. */
  async listPrices(
    parent: string,
    params: { currencyCode?: string } & Paging & CommonQuery = {},
    options: RequestOptions = {}
  ): Promise<ListPricesResponse> {
    return this.request<ListPricesResponse>(
      "GET",
      "/v1beta/{parent}/prices",
      { parent },
      queryOf(params),
      undefined,
      options
    );
  }

  /** `GET /v1beta/{parent}/services` — lists services visible to a billing account. */
  async listBillingAccountServices(
    parent: string,
    params: Paging & CommonQuery = {},
    options: RequestOptions = {}
  ): Promise<ListBillingAccountServicesResponse> {
    return this.request<ListBillingAccountServicesResponse>(
      "GET",
      "/v1beta/{parent}/services",
      { parent },
      queryOf(params),
      undefined,
      options
    );
  }

  /** `GET /v1beta/{parent}/skuGroups` — lists SKU groups visible to a billing account. */
  async listBillingAccountSkuGroups(
    parent: string,
    params: Paging & CommonQuery = {},
    options: RequestOptions = {}
  ): Promise<ListBillingAccountSkuGroupsResponse> {
    return this.request<ListBillingAccountSkuGroupsResponse>(
      "GET",
      "/v1beta/{parent}/skuGroups",
      { parent },
      queryOf(params),
      undefined,
      options
    );
  }

  /** `GET /v1beta/{parent}/skus` — lists SKUs contained by a publicly listed SKU group. */
  async listSkuGroupSkus(
    parent: string,
    params: Paging & CommonQuery = {},
    options: RequestOptions = {}
  ): Promise<ListSkuGroupSkusResponse> {
    return this.request<ListSkuGroupSkusResponse>(
      "GET",
      "/v1beta/{parent}/skus",
      { parent },
      queryOf(params),
      undefined,
      options
    );
  }

  /** `POST /v1beta:estimateCostScenario` — estimate list prices without a billing account. */
  async estimateCostScenario(
    body: JsonObject,
    params: CommonQuery = {},
    options: RequestOptions = {}
  ): Promise<EstimateCostScenarioResponse> {
    return this.request<EstimateCostScenarioResponse>(
      "POST",
      "/v1beta:estimateCostScenario",
      {},
      queryOf(params),
      body,
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    pathParams: Record<string, PathValue>,
    query: Record<string, QueryValue>,
    body: JsonObject | undefined,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, pathParams, query);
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
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: body === undefined ? undefined : JSON.stringify(body),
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

function queryOf(params: object): Record<string, QueryValue> {
  const source = params as Record<string, unknown>;
  const query: Record<string, QueryValue> = {};
  for (const [key, wireName] of COMMON_QUERY_KEYS) {
    const value = source[key];
    if (value !== undefined) {
      query[wireName] = value as QueryValue;
    }
  }
  for (const key of EXTRA_QUERY_KEYS) {
    const value = source[key];
    if (value !== undefined) {
      query[key] = value as QueryValue;
    }
  }
  return query;
}

/** Convenience factory mirroring `new CloudBillingClient(options)`. */
export function createClient(options: ClientOptions = {}): CloudBillingClient {
  return new CloudBillingClient(options);
}
