/**
 * Zero-dependency TypeScript SDK for the Zettle Product Library API
 * (`apisguru-apis-izettle.com-products-1.0.0-openapi`).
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
  { method: "GET", path: "/organizations/{organizationUuid}/categories/v2", operationId: "getProductTypes" },
  { method: "POST", path: "/organizations/{organizationUuid}/categories/v2", operationId: "createCategories" },
  {
    method: "DELETE",
    path: "/organizations/{organizationUuid}/categories/v2/{categoryUuid}",
    operationId: "deleteCategory",
  },
  {
    method: "PATCH",
    path: "/organizations/{organizationUuid}/categories/v2/{categoryUuid}",
    operationId: "renameCategory",
  },
  { method: "GET", path: "/organizations/{organizationUuid}/discounts", operationId: "getAllDiscounts" },
  { method: "POST", path: "/organizations/{organizationUuid}/discounts", operationId: "createDiscount" },
  {
    method: "DELETE",
    path: "/organizations/{organizationUuid}/discounts/{discountUuid}",
    operationId: "deleteDiscount",
  },
  { method: "GET", path: "/organizations/{organizationUuid}/discounts/{discountUuid}", operationId: "getDiscount" },
  { method: "PUT", path: "/organizations/{organizationUuid}/discounts/{discountUuid}", operationId: "updateDiscount" },
  { method: "GET", path: "/organizations/{organizationUuid}/images", operationId: "getAllImageUrls" },
  { method: "GET", path: "/organizations/{organizationUuid}/import/status", operationId: "getLatestImportStatus" },
  {
    method: "GET",
    path: "/organizations/{organizationUuid}/import/status/{importUuid}",
    operationId: "getStatusByUuid",
  },
  { method: "POST", path: "/organizations/{organizationUuid}/import/v2", operationId: "importLibraryV2" },
  { method: "GET", path: "/organizations/{organizationUuid}/library", operationId: "getLibrary" },
  { method: "DELETE", path: "/organizations/{organizationUuid}/products", operationId: "deleteProducts" },
  { method: "GET", path: "/organizations/{organizationUuid}/products", operationId: "getAllProductsInPos" },
  { method: "POST", path: "/organizations/{organizationUuid}/products", operationId: "createProduct" },
  {
    method: "POST",
    path: "/organizations/{organizationUuid}/products/online/slug",
    operationId: "createProductSlug",
  },
  { method: "GET", path: "/organizations/{organizationUuid}/products/options", operationId: "getAllOptions" },
  { method: "GET", path: "/organizations/{organizationUuid}/products/v2", operationId: "getAllProductsV2" },
  { method: "GET", path: "/organizations/{organizationUuid}/products/v2/count", operationId: "countAllProducts" },
  {
    method: "PUT",
    path: "/organizations/{organizationUuid}/products/v2/{productUuid}",
    operationId: "updateProduct",
  },
  { method: "DELETE", path: "/organizations/{organizationUuid}/products/{productUuid}", operationId: "deleteProduct" },
  { method: "GET", path: "/organizations/{organizationUuid}/products/{productUuid}", operationId: "getProduct" },
  { method: "GET", path: "/v1/taxes", operationId: "getTaxRates" },
  { method: "POST", path: "/v1/taxes", operationId: "createTaxRates" },
  { method: "GET", path: "/v1/taxes/count", operationId: "getProductCountForAllTaxes" },
  { method: "GET", path: "/v1/taxes/settings", operationId: "getTaxSettings" },
  { method: "PUT", path: "/v1/taxes/settings", operationId: "setTaxationMode" },
  { method: "DELETE", path: "/v1/taxes/{taxRateUuid}", operationId: "deleteTaxRate" },
  { method: "GET", path: "/v1/taxes/{taxRateUuid}", operationId: "getTaxRate" },
  { method: "PUT", path: "/v1/taxes/{taxRateUuid}", operationId: "updateTaxRate" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter; arrays are repeated keys. */
