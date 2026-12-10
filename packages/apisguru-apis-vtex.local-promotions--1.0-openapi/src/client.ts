/**
 * Zero-dependency TypeScript SDK for the VTEX Promotions & Taxes API
 * (`apisguru-apis-vtex.local-promotions--1.0-openapi`).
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
  { method: "POST", path: "/api/rnb/pub/notifications", operationId: "Usagenotification" },
  {
    method: "GET",
    path: "/api/rnb/pvt/archive/benefits/calculatorConfiguration",
    operationId: "GetArchivedPromotions",
  },
  {
    method: "POST",
    path: "/api/rnb/pvt/archive/calculatorConfiguration/{idCalculatorConfiguration}",
    operationId: "ArchivePromotion",
  },
  {
    method: "GET",
    path: "/api/rnb/pvt/archive/coupon/{couponCode}",
    operationId: "Getarchivedbycouponcode",
  },
  {
    method: "POST",
    path: "/api/rnb/pvt/archive/coupon/{couponCode}",
    operationId: "Archivebycouponcode",
  },
  {
    method: "GET",
    path: "/api/rnb/pvt/archive/taxes/calculatorConfiguration",
    operationId: "GetArchivedTaxes",
  },
  {
    method: "GET",
    path: "/api/rnb/pvt/benefits/calculatorconfiguration",
    operationId: "GetAllBenefits",
  },
  {
    method: "POST",
    path: "/api/rnb/pvt/calculatorconfiguration",
    operationId: "CreateOrUpdateCalculatorConfiguration",
  },
  {
    method: "GET",
    path: "/api/rnb/pvt/calculatorconfiguration/{idCalculatorConfiguration}",
    operationId: "GetCalculatorConfigurationById",
  },
  { method: "GET", path: "/api/rnb/pvt/campaignConfiguration", operationId: "Getcampaignaudiences" },
  { method: "POST", path: "/api/rnb/pvt/campaignConfiguration", operationId: "Setcampaignconfiguration" },
  {
    method: "GET",
    path: "/api/rnb/pvt/campaignConfiguration/{campaignId}",
    operationId: "Getcampaignconfiguration",
  },
  { method: "GET", path: "/api/rnb/pvt/coupon", operationId: "Getall" },
  { method: "POST", path: "/api/rnb/pvt/coupon", operationId: "Update" },
  { method: "POST", path: "/api/rnb/pvt/coupon/", operationId: "post_api-rnb-pvt-coupon" },
  { method: "GET", path: "/api/rnb/pvt/coupon/usage/{couponCode}", operationId: "Getusage" },
  { method: "GET", path: "/api/rnb/pvt/coupon/{couponCode}", operationId: "Getbycouponcode" },
  { method: "POST", path: "/api/rnb/pvt/coupons", operationId: "MassiveGeneration" },
  {
    method: "POST",
    path: "/api/rnb/pvt/import/calculatorConfiguration",
    operationId: "post_api-rnb-pvt-import-calculatorconfiguration",
  },
  {
    method: "PUT",
    path: "/api/rnb/pvt/import/calculatorConfiguration/{promotionId}",
    operationId: "put_api-rnb-pvt-import-calculatorconfiguration-promotionid",
  },
  { method: "POST", path: "/api/rnb/pvt/multiple-coupons", operationId: "post_api-rnb-pvt-multiple-coupons" },
  { method: "GET", path: "/api/rnb/pvt/taxes/calculatorconfiguration", operationId: "GetAllTaxes" },
  {
    method: "POST",
    path: "/api/rnb/pvt/unarchive/calculatorConfiguration/{idCalculatorConfiguration}",
    operationId: "UnarchivePromotion",
  },
  {
    method: "POST",
    path: "/api/rnb/pvt/unarchive/coupon/{couponCode}",
    operationId: "Unarchivebycouponcode",
  },
  { method: "POST", path: "/price-sheet", operationId: "Saveprice" },
  { method: "GET", path: "/price-sheet/all/{page}/{pageSize}", operationId: "Getallpaged" },
  { method: "POST", path: "/price-sheet/context", operationId: "Pricebycontext" },
  { method: "DELETE", path: "/price-sheet/{skuId}", operationId: "DeletebyskuId" },
  { method: "GET", path: "/price-sheet/{skuId}", operationId: "PricebyskuId" },
  { method: "GET", path: "/price-sheet/{skuId}/{tradePolicy}", operationId: "PricebyskuIdandtradePolicy" },
  { method: "POST", path: "/pub/bundles", operationId: "Calculatediscountsandtaxes(Bundles)" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** JSON body accepted by write operations. */
export type JsonBody = Record<string, unknown> | readonly unknown[];

