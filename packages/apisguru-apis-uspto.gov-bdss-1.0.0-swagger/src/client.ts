/**
 * Zero-dependency TypeScript SDK for the USPTO Bulk Data Storage System (BDSS) API.
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export interface ProductFileModel {
  fileDownloadUrl?: string;
  fileFromTime?: string;
  fileIdentifier?: number;
  fileLinkPath?: string;
  fileName?: string;
  fileReleaseDate?: string;
  fileSize?: number;
  fileToTime?: string;
  fileType?: string;
}

export type ProductLevel = "available" | "pending" | "sold";

export interface ProductModel {
  numberOfFiles?: number;
  parentProduct?: ProductModel;
  productDesc?: string;
  productFiles?: ProductFileModel[];
  productFrequency?: string;
  productFromDate?: string;
  productIdentifier?: number;
  productLevel?: ProductLevel;
  productLinkPath?: string;
  productShortName?: string;
  productTitle?: string;
  productToDate?: string;
}

export interface ProductModelShort {
  productChildren?: ProductModelShort[];
  productLinkPath?: string;
  productShortName?: string;
  productTitle?: string;
}

/** Date-range and paging filters accepted by the product listing endpoints. */
export interface ProductQuery {
  fromYear?: number;
  toYear?: number;
  fromMonth?: number;
  toMonth?: number;
  fromDay?: number;
  toDay?: number;
}

export interface ProductsByNameParams extends ProductQuery {
  productName: string;
  hierarchy?: string;
  maxFiles?: number;
}

export interface ProductsByShortNameParams extends ProductQuery {
  shortName: string;
  fromDate?: string;
  toDate?: string;
  hierarchy?: string;
}

export interface LatestProductFilesParams {
  shortName: string;
  year?: number;
  hierarchy?: string;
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
}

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

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "GET", path: "/products/all/latest", operationId: "getProductsWithLatestProductFiles" },
  { method: "GET", path: "/products/byname/{productName}", operationId: "getProductsByName" },
  { method: "GET", path: "/products/popular", operationId: "getPopulartProducts" },
  { method: "GET", path: "/products/tree", operationId: "getProductsTree" },
  { method: "GET", path: "/products/tree/{shortName}", operationId: "getProductSubTree" },
  { method: "GET", path: "/products/{shortName}", operationId: "getProductsByShortName" },
  {
    method: "GET",
    path: "/products/{shortName}/latest",
    operationId: "getLatestProductFilesByProductIdAndTime",
  },
];

const DEFAULT_BASE_URL = "https://bulkdata.uspto.gov/BDSS-API";

function assertSafeBaseUrl(baseUrl: string): URL {
  const url = new URL(baseUrl);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  return url;
}

function encodeSegment(value: string): string {
  if (!value) {
    throw new Error("Path parameter must not be empty");
  }
  return encodeURIComponent(value);
}

function buildUrl(baseUrl: string, path: string, query: Record<string, string | undefined>): string {
  const base = assertSafeBaseUrl(baseUrl);
  const basePath = base.pathname.replace(/\/+$/, "");
  const rel = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${base.origin}${basePath}${rel}`);
  if (url.origin !== base.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null && value !== "") {
      url.searchParams.set(key, value);
    }
  }
  return url.toString();
}

function toQuery(source: Record<string, string | number | undefined>): Record<string, string | undefined> {
  const out: Record<string, string | undefined> = {};
  for (const [key, value] of Object.entries(source)) {
    out[key] = value === undefined || value === null ? undefined : String(value);
  }
  return out;
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class BdssClient {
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
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  private async request<T>(method: string, path: string, query: Record<string, string | undefined>): Promise<T> {
    const url = buildUrl(this.baseUrl, path, query);
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.headers)) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
        const text = await response.text();
        let parsed: unknown = undefined;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text);
          } catch {
            if (response.ok) {
              throw new ApiError(`Malformed JSON response (${response.status})`, response.status, text);
            }
            parsed = text;
          }
        }
        if (response.ok) {
          return parsed as T;
        }
        const retryable =
          response.status === 429 ||
          response.status === 502 ||
          response.status === 503 ||
          response.status === 504;
        if (retryable && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const wait = retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : this.baseDelayMs * (attempt + 1);
          await delay(wait);
          continue;
        }
        throw new ApiError(`HTTP ${response.status}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (error instanceof ApiError && error.status < 500 && error.status !== 429) {
          throw error;
        }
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

  /** Returns all products with latest files (GET /products/all/latest). */
  async getProductsWithLatestProductFiles(): Promise<ProductModel[]> {
    return this.request<ProductModel[]>("GET", "/products/all/latest", {});
  }

  /** Returns files for products matched by full or partial product name (GET /products/byname/{productName}). */
  async getProductsByName(params: ProductsByNameParams): Promise<ProductModel[]> {
    const { productName, ...rest } = params;
    return this.request<ProductModel[]>(
      "GET",
      `/products/byname/${encodeSegment(productName)}`,
      toQuery(rest)
    );
  }

  /** Returns popular products along with latest files (GET /products/popular). */
  async getPopulartProducts(): Promise<ProductModel[]> {
    return this.request<ProductModel[]>("GET", "/products/popular", {});
  }

  /** Returns the products hierarchical tree (GET /products/tree). */
  async getProductsTree(): Promise<ProductModelShort[]> {
    return this.request<ProductModelShort[]>("GET", "/products/tree", {});
  }

  /** Returns the hierarchical subtree rooted at a short name (GET /products/tree/{shortName}). */
  async getProductSubTree(shortName: string): Promise<ProductModelShort> {
    return this.request<ProductModelShort>("GET", `/products/tree/${encodeSegment(shortName)}`, {});
  }

  /** Returns products and their files by short name (GET /products/{shortName}). */
  async getProductsByShortName(params: ProductsByShortNameParams): Promise<ProductModel> {
    const { shortName, ...rest } = params;
    return this.request<ProductModel>("GET", `/products/${encodeSegment(shortName)}`, toQuery(rest));
  }

  /** Returns products with their latest files for a release year (GET /products/{shortName}/latest). */
  async getLatestProductFilesByProductIdAndTime(params: LatestProductFilesParams): Promise<ProductModel> {
    const { shortName, ...rest } = params;
    return this.request<ProductModel>(
      "GET",
      `/products/${encodeSegment(shortName)}/latest`,
      toQuery(rest)
    );
  }
}

export function createClient(options: ClientOptions = {}): BdssClient {
  return new BdssClient(options);
}
