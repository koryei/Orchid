/**
 * Zero-dependency TypeScript SDK for the Intel Product Catalogue Service.
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 *
 * The service is secured with either HTTP Basic credentials or a `client_id`
 * header. Both are optional here because callers may also inject their own
 * headers through `ClientOptions.headers`.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export interface ApiStatus {
  status?: string;
  total_count?: number;
}

export interface CodenameEntry {
  CodeNameId?: string;
  CodeNameText?: string;
  CodeNameType?: string;
  UrlText?: string;
}

export interface CodenameResponse extends ApiStatus {
  result?: CodenameEntry[];
}

export interface OrderingInfoAttribute {
  highlight_key?: string;
  label?: string;
  raw_value?: string;
  tool_tip?: string;
  value?: string;
}

export interface OrderingInfoEntry {
  product_id?: string;
  attributes?: OrderingInfoAttribute[];
}

export interface OrderingInfoResponse extends ApiStatus {
  result?: OrderingInfoEntry[];
}

export interface Highlight {
  highlight_key?: string;
  label?: string;
  raw_value?: string;
  value?: string;
  tool_tip?: string;
  disclaimer?: string;
}

export interface ProductSummary {
  created_date?: string;
  highlights_info?: Highlight[];
  mktg_prd_type?: string;
  product_category?: string[];
  product_description?: string;
  product_id?: string;
  product_manufacturer?: string;
  product_name?: string;
  product_name_raw?: string;
  product_on_market_date?: string;
  updated_date?: string;
}

export interface ProductListResponse {
  status?: string;
  total_count?: number;
  page_no?: string;
  per_page?: number;
  result?: ProductSummary[];
}

export interface MediaAsset {
  picture_1?: string;
  picture_2?: string;
  picture_3?: string;
  picture_4?: string;
  picture_5?: string;
}

export interface ProductReference {
  category_id?: string[];
  reference_id?: string;
  reference_type?: string;
}

export interface ProductInfo {
  created_date?: string;
  media_asset?: MediaAsset;
  mktg_prd_type?: string;
  product_category?: string[];
  product_description?: string;
  product_id?: string;
  product_manufacturer?: string;
  product_name?: string;
  product_name_raw?: string;
  product_on_market_date?: string;
  product_picture?: string;
  reference?: ProductReference[];
  tech_spec?: Highlight[];
  updated_date?: string;
}

export interface ProductInfoResponse extends ApiStatus {
  result?: ProductInfo[];
}

export interface ApiErrorPayload {
  error_code?: string;
  message?: string;
}

export interface BasicAuthCredentials {
  username: string;
  password: string;
}

export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

export interface ClientOptions extends RetryOptions {
  baseUrl?: string;
  fetch?: typeof globalThis.fetch;
  headers?: Record<string, string>;
  clientId?: string;
  basicAuth?: BasicAuthCredentials;
}

export interface GetProductListParams {
  localeGeoId: string;
  categoryId?: string;
  productId?: string;
  highlights?: string;
  sort?: string;
  filters?: string;
  perPage?: number;
  pageNo?: number;
}

export interface GetProductInfoParams {
  localeGeoId: string;
  productId: string;
  includeReference?: string;
}

export interface GetOrderingInfoParams {
  localeGeoId: string;
  productId: string;
}

export interface GetCodenameParams {
  localeGeoId: string;
}

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "GET", path: "/api/products/get-products", operationId: "getProductList" },
  { method: "GET", path: "/api/products/get-products-info", operationId: "getProductInfo" },
  { method: "GET", path: "/api/products/get-ordering-info", operationId: "getorderinginfo" },
  { method: "GET", path: "/api/products/get-codename", operationId: "getCodeName" },
];

export const DEFAULT_BASE_URL = "https://productapi.intel.com";

const RETRYABLE_STATUSES: readonly number[] = [429, 502, 503, 504];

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

function assertBaseUrl(baseUrl: string): URL {
  const url = new URL(baseUrl);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  return url;
}

function buildUrl(baseUrl: string, path: string, query: Record<string, string | number | undefined>): string {
  const base = assertBaseUrl(baseUrl);
  const basePath = base.pathname.replace(/\/+$/, "");
  const rel = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${base.origin}${basePath}${rel}`);
  if (url.origin !== base.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null && value !== "") {
      url.searchParams.set(key, String(value));
    }
  }
  return url.toString();
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeBasicAuth(credentials: BasicAuthCredentials): string {
  return `Basic ${btoa(`${credentials.username}:${credentials.password}`)}`;
}

function requireParam(name: string, value: string | undefined): string {
  if (value === undefined || value === "") {
    throw new Error(`${name} is required`);
  }
  return value;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isRetryable(status: number): boolean {
  return RETRYABLE_STATUSES.includes(status);
}

function parseBody(text: string, status: number): unknown {
  if (text.length === 0) return undefined;
  try {
    return JSON.parse(text);
  } catch {
    if (status >= 200 && status < 300) {
      throw new ApiError(`Malformed JSON response (${status})`, status, text);
    }
    return text;
  }
}

export class ProductCatalogueClient {
  private readonly baseUrl: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 30_000;
    if (options.clientId) {
      this.headers = { ...this.headers, client_id: options.clientId };
    }
    if (options.basicAuth) {
      this.headers = { ...this.headers, Authorization: encodeBasicAuth(options.basicAuth) };
    }
  }

  private buildHeaders(): Headers {
    const headers = new Headers();
    headers.set("Accept", "application/json");
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, sanitizeHeaderValue(value));
    }
    return headers;
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (retryAfter > 0) return Math.min(retryAfter * 1000, 2000);
    return this.baseDelayMs * (attempt + 1);
  }

  private async request<T>(path: string, query: Record<string, string | number | undefined>): Promise<T> {
    const url = buildUrl(this.baseUrl, path, query);
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const response = await this.fetchFn(url, {
          method: "GET",
          headers: this.buildHeaders(),
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.status);
        if (response.ok) return parsed as T;
        if (isRetryable(response.status) && attempt < this.maxRetries) {
          await delay(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) throw error;
        lastError = error;
        if (attempt < this.maxRetries) {
          await delay(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
      }
    }
    throw lastError;
  }

  /** 1. Find products by product id or category id (GET /api/products/get-products). */
  async getProductList(params: GetProductListParams): Promise<ProductListResponse> {
    return this.request<ProductListResponse>("/api/products/get-products", {
      locale_geo_id: requireParam("localeGeoId", params.localeGeoId),
      category_id: params.categoryId,
      product_id: params.productId,
      highlights: params.highlights,
      sort: params.sort,
      filters: params.filters,
      per_page: params.perPage,
      page_no: params.pageNo,
    });
  }

  /** 2. Get complete product info with product id (GET /api/products/get-products-info). */
  async getProductInfo(params: GetProductInfoParams): Promise<ProductInfoResponse> {
    return this.request<ProductInfoResponse>("/api/products/get-products-info", {
      locale_geo_id: requireParam("localeGeoId", params.localeGeoId),
      product_id: requireParam("productId", params.productId),
      include_reference: params.includeReference,
    });
  }

  /** 3. Get ordering info for product ids (GET /api/products/get-ordering-info). */
  async getOrderingInfo(params: GetOrderingInfoParams): Promise<OrderingInfoResponse> {
    return this.request<OrderingInfoResponse>("/api/products/get-ordering-info", {
      product_id: requireParam("productId", params.productId),
      locale_geo_id: requireParam("localeGeoId", params.localeGeoId),
    });
  }

  /** 5. Get the list of codename details (GET /api/products/get-codename). */
  async getCodeName(params: GetCodenameParams): Promise<CodenameResponse> {
    return this.request<CodenameResponse>("/api/products/get-codename", {
      locale_geo_id: requireParam("localeGeoId", params.localeGeoId),
    });
  }
}

export function createClient(options: ClientOptions = {}): ProductCatalogueClient {
  return new ProductCatalogueClient(options);
}