export type QueryValue = string | number | boolean | null | undefined | readonly (string | number)[];

/** Query-string parameters of a request. */
export type QueryParams = Record<string, QueryValue>;

/** Value accepted as a path parameter. */
export type PathValue = string | number;

/** Monetary amount in the smallest currency unit. */
export interface Price {
  amount: number;
  currencyId: string;
}

/** A product category. */
export interface CategoryDTO {
  name: string;
  uuid: string;
}

/** Response of `GET /organizations/{organizationUuid}/categories/v2`. */
export interface CategoryResponse {
  categories: CategoryDTO[];
}

/** Body of `POST /organizations/{organizationUuid}/categories/v2`. */
export interface CreateCategoriesRequest {
  categories: CategoryDTO[];
}

/** Body of `PATCH /organizations/{organizationUuid}/categories/v2/{categoryUuid}`. */
export interface RenameCategoryRequest {
  name: string;
}

/** A single constraint violation reported by the API. */
export interface ConstraintViolation {
  constraintType?: string;
  developerMessage?: string;
  expected?: string;
  propertyName?: string;
  value?: string;
}

/** Error payload returned by the API. */
export interface ErrorResponse {
  developerMessage?: string;
  errorType?: string;
  violations?: ConstraintViolation[];
}

/** Body of discount create/update operations. */
export interface DiscountRequest {
  uuid: string;
  amount?: Price;
  description?: string;
  externalReference?: string;
  imageLookupKeys?: string[];
  name?: string;
  percentage?: number;
}

/** A discount as stored by the API. */
export interface DiscountResponse {
  uuid: string;
  created: string;
  etag: string;
  name: string;
  updated: string;
  amount?: Price;
  description?: string;
  externalReference?: string;
  imageLookupKeys?: string[];
  percentage?: number;
  updatedBy?: string;
}

/** Product metadata. */
export interface MetadataDTO {
  inPos: boolean;
  source?: SourceDTO;
}

/** Origin of a product. */
export interface SourceDTO {
  external?: boolean;
  name?: string;
}

/** Presentation properties stored with a product. */
export interface PresentationDTO {
  backgroundColor?: string;
  imageUrl?: string;
  textColor?: string;
}

/** Online presentation of a product. */
export interface OnlinePresentation {
  additionalImageUrls?: string[];
  displayImageUrl?: string;
  mediaUrls?: string[];
}

/** Search engine optimization of a product. */
export interface SearchEngineOptimization {
  metaDescription?: string;
  slug?: string;
  title?: string;
}

/** Shipping weight. */
export interface Weight {
  unit: "kg" | "g" | "oz" | "lb";
  weight: number;
}

/** Shipping properties of an online product. */
export interface Shipping {
  shippingPricingModel?: "FREE" | "STANDARD";
  weight?: Weight;
  weightInGrams?: number;
}

/** Online channel properties of a product. */
export interface OnlineProperties {
  status: "ACTIVE" | "HIDDEN";
  description?: string;
  presentation?: OnlinePresentation;
  seo?: SearchEngineOptimization;
  shipping?: Shipping;
  title?: string;
}

/** A variant option applied to a variant. */
export interface VariantOption {
  name: string;
  value: string;
}

/** A property of a variant option definition. */
export interface VariantOptionProperties {
  value: string;
  imageUrl?: string;
}

/** One option definition of a product. */
export interface VariantOptionDefinition {
  name: string;
  properties: VariantOptionProperties[];
}

/** All option definitions of a product. */
export interface VariantOptionDefinitions {
  definitions: VariantOptionDefinition[];
}

/** A product variant. */
export interface VariantDTO {
  uuid: string;
  barcode?: string;
  costPrice?: Price;
  description?: string;
  name?: string;
  options?: VariantOption[];
  presentation?: PresentationDTO;
  price?: Price;
  sku?: string;
  vatPercentage?: number;
}