/** Header values forwarded to the API (VTEX authentication and negotiation). */
export interface CallHeaders {
  /** `X-VTEX-API-AppKey` credential. */
  appKey?: string;
  /** `X-VTEX-API-AppToken` credential. */
  appToken?: string;
  /** `Accept` header, defaults to `application/json`. */
  accept?: string;
  /** `Content-Type` header, defaults to `application/json` when there is a body. */
  contentType?: string;
  /** Any additional header, forwarded verbatim. */
  [header: string]: string | undefined;
}

/** A single operation invocation. */
export interface CallOptions {
  pathParams?: Record<string, string | number>;
  query?: Record<string, QueryValue>;
  body?: JsonBody | string;
  headers?: CallHeaders;
  signal?: AbortSignal;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the VTEX Promotions & Taxes host. */
  baseUrl?: string;
  /** `X-VTEX-API-AppKey` sent with every request. */
  appKey?: string;
  /** `X-VTEX-API-AppToken` sent with every request. */
  appToken?: string;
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

const DEFAULT_BASE_URL = "https://vtex.local";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const BLOCKED_SEGMENTS = new Set(["..", ".", "%2e%2e", "%2E%2E"]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodePathValue(value: string | number): string {
  const raw = String(value);
  if (BLOCKED_SEGMENTS.has(raw)) {
    throw new Error("Path traversal segment rejected");
  }
  return encodeURIComponent(raw);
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
 * Typed client for the VTEX Promotions & Taxes API.
 *
 * @example
 * const client = new OrchidClient({ appKey, appToken });
 * const promotions = await client.getAllBenefits();
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly appKey: string | undefined;
  private readonly appToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.appKey = options.appKey;
    this.appToken = options.appToken;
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
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    const origin = new URL(base).origin;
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

  /** Substitute `{param}` placeholders and reject traversal segments. */
  resolvePath(template: string, pathParams: Record<string, string | number> = {}): string {
    return template.replace(/\{([^}]+)\}/g, (_match, name: string) => {
      const value = pathParams[name];
      if (value === undefined) {
        throw new Error(`Missing path parameter: ${name}`);
      }
      return encodePathValue(value);
    });
  }

  private buildHeaders(headersIn: CallHeaders, hasBody: boolean): Headers {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, sanitizeHeaderValue(value));
    }
    const { accept, contentType, appKey, appToken, ...extra } = headersIn;
    for (const [key, value] of Object.entries(extra)) {
      if (value !== undefined) {
        headers.set(key, sanitizeHeaderValue(value));
      }
    }
    const effectiveKey = appKey ?? this.appKey;
    const effectiveToken = appToken ?? this.appToken;
    if (effectiveKey !== undefined) {
      headers.set("X-VTEX-API-AppKey", sanitizeHeaderValue(effectiveKey));
    }
    if (effectiveToken !== undefined) {
      headers.set("X-VTEX-API-AppToken", sanitizeHeaderValue(effectiveToken));
    }
    headers.set("Accept", sanitizeHeaderValue(accept ?? headers.get("Accept") ?? "application/json"));
    if (hasBody || contentType !== undefined) {
      headers.set("Content-Type", sanitizeHeaderValue(contentType ?? "application/json"));
    }
    return headers;
  }

  /** Execute one OpenAPI operation by its template path. */
  async call<T = unknown>(method: string, pathTemplate: string, options: CallOptions = {}): Promise<T> {
    const path = this.resolvePath(pathTemplate, options.pathParams);
    const url = this.buildUrl(path, options.query);
    const hasBody = options.body !== undefined;
    const headers = this.buildHeaders(options.headers ?? {}, hasBody);
    let payload: string | undefined;
    if (options.body !== undefined) {
      payload = typeof options.body === "string" ? options.body : JSON.stringify(options.body);
    }
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          init.body = payload;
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

  /** `POST /api/rnb/pub/notifications` — usage notification. */
  async usageNotification(body: JsonBody, options: CallOptions = {}): Promise<unknown> {
    return this.call("POST", "/api/rnb/pub/notifications", { ...options, body });
  }

  /** `GET /api/rnb/pvt/archive/benefits/calculatorConfiguration` — list archived promotions. */
  async getArchivedPromotions(options: CallOptions = {}): Promise<unknown> {
    return this.call("GET", "/api/rnb/pvt/archive/benefits/calculatorConfiguration", options);
  }

  /** `POST /api/rnb/pvt/archive/calculatorConfiguration/{idCalculatorConfiguration}`. */
  async archivePromotion(idCalculatorConfiguration: string, options: CallOptions = {}): Promise<unknown> {
    return this.call("POST", "/api/rnb/pvt/archive/calculatorConfiguration/{idCalculatorConfiguration}", {
      ...options,
      pathParams: { ...options.pathParams, idCalculatorConfiguration },
    });
  }

  /** `GET /api/rnb/pvt/archive/coupon/{couponCode}`. */
  async getArchivedCouponByCode(couponCode: string, options: CallOptions = {}): Promise<unknown> {
    return this.call("GET", "/api/rnb/pvt/archive/coupon/{couponCode}", {
      ...options,
      pathParams: { ...options.pathParams, couponCode },
    });
  }

  /** `POST /api/rnb/pvt/archive/coupon/{couponCode}`. */
  async archiveCouponByCode(couponCode: string, options: CallOptions = {}): Promise<unknown> {
    return this.call("POST", "/api/rnb/pvt/archive/coupon/{couponCode}", {
      ...options,
      pathParams: { ...options.pathParams, couponCode },
    });
  }

  /** `GET /api/rnb/pvt/archive/taxes/calculatorConfiguration` — list archived taxes. */
  async getArchivedTaxes(options: CallOptions = {}): Promise<unknown> {
    return this.call("GET", "/api/rnb/pvt/archive/taxes/calculatorConfiguration", options);
  }

  /** `GET /api/rnb/pvt/benefits/calculatorconfiguration` — all promotions. */
  async getAllBenefits(options: CallOptions = {}): Promise<unknown> {
    return this.call("GET", "/api/rnb/pvt/benefits/calculatorconfiguration", options);
  }

  /** `POST /api/rnb/pvt/calculatorconfiguration` — create or update a promotion or tax. */
  async createOrUpdateCalculatorConfiguration(body: JsonBody, options: CallOptions = {}): Promise<unknown> {
    return this.call("POST", "/api/rnb/pvt/calculatorconfiguration", { ...options, body });
  }

  /** `GET /api/rnb/pvt/calculatorconfiguration/{idCalculatorConfiguration}`. */
  async getCalculatorConfigurationById(
    idCalculatorConfiguration: string,
    options: CallOptions = {}
  ): Promise<unknown> {
    return this.call("GET", "/api/rnb/pvt/calculatorconfiguration/{idCalculatorConfiguration}", {
      ...options,
      pathParams: { ...options.pathParams, idCalculatorConfiguration },
    });
  }

  /** `GET /api/rnb/pvt/campaignConfiguration` — all campaign audiences. */
  async getCampaignAudiences(options: CallOptions = {}): Promise<unknown> {
    return this.call("GET", "/api/rnb/pvt/campaignConfiguration", options);
  }

  /** `POST /api/rnb/pvt/campaignConfiguration` — create a campaign audience. */
  async setCampaignConfiguration(body: JsonBody, options: CallOptions = {}): Promise<unknown> {
    return this.call("POST", "/api/rnb/pvt/campaignConfiguration", { ...options, body });
  }

  /** `GET /api/rnb/pvt/campaignConfiguration/{campaignId}`. */
  async getCampaignConfiguration(campaignId: string, options: CallOptions = {}): Promise<unknown> {
    return this.call("GET", "/api/rnb/pvt/campaignConfiguration/{campaignId}", {
      ...options,
      pathParams: { ...options.pathParams, campaignId },
    });
  }

  /** `GET /api/rnb/pvt/coupon` — all coupons. */
  async getAllCoupons(options: CallOptions = {}): Promise<unknown> {
    return this.call("GET", "/api/rnb/pvt/coupon", options);
  }

  /** `POST /api/rnb/pvt/coupon` — update a coupon. */
  async updateCoupon(body: JsonBody, options: CallOptions = {}): Promise<unknown> {
    return this.call("POST", "/api/rnb/pvt/coupon", { ...options, body });
  }

  /** `POST /api/rnb/pvt/coupon/` — create a coupon. */
  async createCoupon(body: JsonBody, options: CallOptions = {}): Promise<unknown> {
    return this.call("POST", "/api/rnb/pvt/coupon/", { ...options, body });
  }

  /** `GET /api/rnb/pvt/coupon/usage/{couponCode}`. */
  async getCouponUsage(couponCode: string, options: CallOptions = {}): Promise<unknown> {
    return this.call("GET", "/api/rnb/pvt/coupon/usage/{couponCode}", {
      ...options,
      pathParams: { ...options.pathParams, couponCode },
    });
  }

  /** `GET /api/rnb/pvt/coupon/{couponCode}`. */
  async getCouponByCode(couponCode: string, options: CallOptions = {}): Promise<unknown> {
    return this.call("GET", "/api/rnb/pvt/coupon/{couponCode}", {
      ...options,
      pathParams: { ...options.pathParams, couponCode },
    });
  }

  /** `POST /api/rnb/pvt/coupons` — coupon massive generation. */
  async massiveGeneration(quantity: number, body: JsonBody, options: CallOptions = {}): Promise<unknown> {
    return this.call("POST", "/api/rnb/pvt/coupons", {
      ...options,
      query: { ...options.query, quantity },
      body,
    });
  }

  /** `POST /api/rnb/pvt/import/calculatorConfiguration` — create a multiple SKU promotion. */
  async createMultipleSkuPromotion(
    csv: string,
    headers: CallHeaders,
    options: CallOptions = {}
  ): Promise<unknown> {
    return this.call("POST", "/api/rnb/pvt/import/calculatorConfiguration", {
      ...options,
      body: csv,
      headers: { contentType: "text/csv", ...headers },
    });
  }

  /** `PUT /api/rnb/pvt/import/calculatorConfiguration/{promotionId}`. */
  async updateMultipleSkuPromotion(
    promotionId: string,
    csv: string,
    headers: CallHeaders,
    options: CallOptions = {}
  ): Promise<unknown> {
    return this.call("PUT", "/api/rnb/pvt/import/calculatorConfiguration/{promotionId}", {
      ...options,
      pathParams: { ...options.pathParams, promotionId },
      body: csv,
      headers: { contentType: "text/csv", ...headers },
    });
  }

  /** `POST /api/rnb/pvt/multiple-coupons` — create multiple coupons. */
  async createMultipleCoupons(body: readonly unknown[], options: CallOptions = {}): Promise<unknown> {
    return this.call("POST", "/api/rnb/pvt/multiple-coupons", { ...options, body });
  }

  /** `GET /api/rnb/pvt/taxes/calculatorconfiguration` — all taxes. */
  async getAllTaxes(options: CallOptions = {}): Promise<unknown> {
    return this.call("GET", "/api/rnb/pvt/taxes/calculatorconfiguration", options);
  }

  /** `POST /api/rnb/pvt/unarchive/calculatorConfiguration/{idCalculatorConfiguration}`. */
  async unarchivePromotion(
    idCalculatorConfiguration: string,
    options: CallOptions = {}
  ): Promise<unknown> {
    return this.call("POST", "/api/rnb/pvt/unarchive/calculatorConfiguration/{idCalculatorConfiguration}", {
      ...options,
      pathParams: { ...options.pathParams, idCalculatorConfiguration },
    });
  }

  /** `POST /api/rnb/pvt/unarchive/coupon/{couponCode}`. */
  async unarchiveCouponByCode(couponCode: string, options: CallOptions = {}): Promise<unknown> {
    return this.call("POST", "/api/rnb/pvt/unarchive/coupon/{couponCode}", {
      ...options,
      pathParams: { ...options.pathParams, couponCode },
    });
  }

  /** `POST /price-sheet` — save prices (Pricing v1). */
  async savePrice(prices: readonly unknown[], an: string, options: CallOptions = {}): Promise<unknown> {
    return this.call("POST", "/price-sheet", {
      ...options,
      query: { ...options.query, an },
      body: prices,
    });
  }

  /** `GET /price-sheet/all/{page}/{pageSize}` — paged prices (Pricing v1). */
  async getAllPaged(page: string, pageSize: string, an: string, options: CallOptions = {}): Promise<unknown> {
    return this.call("GET", "/price-sheet/all/{page}/{pageSize}", {
      ...options,
      pathParams: { ...options.pathParams, page, pageSize },
      query: { ...options.query, an },
    });
  }

  /** `POST /price-sheet/context` — price by context (Pricing v1). */
  async priceByContext(body: JsonBody, an: string, options: CallOptions = {}): Promise<unknown> {
    return this.call("POST", "/price-sheet/context", {
      ...options,
      query: { ...options.query, an },
      body,
    });
  }

  /** `DELETE /price-sheet/{skuId}`. */
  async deleteBySkuId(skuId: string, an: string, options: CallOptions = {}): Promise<unknown> {
    return this.call("DELETE", "/price-sheet/{skuId}", {
      ...options,
      pathParams: { ...options.pathParams, skuId },
      query: { ...options.query, an },
    });
  }

  /** `GET /price-sheet/{skuId}`. */
  async priceBySkuId(skuId: string, an: string, options: CallOptions = {}): Promise<unknown> {
    return this.call("GET", "/price-sheet/{skuId}", {
      ...options,
      pathParams: { ...options.pathParams, skuId },
      query: { ...options.query, an },
    });
  }

  /** `GET /price-sheet/{skuId}/{tradePolicy}`. */
  async priceBySkuIdAndTradePolicy(
    skuId: string,
    tradePolicy: string,
    an: string,
    options: CallOptions = {}
  ): Promise<unknown> {
    return this.call("GET", "/price-sheet/{skuId}/{tradePolicy}", {
      ...options,
      pathParams: { ...options.pathParams, skuId, tradePolicy },
      query: { ...options.query, an },
    });
  }

  /** `POST /pub/bundles` — calculate discounts and taxes. */
  async calculateDiscountsAndTaxes(body: JsonBody, options: CallOptions = {}): Promise<unknown> {
    return this.call("POST", "/pub/bundles", { ...options, body });
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
