/**
 * Zero-dependency TypeScript SDK for the VTEX Catalog API - Seller Portal
 * (`apisguru-apis-vtex.local-catalog-api-seller-portal-1.0.0-openapi`).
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
  { method: "GET", path: "/api/catalog-seller-portal/brands", operationId: "ListBrand" },
  { method: "POST", path: "/api/catalog-seller-portal/brands", operationId: "PostBrand" },
  { method: "GET", path: "/api/catalog-seller-portal/brands/{brandId}", operationId: "GetBrand" },
  { method: "PUT", path: "/api/catalog-seller-portal/brands/{brandId}", operationId: "PutBrand" },
  { method: "GET", path: "/api/catalog-seller-portal/category-tree", operationId: "GetCategoryTree" },
  { method: "PUT", path: "/api/catalog-seller-portal/category-tree", operationId: "UpdateCategoryTree" },
  {
    method: "POST",
    path: "/api/catalog-seller-portal/category-tree/categories",
    operationId: "CreateCategory",
  },
  {
    method: "GET",
    path: "/api/catalog-seller-portal/category-tree/categories/{categoryId}",
    operationId: "Getbyid",
  },
  { method: "POST", path: "/api/catalog-seller-portal/products", operationId: "PostProduct" },
  { method: "GET", path: "/api/catalog-seller-portal/products/{param}", operationId: "GetProductQuery" },
  { method: "GET", path: "/api/catalog-seller-portal/products/{productId}", operationId: "GetProduct" },
  { method: "PUT", path: "/api/catalog-seller-portal/products/{productId}", operationId: "PutProduct" },
  {
    method: "GET",
    path: "/api/catalog-seller-portal/products/{productId}/description",
    operationId: "GetProductDescription",
  },
  {
    method: "PUT",
    path: "/api/catalog-seller-portal/products/{productId}/description",
    operationId: "PutProductDescription",
  },
  { method: "GET", path: "/api/catalog-seller-portal/skus/_search", operationId: "SearchSKU" },
  { method: "GET", path: "/api/catalog-seller-portal/skus/ids", operationId: "ListSKU" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Pagination envelope shared by list responses. */
export interface Metadata {
  readonly total?: number;
  readonly from?: number;
  readonly to?: number;
  readonly orderBy?: string;
}

/** A brand of the store. */
export interface Brand {
  readonly id?: string;
  readonly name?: string;
  readonly isActive?: boolean;
  readonly createdAt?: string;
  readonly updatedAt?: string;
}

/** Paginated brand list. */
export interface BrandList {
  readonly data?: readonly Brand[];
  readonly _metadata?: Metadata;
}

/** Payload accepted when creating or updating a brand. */
export interface BrandInput {
  readonly id?: string;
  readonly name: string;
  readonly isActive: boolean;
}

/** Value of a category tree node. */
export interface CategoryValue {
  readonly id?: string;
  readonly name?: string;
  readonly isActive?: boolean;
}

/** One node of the category tree. */
export interface CategoryNode {
  readonly value?: CategoryValue;
  readonly children?: readonly CategoryNode[];
}

/** The category tree of the store. */
export interface CategoryTree {
  readonly roots?: readonly CategoryNode[];
  readonly createdAt?: string;
  readonly updatedAt?: string;
}

/** Payload accepted when creating a category. */
export interface CategoryInput {
  readonly parentId: string;
  readonly Name: string;
}

/** Image of a product. */
export interface ProductImage {
  readonly id?: string;
  readonly url?: string;
  readonly alt?: string;
}

/** Dimensions of an SKU. */
export interface SkuDimensions {
  readonly width?: number;
  readonly height?: number;
  readonly length?: number;
}

/** Specification of an SKU. */
export interface SkuSpec {
  readonly name?: string;
  readonly value?: string;
}

/** A stock keeping unit. */
export interface Sku {
  readonly id?: string;
  readonly name?: string;
  readonly externalId?: string;
  readonly manufacturerCode?: string;
  readonly isActive?: boolean;
  readonly weight?: number;
  readonly dimensions?: SkuDimensions;
  readonly specs?: readonly SkuSpec[] | null;
  readonly images?: readonly string[];
}

/** Specification that differentiates the SKUs of a product. */
export interface ProductSpec {
  readonly name?: string;
  readonly values?: readonly string[];
}

/** Additional product attribute. */
export interface ProductAttribute {
  readonly name?: string;
  readonly value?: string;
}