/** An aggregate option value of the library. */
export interface Option {
  name?: string;
  values?: string[];
}

/** Response item of `GET /organizations/{organizationUuid}/products/options`. */
export interface VariantOptionsResponse {
  options?: Option[];
}

/** Fields shared by product create and update bodies. */
export interface ProductBase {
  name: string;
  category?: CategoryDTO;
  categories?: string[];
  description?: string;
  externalReference?: string;
  imageLookupKeys?: string[];
  metadata?: MetadataDTO;
  online?: OnlineProperties;
  presentation?: PresentationDTO;
  taxCode?: string;
  taxExempt?: boolean;
  taxRates?: string[];
  unitName?: string;
  variantOptionDefinitions?: VariantOptionDefinitions;
  variants?: VariantDTO[];
  vatPercentage?: number;
}

/** Body of `POST /organizations/{organizationUuid}/products`. */
export interface ProductCreateRequest extends ProductBase {
  uuid: string;
  createWithDefaultTax?: boolean;
}

/** Body of `PUT /organizations/{organizationUuid}/products/v2/{productUuid}`. */
export interface FullProductUpdateRequest extends ProductBase {
  uuid: string;
}

/** A product as stored by the API. */
export interface ProductResponse extends ProductBase {
  uuid: string;
  created: string;
  etag: string;
  updated: string;
  variants: VariantDTO[];
  updatedBy?: string;
}

/** Product count per tax rate.
 */
export interface ProductCountResponse {
  productCount?: number;
}

/** Body of `POST /organizations/{organizationUuid}/products/online/slug`. */
export interface CreateSlugRequest {
  productName: string;
}

/** Response of `POST /organizations/{organizationUuid}/products/online/slug`. */
export interface SlugResponse {
  productName?: string;
  slug?: string;
}

/** Body of `POST /organizations/{organizationUuid}/import/v2`. */
export interface BulkImportRequest {
  products: FullProductUpdateRequest[];
}

/** State of a library import. */
export interface ImportResponse {
  created?: string;
  errorMessage?: string;
  finished?: string;
  items?: number;
  state?: "IMPORTING" | "FINISHED_SUCCESS" | "FINISHED_FAILED";
  uuid?: string;
}

/** Image URLs of the library. */
export interface LibraryImagesResponse {
  imageUrls?: string[];
}

/** Incremental library payload. */
export interface LibraryResponse {
  deletedDiscounts?: string[];
  deletedProducts?: string[];
  discounts?: DiscountResponse[];
  fromEventLogUuid?: string;
  products?: ProductResponse[];
  untilEventLogUuid?: string;
}

/** Query parameters of `GET /organizations/{organizationUuid}/library`. */
export interface LibraryQuery {
  eventLogUuid?: string;
  limit?: number;
  offset?: string;
  all?: boolean;
}

/** A tax rate. */
export interface TaxRate {
  uuid: string;
  label: string;
  default?: boolean;
  percentage?: number;
}

/** Response of `GET /v1/taxes` and `POST /v1/taxes`. */
export interface TaxRatesResponse {
  taxRates?: TaxRate[];
}

/** Body of `POST /v1/taxes`. */
export interface TaxRatesCreateRequest {
  taxRates: TaxRate[];
}

/** Body of `PUT /v1/taxes/{taxRateUuid}`. */
export interface TaxRateUpdateRequest {
  default?: boolean;
  label?: string;
  percentage?: number;
}

/** Tax settings of an organization. */
export interface TaxSettingsResponse {
  organizationUuid?: string;
  taxationMode?: "EXCLUSIVE" | "INCLUSIVE";
  taxationType?: "NONE" | "SALES_TAX" | "VAT";
}

/** Body of `PUT /v1/taxes/settings`. */
export interface TaxSettingsUpdateRequest {
  taxationMode: "EXCLUSIVE" | "INCLUSIVE";
}