/** A product and its SKUs. */
export interface Product {
  readonly id?: string;
  readonly status?: string;
  readonly name?: string;
  readonly description?: string;
  readonly brandId?: string;
  readonly brandName?: string;
  readonly categoryIds?: readonly string[];
  readonly categoryNames?: readonly string[];
  readonly specs?: readonly ProductSpec[];
  readonly attributes?: readonly ProductAttribute[];
  readonly slug?: string;
  readonly images?: readonly ProductImage[];
  readonly skus?: readonly Sku[];
  readonly origin?: string;
  readonly transportModal?: string | null;
  readonly taxCode?: string | null;
  readonly createdAt?: string;
  readonly updatedAt?: string;
}

/** Payload accepted when creating or updating a product. */
export interface ProductInput {
  readonly id?: string;
  readonly status: string;
  readonly name: string;
  readonly description?: string;
  readonly brandId: string;
  readonly categoryIds: readonly string[];
  readonly specs: readonly ProductSpec[];
  readonly attributes: readonly ProductAttribute[];
  readonly slug: string;
  readonly images: readonly ProductImage[];
  readonly skus: readonly Sku[];
  readonly origin: string;
  readonly transportModal?: string | null;
  readonly taxCode?: string | null;
}

/** Description of a product. */
export interface ProductDescription {
  readonly productId?: string;
  readonly description?: string;
  readonly createdAt?: string;
  readonly updatedAt?: string;
}

/** Payload accepted when updating a product description. */
export interface ProductDescriptionInput {
  readonly productId: string;
  readonly description: string;
}

/** One SKU search hit. */
export interface SkuSearchItem {
  readonly id?: string;
  readonly productId?: string;
  readonly externalId?: string;
}

/** Result of an SKU search. */
export interface SkuSearch {
  readonly data?: readonly SkuSearchItem[];
  readonly _metadata?: Metadata;
}

/** List of SKU identifiers. */
export interface SkuIdList {
  readonly data?: readonly string[];
  readonly _metadata?: Metadata;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** VTEX application key, sent as `X-VTEX-API-AppKey`. */
  appKey?: string;
  /** VTEX application token, sent as `X-VTEX-API-AppToken`. */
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

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Parameters of {@link OrchidClient.listBrands}. */
export interface ListBrandParams {
  q?: string;
  from?: string;
  to?: string;
  orderBy?: string;
  name?: string;
}

/** Parameters of {@link OrchidClient.searchSkus}. */
export interface SearchSkuParams {
  from?: string;
  to?: string;
  id?: number;
  externalid?: number;
}

/** Parameters of {@link OrchidClient.listSkuIds}. */
export interface ListSkuIdsParams {
  from?: string;
  to?: string;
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

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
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

interface CallInit {
  readonly query?: Record<string, QueryValue>;
  readonly body?: unknown;
  readonly options?: RequestOptions;
}

/**
 * Typed client for the VTEX Catalog API - Seller Portal.
 *
 * @example
 * const client = new OrchidClient({ appKey, appToken });
 * const brands = await client.listBrands({ name: "Zwilling" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    const headers: Record<string, string> = { ...(options.headers ?? {}) };
    if (options.appKey !== undefined) {
      headers["X-VTEX-API-AppKey"] = options.appKey;
    }
    if (options.appToken !== undefined) {
      headers["X-VTEX-API-AppToken"] = options.appToken;
    }
    this.headers = headers;
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    if (relative.startsWith("//") || relative.includes("\\") || /(^|\/)\.\.?(\/|$)/.test(relative)) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /api/catalog-seller-portal/brands` - list the brands of the store. */
  listBrands(params: ListBrandParams = {}, options: RequestOptions = {}): Promise<BrandList> {
    return this.request<BrandList>("GET", "/api/catalog-seller-portal/brands", {
      query: {
        q: params.q,
        from: params.from,
        to: params.to,
        orderBy: params.orderBy,
        name: params.name,
      },
      options,
    });
  }

  /** `POST /api/catalog-seller-portal/brands` - create a brand. */
  createBrand(body: BrandInput, options: RequestOptions = {}): Promise<Brand> {
    return this.request<Brand>("POST", "/api/catalog-seller-portal/brands", { body, options });
  }

  /** `GET /api/catalog-seller-portal/brands/{brandId}` - get a brand by ID. */
  getBrand(brandId: string, options: RequestOptions = {}): Promise<Brand> {
    return this.request<Brand>("GET", this.fill("/api/catalog-seller-portal/brands/{brandId}", { brandId }), {
      options,
    });
  }

  /** `PUT /api/catalog-seller-portal/brands/{brandId}` - update a brand. */
  updateBrand(brandId: string, body: BrandInput, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("PUT", this.fill("/api/catalog-seller-portal/brands/{brandId}", { brandId }), {
      body,
      options,
    });
  }