/** Product count associated with one tax rate. */
export interface TaxRateProductCount {
  count?: number;
  taxRateUuid?: string;
}

/** Response of `GET /v1/taxes/count`. */
export interface TaxRateProductCountResponse {
  counts?: TaxRateProductCount[];
}

/** Constructor options for {@link ProductLibraryClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** OAuth access token sent as `Authorization: Bearer <token>`. */
  accessToken?: string;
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

const DEFAULT_BASE_URL = "https://products.izettle.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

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
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\") || /%2e|%2f/i.test(raw)) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/** Internal request description shared by every SDK method. */
interface RequestInit_ {
  query?: QueryParams;
  body?: unknown;
  headers?: Record<string, string | undefined>;
  signal?: AbortSignal;
  allowText?: boolean;
}

/**
 * Typed client for the Zettle Product Library API.
 *
 * @example
 * const client = new ProductLibraryClient({ accessToken: "..." });
 * const products = await client.getAllProductsInPos("00000000-0000-0000-0000-000000000000");
 */
export class ProductLibraryClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, pathParams: Record<string, PathValue> = {}, query?: QueryParams): URL {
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
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value === undefined || value === null || value === "") {
        continue;
      }
      if (Array.isArray(value)) {
        for (const item of value) {
          url.searchParams.append(key, String(item));
        }
      } else {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /organizations/{organizationUuid}/categories/v2` */
  async getProductTypes(organizationUuid: string, options: RequestOptions = {}): Promise<CategoryResponse> {
    return this.request<CategoryResponse>("GET", "/organizations/{organizationUuid}/categories/v2", {
      pathParams: { organizationUuid },
      signal: options.signal,
    });
  }

  /** `POST /organizations/{organizationUuid}/categories/v2` */
  async createCategories(
    organizationUuid: string,
    body: CreateCategoriesRequest,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>("POST", "/organizations/{organizationUuid}/categories/v2", {
      pathParams: { organizationUuid },
      body,
      signal: options.signal,
    });
  }

  /** `DELETE /organizations/{organizationUuid}/categories/v2/{categoryUuid}` */
  async deleteCategory(
    organizationUuid: string,
    categoryUuid: string,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>("DELETE", "/organizations/{organizationUuid}/categories/v2/{categoryUuid}", {
      pathParams: { organizationUuid, categoryUuid },
      signal: options.signal,
    });
  }

  /** `PATCH /organizations/{organizationUuid}/categories/v2/{categoryUuid}` */
  async renameCategory(
    organizationUuid: string,
    categoryUuid: string,
    body: RenameCategoryRequest,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>("PATCH", "/organizations/{organizationUuid}/categories/v2/{categoryUuid}", {
      pathParams: { organizationUuid, categoryUuid },
      body,
      signal: options.signal,
    });
  }

  /** `GET /organizations/{organizationUuid}/discounts` */
  async getAllDiscounts(organizationUuid: string, options: RequestOptions = {}): Promise<DiscountResponse[]> {
    return this.request<DiscountResponse[]>("GET", "/organizations/{organizationUuid}/discounts", {
      pathParams: { organizationUuid },
      signal: options.signal,
    });
  }

  /** `POST /organizations/{organizationUuid}/discounts` */
  async createDiscount(
    organizationUuid: string,
    body: DiscountRequest,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>("POST", "/organizations/{organizationUuid}/discounts", {
      pathParams: { organizationUuid },
      body,
      signal: options.signal,
    });
  }

  /** `DELETE /organizations/{organizationUuid}/discounts/{discountUuid}` */
  async deleteDiscount(
    organizationUuid: string,
    discountUuid: string,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>("DELETE", "/organizations/{organizationUuid}/discounts/{discountUuid}", {
      pathParams: { organizationUuid, discountUuid },
      signal: options.signal,
    });
  }

  /** `GET /organizations/{organizationUuid}/discounts/{discountUuid}` */
  async getDiscount(
    organizationUuid: string,
    discountUuid: string,
    params: { ifNoneMatch?: string } = {},
    options: RequestOptions = {}
  ): Promise<DiscountResponse> {
    return this.request<DiscountResponse>("GET", "/organizations/{organizationUuid}/discounts/{discountUuid}", {
      pathParams: { organizationUuid, discountUuid },
      headers: { "If-None-Match": params.ifNoneMatch },
      signal: options.signal,
    });
  }

  /** `PUT /organizations/{organizationUuid}/discounts/{discountUuid}` */
  async updateDiscount(
    organizationUuid: string,
    discountUuid: string,
    body: DiscountRequest,
    params: { ifMatch?: string } = {},
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>("PUT", "/organizations/{organizationUuid}/discounts/{discountUuid}", {
      pathParams: { organizationUuid, discountUuid },
      headers: { "If-Match": params.ifMatch },
      body,
      signal: options.signal,
    });
  }

  /** `GET /organizations/{organizationUuid}/images` */
  async getAllImageUrls(
    organizationUuid: string,
    options: RequestOptions = {}
  ): Promise<LibraryImagesResponse> {
    return this.request<LibraryImagesResponse>("GET", "/organizations/{organizationUuid}/images", {
      pathParams: { organizationUuid },
      signal: options.signal,
    });
  }

  /** `GET /organizations/{organizationUuid}/import/status` */
  async getLatestImportStatus(organizationUuid: string, options: RequestOptions = {}): Promise<ImportResponse> {
    return this.request<ImportResponse>("GET", "/organizations/{organizationUuid}/import/status", {
      pathParams: { organizationUuid },
      signal: options.signal,
    });
  }

  /** `GET /organizations/{organizationUuid}/import/status/{importUuid}` */
  async getStatusByUuid(
    organizationUuid: string,
    importUuid: string,
    options: RequestOptions = {}
  ): Promise<ImportResponse> {
    return this.request<ImportResponse>(
      "GET",
      "/organizations/{organizationUuid}/import/status/{importUuid}",
      { pathParams: { organizationUuid, importUuid }, signal: options.signal }
    );
  }

  /** `POST /organizations/{organizationUuid}/import/v2` */
  async importLibraryV2(
    organizationUuid: string,
    body: BulkImportRequest,
    options: RequestOptions = {}
  ): Promise<ImportResponse> {
    return this.request<ImportResponse>("POST", "/organizations/{organizationUuid}/import/v2", {
      pathParams: { organizationUuid },
      body,
      signal: options.signal,
    });
  }

  /** `GET /organizations/{organizationUuid}/library` */
  async getLibrary(
    organizationUuid: string,
    params: LibraryQuery = {},
    options: RequestOptions = {}
  ): Promise<LibraryResponse> {
    return this.request<LibraryResponse>("GET", "/organizations/{organizationUuid}/library", {
      pathParams: { organizationUuid },
      query: {
        eventLogUuid: params.eventLogUuid,
        limit: params.limit,
        offset: params.offset,
        all: params.all,
      },
      signal: options.signal,
    });
  }

  /** `DELETE /organizations/{organizationUuid}/products` */
  async deleteProducts(
    organizationUuid: string,
    uuids: readonly string[],
    options: RequestOptions = {}
  ): Promise<void> {
    if (uuids.length === 0) {
      throw new Error("At least one product UUID is required");
    }
    return this.request<void>("DELETE", "/organizations/{organizationUuid}/products", {
      pathParams: { organizationUuid },
      query: { uuid: uuids },
      signal: options.signal,
    });
  }

  /** `GET /organizations/{organizationUuid}/products` */
  async getAllProductsInPos(
    organizationUuid: string,
    options: RequestOptions = {}
  ): Promise<ProductResponse[]> {
    return this.request<ProductResponse[]>("GET", "/organizations/{organizationUuid}/products", {
      pathParams: { organizationUuid },
      signal: options.signal,
    });
  }

  /** `POST /organizations/{organizationUuid}/products` */
  async createProduct(
    organizationUuid: string,
    body: ProductCreateRequest,
    params: { returnEntity?: boolean } = {},
    options: RequestOptions = {}
  ): Promise<ProductResponse | undefined> {
    return this.request<ProductResponse | undefined>(
      "POST",
      "/organizations/{organizationUuid}/products",
      {
        pathParams: { organizationUuid },
        query: { returnEntity: params.returnEntity },
        body,
        signal: options.signal,
      }
    );
  }

  /** `POST /organizations/{organizationUuid}/products/online/slug` */
  async createProductSlug(
    organizationUuid: string,
    body: CreateSlugRequest,
    options: RequestOptions = {}
  ): Promise<SlugResponse> {
    return this.request<SlugResponse>(
      "POST",
      "/organizations/{organizationUuid}/products/online/slug",
      { pathParams: { organizationUuid }, body, signal: options.signal }
    );
  }

  /** `GET /organizations/{organizationUuid}/products/options` */
  async getAllOptions(
    organizationUuid: string,
    options: RequestOptions = {}
  ): Promise<VariantOptionsResponse[]> {
    return this.request<VariantOptionsResponse[]>(
      "GET",
      "/organizations/{organizationUuid}/products/options",
      { pathParams: { organizationUuid }, signal: options.signal }
    );
  }

  /** `GET /organizations/{organizationUuid}/products/v2` */
  async getAllProductsV2(
    organizationUuid: string,
    params: { sort?: boolean } = {},
    options: RequestOptions = {}
  ): Promise<ProductResponse[]> {
    return this.request<ProductResponse[]>("GET", "/organizations/{organizationUuid}/products/v2", {
      pathParams: { organizationUuid },
      query: { sort: params.sort },
      signal: options.signal,
    });
  }

  /** `GET /organizations/{organizationUuid}/products/v2/count` */
  async countAllProducts(
    organizationUuid: string,
    options: RequestOptions = {}
  ): Promise<ProductCountResponse[]> {
    return this.request<ProductCountResponse[]>(
      "GET",
      "/organizations/{organizationUuid}/products/v2/count",
      { pathParams: { organizationUuid }, signal: options.signal }
    );
  }

  /** `PUT /organizations/{organizationUuid}/products/v2/{productUuid}` */
  async updateProduct(
    organizationUuid: string,
    productUuid: string,
    body: FullProductUpdateRequest,
    params: { ifMatch?: string } = {},
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>(
      "PUT",
      "/organizations/{organizationUuid}/products/v2/{productUuid}",
      {
        pathParams: { organizationUuid, productUuid },
        headers: { "If-Match": params.ifMatch },
        body,
        signal: options.signal,
      }
    );
  }

  /** `DELETE /organizations/{organizationUuid}/products/{productUuid}` */
  async deleteProduct(
    organizationUuid: string,
    productUuid: string,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>(
      "DELETE",
      "/organizations/{organizationUuid}/products/{productUuid}",
      { pathParams: { organizationUuid, productUuid }, signal: options.signal }
    );
  }

  /** `GET /organizations/{organizationUuid}/products/{productUuid}` */
  async getProduct(
    organizationUuid: string,
    productUuid: string,
    params: { ifNoneMatch?: string } = {},
    options: RequestOptions = {}
  ): Promise<ProductResponse> {
    return this.request<ProductResponse>(
      "GET",
      "/organizations/{organizationUuid}/products/{productUuid}",
      {
        pathParams: { organizationUuid, productUuid },
        headers: { "If-None-Match": params.ifNoneMatch },
        signal: options.signal,
      }
    );
  }

  /** `GET /v1/taxes` */
  async getTaxRates(options: RequestOptions = {}): Promise<TaxRatesResponse[]> {
    return this.request<TaxRatesResponse[]>("GET", "/v1/taxes", { signal: options.signal });
  }

  /** `POST /v1/taxes` */
  async createTaxRates(
    body: TaxRatesCreateRequest,
    options: RequestOptions = {}
  ): Promise<TaxRatesResponse> {
    return this.request<TaxRatesResponse>("POST", "/v1/taxes", { body, signal: options.signal });
  }

  /** `GET /v1/taxes/count` */
  async getProductCountForAllTaxes(
    options: RequestOptions = {}
  ): Promise<TaxRateProductCountResponse> {
    return this.request<TaxRateProductCountResponse>("GET", "/v1/taxes/count", {
      signal: options.signal,
    });
  }

  /** `GET /v1/taxes/settings` */
  async getTaxSettings(options: RequestOptions = {}): Promise<TaxSettingsResponse> {
    return this.request<TaxSettingsResponse>("GET", "/v1/taxes/settings", { signal: options.signal });
  }

  /** `PUT /v1/taxes/settings` */
  async setTaxationMode(
    body: TaxSettingsUpdateRequest,
    options: RequestOptions = {}
  ): Promise<TaxSettingsResponse> {
    return this.request<TaxSettingsResponse>("PUT", "/v1/taxes/settings", {
      body,
      signal: options.signal,
    });
  }

  /** `DELETE /v1/taxes/{taxRateUuid}` */
  async deleteTaxRate(taxRateUuid: string, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", "/v1/taxes/{taxRateUuid}", {
      pathParams: { taxRateUuid },
      signal: options.signal,
    });
  }

  /** `GET /v1/taxes/{taxRateUuid}` */
  async getTaxRate(taxRateUuid: string, options: RequestOptions = {}): Promise<TaxRate> {
    return this.request<TaxRate>("GET", "/v1/taxes/{taxRateUuid}", {
      pathParams: { taxRateUuid },
      signal: options.signal,
    });
  }

  /** `PUT /v1/taxes/{taxRateUuid}` */
  async updateTaxRate(
    taxRateUuid: string,
    body: TaxRateUpdateRequest,
    options: RequestOptions = {}
  ): Promise<TaxRate> {
    return this.request<TaxRate>("PUT", "/v1/taxes/{taxRateUuid}", {
      pathParams: { taxRateUuid },
      body,
      signal: options.signal,
    });
  }

  private async request<T>(
    method: string,
    path: string,
    init: RequestInit_ & { pathParams?: Record<string, PathValue> } = {}
  ): Promise<T> {
    const url = this.buildUrl(path, init.pathParams ?? {}, init.query);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      init.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        if (this.accessToken !== undefined) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${this.accessToken}`));
        }
        for (const [key, value] of Object.entries(init.headers ?? {})) {
          if (value !== undefined) {
            headers.set(key, sanitizeHeaderValue(value));
          }
        }
        headers.set("Accept", "application/json");

        const requestInit: RequestInit = { method, headers, signal: controller.signal };
        if (init.body !== undefined) {
          headers.set("Content-Type", "application/json");
          requestInit.body = JSON.stringify(init.body);
        }

        const response = await this.fetchFn(url, requestInit);
        const text = await response.text();
        const parsed = this.parseBody(text, response.ok, init.allowText === true);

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
        init.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${method} ${path}`);
  }

  private parseBody(text: string, ok: boolean, allowText: boolean): unknown {
    if (text.length === 0) {
      return undefined;
    }
    try {
      return JSON.parse(text);
    } catch {
      if (ok && !allowText) {
        throw new ApiError("Malformed JSON response", 200, text);
      }
      return text;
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

/** Convenience factory mirroring `new ProductLibraryClient(options)`. */
export function createClient(options: ClientOptions = {}): ProductLibraryClient {
  return new ProductLibraryClient(options);
}