  /** `GET /api/catalog-seller-portal/category-tree` - get the category tree. */
  getCategoryTree(depth?: number, options: RequestOptions = {}): Promise<CategoryTree> {
    return this.request<CategoryTree>("GET", "/api/catalog-seller-portal/category-tree", {
      query: { depth },
      options,
    });
  }

  /** `PUT /api/catalog-seller-portal/category-tree` - update the category tree. */
  updateCategoryTree(body: CategoryTree, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("PUT", "/api/catalog-seller-portal/category-tree", { body, options });
  }

  /** `POST /api/catalog-seller-portal/category-tree/categories` - create a category. */
  createCategory(body: CategoryInput, options: RequestOptions = {}): Promise<CategoryNode> {
    return this.request<CategoryNode>("POST", "/api/catalog-seller-portal/category-tree/categories", {
      body,
      options,
    });
  }

  /** `GET /api/catalog-seller-portal/category-tree/categories/{categoryId}` - get a category by ID. */
  getCategory(categoryId: string, options: RequestOptions = {}): Promise<CategoryNode> {
    const path = this.fill("/api/catalog-seller-portal/category-tree/categories/{categoryId}", { categoryId });
    return this.request<CategoryNode>("GET", path, { options });
  }

  /** `POST /api/catalog-seller-portal/products` - create a product and its SKUs. */
  createProduct(body: ProductInput, options: RequestOptions = {}): Promise<Product> {
    return this.request<Product>("POST", "/api/catalog-seller-portal/products", { body, options });
  }

  /**
   * `GET /api/catalog-seller-portal/products/{param}` - get a product by
   * `external-id`, `sku-id`, `sku-external-id` or `slug` (`param=value`).
   */
  getProductByQuery(param: string, options: RequestOptions = {}): Promise<Product> {
    return this.request<Product>("GET", this.fill("/api/catalog-seller-portal/products/{param}", { param }), {
      options,
    });
  }

  /** `GET /api/catalog-seller-portal/products/{productId}` - get a product by ID. */
  getProduct(productId: string, options: RequestOptions = {}): Promise<Product> {
    return this.request<Product>("GET", this.fill("/api/catalog-seller-portal/products/{productId}", { productId }), {
      options,
    });
  }

  /** `PUT /api/catalog-seller-portal/products/{productId}` - update a product. */
  updateProduct(productId: string, body: ProductInput, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("PUT", this.fill("/api/catalog-seller-portal/products/{productId}", { productId }), {
      body,
      options,
    });
  }

  /** `GET /api/catalog-seller-portal/products/{productId}/description` - get a product description. */
  getProductDescription(productId: string, options: RequestOptions = {}): Promise<ProductDescription> {
    const path = this.fill("/api/catalog-seller-portal/products/{productId}/description", { productId });
    return this.request<ProductDescription>("GET", path, { options });
  }

  /** `PUT /api/catalog-seller-portal/products/{productId}/description` - update a product description. */
  updateProductDescription(
    productId: string,
    body: ProductDescriptionInput,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = this.fill("/api/catalog-seller-portal/products/{productId}/description", { productId });
    return this.request<void>("PUT", path, { body, options });
  }

  /** `GET /api/catalog-seller-portal/skus/_search` - search for SKUs. */
  searchSkus(params: SearchSkuParams = {}, options: RequestOptions = {}): Promise<SkuSearch> {
    return this.request<SkuSearch>("GET", "/api/catalog-seller-portal/skus/_search", {
      query: { from: params.from, to: params.to, id: params.id, externalid: params.externalid },
      options,
    });
  }

  /** `GET /api/catalog-seller-portal/skus/ids` - list SKU identifiers. */
  listSkuIds(params: ListSkuIdsParams = {}, options: RequestOptions = {}): Promise<SkuIdList> {
    return this.request<SkuIdList>("GET", "/api/catalog-seller-portal/skus/ids", {
      query: { from: params.from, to: params.to },
      options,
    });
  }

  private fill(template: string, params: Record<string, string>): string {
    return template.replace(/\{([A-Za-z0-9_]+)\}/g, (_match, name: string) => {
      const value = params[name];
      if (value === undefined || value === "") {
        throw new Error(`Missing path parameter: ${name}`);
      }
      return encodeURIComponent(value);
    });
  }

  private async request<T>(method: string, path: string, init: CallInit = {}): Promise<T> {
    const url = this.buildUrl(path, init.query);
    const options = init.options ?? {};
    const hasBody = init.body !== undefined;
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
        if (hasBody) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: hasBody ? JSON.stringify(init.body) : undefined,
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

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
