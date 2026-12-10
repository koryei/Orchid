/**
 * Zero-dependency TypeScript SDK for the VTEX Catalog API (1.0).
 *
 * Uses only Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers`,
 * `AbortController` and `FormData`. No runtime npm dependencies.
 *
 * Every operation of the OpenAPI document is implemented here and declared in
 * {@link SDK_ENDPOINTS}, giving 100% `(METHOD, path)` parity against
 * `specs/valid/apisguru-apis-vtex.local-catalog-api-1.0-openapi.json`.
 */
import { OPERATIONS, getOperation, pathParamNames } from "./operations";
import type { Operation } from "./operations";
import type {
  Attachment,
  Brand,
  BrandListPage,
  BrandRequest,
  Category,
  CategoryRequest,
  Collection,
  CommercialCondition,
  GiftList,
  Product,
  ProductRequest,
  SalesChannel,
  Seller,
  Sku,
  SkuComplement,
  SkuFile,
  SkuKit,
  SkuRequest,
  SkuService,
  SkuServiceType,
  SkuServiceValue,
  Specification,
  SpecificationGroup,
  SpecificationValue,
  Subcollection,
  Supplier,
} from "./types";

/** Scalar value accepted in a path or query parameter. */
export type ParamValue = string | number | boolean;

/** Query string values, including exploded arrays. */
export type QueryValue = ParamValue | undefined;

/** Query object accepted by every SDK method. */
export type QueryParams = Record<string, QueryValue | readonly QueryValue[]>;

/** Multipart payloads accepted by the file-import operations. */
export type FileField = Blob | string;

/** A single OpenAPI operation exposed by this SDK. */
export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Configuration for {@link CatalogClient}. */
export interface CatalogClientOptions {
  /** API root, defaults to `https://vtex.local` or the account host when `accountName` is set. */
  baseUrl?: string;
  /** VTEX account name, used to derive `https://{accountName}.{environment}.com.br`. */
  accountName?: string;
  /** VTEX environment, defaults to `vtexcommercestable`. */
  environment?: string;
  /** `X-VTEX-API-AppKey` credential. */
  appKey?: string;
  /** `X-VTEX-API-AppToken` credential. */
  appToken?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Custom fetch implementation (defaults to `globalThis.fetch`). */
  fetch?: typeof globalThis.fetch;
  /** Maximum retries for retryable failures, defaults to 2. */
  maxRetries?: number;
  /** Base backoff in milliseconds, defaults to 50. */
  baseDelayMs?: number;
  /** Per-attempt timeout in milliseconds, defaults to 15000. */
  timeoutMs?: number;
}

/** Per-request options accepted by the low-level transport. */
export interface RequestOptions {
  pathParams?: Record<string, ParamValue>;
  query?: QueryParams;
  body?: unknown;
  formData?: FormData;
  headers?: Record<string, string>;
}

/** Options accepted by {@link CatalogClient.call}. */
export interface CallOptions extends RequestOptions {
  /** Extra path parameters, for example `collectionId`. */
  path?: Record<string, ParamValue>;
}

/** Error thrown for any non-2xx response or transport failure. */
export class CatalogApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  retryAfterMs?: number;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "CatalogApiError";
    this.status = status;
    this.body = body;
  }
}

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);
const DEFAULT_BASE_URL = "https://vtex.local";

function assertHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Refusing to send a header value containing CR or LF");
  }
  return value;
}

function encodePathValue(raw: string): string {
  if (raw.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  if (/[\r\n]/.test(raw)) {
    throw new Error("Path parameter must not contain CR or LF");
  }
  if (raw.includes("..")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

function assertHostLabel(value: string, label: string): string {
  if (!/^[a-z0-9-]+$/i.test(value)) {
    throw new Error(`Invalid ${label}: ${value}`);
  }
  return value;
}

/**
 * Resolves a templated path against the configured base URL, rejecting any
 * input that could escape the origin (SSRF / path traversal).
 */
export function buildUrl(
  baseUrl: string,
  pathTemplate: string,
  pathParams?: Record<string, ParamValue>,
  query?: QueryParams
): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value = pathParams ? pathParams[name] : undefined;
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${name}`);
    }
    return encodePathValue(String(value));
  });
  const basePath = base.pathname.replace(/\/+$/, "");
  const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
  const url = new URL(`${base.origin}${basePath}${relative}`);
  if (url.origin !== base.origin) {
    throw new Error("Resolved URL escaped the configured origin");
  }
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value === undefined) {
        continue;
      }
      if (Array.isArray(value)) {
        for (const item of value) {
          if (item !== undefined) {
            url.searchParams.append(key, String(item));
          }
        }
      } else {
        url.searchParams.set(key, String(value));
      }
    }
  }
  return url.toString();
}

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function isRetryable(err: unknown): boolean {
  if (err instanceof CatalogApiError) {
    return RETRYABLE_STATUS.has(err.status);
  }
  return err instanceof Error;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Typed client for the VTEX Catalog API. */
export class CatalogClient {
  readonly baseUrl: string;
  private readonly appKey?: string;
  private readonly appToken?: string;
  private readonly headers: Record<string, string>;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: CatalogClientOptions = {}) {
    if (options.baseUrl !== undefined) {
      this.baseUrl = options.baseUrl;
    } else if (options.accountName !== undefined) {
      const account = assertHostLabel(options.accountName, "accountName");
      const environment = assertHostLabel(options.environment ?? "vtexcommercestable", "environment");
      this.baseUrl = `https://${account}.${environment}.com.br`;
    } else {
      this.baseUrl = DEFAULT_BASE_URL;
    }
    this.appKey = options.appKey;
    this.appToken = options.appToken;
    this.headers = options.headers ?? {};
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  /** Low-level transport with retries, timeouts and abort support. */
  async request<T>(method: string, pathTemplate: string, opts: RequestOptions = {}): Promise<T> {
    const url = buildUrl(this.baseUrl, pathTemplate, opts.pathParams, opts.query);
    let lastError: unknown;
    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      try {
        return await this.attempt<T>(method, url, opts);
      } catch (err) {
        lastError = err;
        if (attempt >= this.maxRetries || !isRetryable(err)) {
          throw err;
        }
        const delay =
          err instanceof CatalogApiError && err.retryAfterMs !== undefined
            ? err.retryAfterMs
            : this.baseDelayMs * 2 ** attempt;
        await sleep(delay);
      }
    }
    throw lastError instanceof Error ? lastError : new Error("Request failed");
  }

  /** Executes any operation of the API by its operation identifier. */
  call<T = unknown>(operationId: string, opts: CallOptions = {}): Promise<T> {
    const operation: Operation = getOperation(operationId);
    const pathParams: Record<string, ParamValue> = {};
    for (const name of pathParamNames(operation.path)) {
      const fromPath = opts.path ? opts.path[name] : undefined;
      const fromParams = opts.pathParams ? opts.pathParams[name] : undefined;
      const value = fromPath ?? fromParams;
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${name}`);
      }
      pathParams[name] = value;
    }
    const requestOptions: RequestOptions = { pathParams };
    if (opts.query !== undefined) {
      requestOptions.query = opts.query;
    }
    if (opts.headers !== undefined) {
      requestOptions.headers = opts.headers;
    }
    if (operation.body === "form") {
      const form = opts.formData ?? toFormData(opts.body);
      requestOptions.formData = form;
    } else if (opts.body !== undefined) {
      requestOptions.body = opts.body;
    }
    return this.request<T>(operation.method, operation.path, requestOptions);
  }

  private async attempt<T>(method: string, url: string, opts: RequestOptions): Promise<T> {
    const headers = new Headers();
    headers.set("Accept", "application/json");
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, assertHeaderValue(value));
    }
    if (this.appKey !== undefined) {
      headers.set("X-VTEX-API-AppKey", assertHeaderValue(this.appKey));
    }
    if (this.appToken !== undefined) {
      headers.set("X-VTEX-API-AppToken", assertHeaderValue(this.appToken));
    }
    if (opts.headers) {
      for (const [key, value] of Object.entries(opts.headers)) {
        headers.set(key, assertHeaderValue(value));
      }
    }
    let payload: BodyInit | undefined;
    if (opts.formData !== undefined) {
      payload = opts.formData;
    } else if (opts.body !== undefined) {
      headers.set("Content-Type", "application/json");
      payload = JSON.stringify(opts.body);
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
      const text = await response.text();
      const parsed = parseBody(text);
      if (response.ok) {
        return parsed as T;
      }
      const error = new CatalogApiError(`HTTP ${response.status} for ${method} ${url}`, response.status, parsed);
      const retryAfter = Number(response.headers.get("Retry-After") ?? "");
      if (RETRYABLE_STATUS.has(response.status) && Number.isFinite(retryAfter) && retryAfter > 0) {
        error.retryAfterMs = Math.min(retryAfter * 1000, 5000);
      }
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }

  // ---- Gift List and review addons -----------------------------------------

  /** `GET /api/addon/pvt/giftlist/get/{listId}` - Get Gift List. */
  getGiftList(listId: ParamValue): Promise<GiftList> {
    return this.request<GiftList>("GET", "/api/addon/pvt/giftlist/get/{listId}", { pathParams: { listId } });
  }

  /** `GET /api/addon/pvt/review/GetProductRate/{productId}` - Get Product Review Rate by Product ID. */
  getProductReviewRate(productId: ParamValue): Promise<number> {
    return this.request<number>("GET", "/api/addon/pvt/review/GetProductRate/{productId}", {
      pathParams: { productId },
    });
  }

  // ---- Attachment ----------------------------------------------------------

  /** `GET /api/catalog/pvt/attachments` - Get all attachments. */
  listAttachments(): Promise<Attachment[]> {
    return this.request<Attachment[]>("GET", "/api/catalog/pvt/attachments");
  }

  /** `GET /api/catalog/pvt/attachment/{attachmentid}` - Get attachment. */
  getAttachment(attachmentId: ParamValue): Promise<Attachment> {
    return this.request<Attachment>("GET", "/api/catalog/pvt/attachment/{attachmentid}", {
      pathParams: { attachmentid: attachmentId },
    });
  }

  /** `POST /api/catalog/pvt/attachment` - Create attachment. */
  createAttachment(body: Record<string, unknown>): Promise<Attachment> {
    return this.request<Attachment>("POST", "/api/catalog/pvt/attachment", { body });
  }

  /** `PUT /api/catalog/pvt/attachment/{attachmentid}` - Update attachment. */
  updateAttachment(attachmentId: ParamValue, body: Record<string, unknown>): Promise<Attachment> {
    return this.request<Attachment>("PUT", "/api/catalog/pvt/attachment/{attachmentid}", {
      pathParams: { attachmentid: attachmentId },
      body,
    });
  }

  /** `DELETE /api/catalog/pvt/attachment/{attachmentid}` - Delete attachment. */
  deleteAttachment(attachmentId: ParamValue): Promise<void> {
    return this.request<void>("DELETE", "/api/catalog/pvt/attachment/{attachmentid}", {
      pathParams: { attachmentid: attachmentId },
    });
  }

  // ---- Brand ---------------------------------------------------------------

  /** `GET /api/catalog_system/pvt/brand/list` - Get Brand List. */
  listBrands(): Promise<Brand[]> {
    return this.request<Brand[]>("GET", "/api/catalog_system/pvt/brand/list");
  }

  /** `GET /api/catalog_system/pvt/brand/pagedlist` - Get Brand List Per Page. */
  listBrandsPerPage(query: QueryParams): Promise<BrandListPage> {
    return this.request<BrandListPage>("GET", "/api/catalog_system/pvt/brand/pagedlist", { query });
  }

  /** `GET /api/catalog/pvt/brand/{brandId}` - Get Brand and context. */
  getBrand(brandId: ParamValue): Promise<Brand> {
    return this.request<Brand>("GET", "/api/catalog/pvt/brand/{brandId}", { pathParams: { brandId } });
  }

  /** `POST /api/catalog/pvt/brand` - Create Brand. */
  createBrand(body: BrandRequest): Promise<Brand> {
    return this.request<Brand>("POST", "/api/catalog/pvt/brand", { body });
  }

  /** `PUT /api/catalog/pvt/brand/{brandId}` - Update Brand. */
  updateBrand(brandId: ParamValue, body: BrandRequest): Promise<Brand> {
    return this.request<Brand>("PUT", "/api/catalog/pvt/brand/{brandId}", { pathParams: { brandId }, body });
  }

  /** `DELETE /api/catalog/pvt/brand/{brandId}` - Delete Brand. */
  deleteBrand(brandId: ParamValue): Promise<void> {
    return this.request<void>("DELETE", "/api/catalog/pvt/brand/{brandId}", { pathParams: { brandId } });
  }

  // ---- Category ------------------------------------------------------------

  /** `GET /api/catalog/pvt/category/{categoryId}` - Get Category by ID. */
  getCategory(categoryId: ParamValue): Promise<Category> {
    return this.request<Category>("GET", "/api/catalog/pvt/category/{categoryId}", { pathParams: { categoryId } });
  }

  /** `POST /api/catalog/pvt/category` - Create Category. */
  createCategory(body: CategoryRequest): Promise<Category> {
    return this.request<Category>("POST", "/api/catalog/pvt/category", { body });
  }

  /** `PUT /api/catalog/pvt/category/{categoryId}` - Update Category. */
  updateCategory(categoryId: ParamValue, body: CategoryRequest): Promise<Category> {
    return this.request<Category>("PUT", "/api/catalog/pvt/category/{categoryId}", {
      pathParams: { categoryId },
      body,
    });
  }

  // ---- Collection ----------------------------------------------------------

  /** `GET /api/catalog/pvt/collection/{collectionId}` - Get Collection. */
  getCollection(collectionId: ParamValue): Promise<Collection> {
    return this.request<Collection>("GET", "/api/catalog/pvt/collection/{collectionId}", {
      pathParams: { collectionId },
    });
  }

  /** `POST /api/catalog/pvt/collection` - Create Collection. */
  createCollection(body: Record<string, unknown>): Promise<Collection> {
    return this.request<Collection>("POST", "/api/catalog/pvt/collection", { body });
  }

  /** `PUT /api/catalog/pvt/collection/{collectionId}` - Update Collection. */
  updateCollection(collectionId: ParamValue, body: Record<string, unknown>): Promise<Collection> {
    return this.request<Collection>("PUT", "/api/catalog/pvt/collection/{collectionId}", {
      pathParams: { collectionId },
      body,
    });
  }

  /** `DELETE /api/catalog/pvt/collection/{collectionId}` - Delete Collection. */
  deleteCollection(collectionId: ParamValue): Promise<void> {
    return this.request<void>("DELETE", "/api/catalog/pvt/collection/{collectionId}", {
      pathParams: { collectionId },
    });
  }

  // ---- Product -------------------------------------------------------------

  /** `GET /api/catalog/pvt/product/{productId}` - Get Product by ID. */
  getProduct(productId: ParamValue): Promise<Product> {
    return this.request<Product>("GET", "/api/catalog/pvt/product/{productId}", { pathParams: { productId } });
  }

  /** `POST /api/catalog/pvt/product` - Create Product with Category and Brand. */
  createProduct(body: ProductRequest): Promise<Product> {
    return this.request<Product>("POST", "/api/catalog/pvt/product", { body });
  }

  /** `PUT /api/catalog/pvt/product/{productId}` - Update Product. */
  updateProduct(productId: ParamValue, body: ProductRequest): Promise<Product> {
    return this.request<Product>("PUT", "/api/catalog/pvt/product/{productId}", {
      pathParams: { productId },
      body,
    });
  }

  // ---- SKU -----------------------------------------------------------------

  /** `GET /api/catalog/pvt/stockkeepingunit/{skuId}` - Get SKU. */
  getSku(skuId: ParamValue): Promise<Sku> {
    return this.request<Sku>("GET", "/api/catalog/pvt/stockkeepingunit/{skuId}", { pathParams: { skuId } });
  }

  /** `POST /api/catalog/pvt/stockkeepingunit` - Create SKU. */
  createSku(body: SkuRequest): Promise<Sku> {
    return this.request<Sku>("POST", "/api/catalog/pvt/stockkeepingunit", { body });
  }

  /** `PUT /api/catalog/pvt/stockkeepingunit/{skuId}` - Update SKU. */
  updateSku(skuId: ParamValue, body: SkuRequest): Promise<Sku> {
    return this.request<Sku>("PUT", "/api/catalog/pvt/stockkeepingunit/{skuId}", {
      pathParams: { skuId },
      body,
    });
  }

  /** `GET /api/catalog/pvt/stockkeepingunit/{skuId}/file` - Get SKU Files. */
  getSkuFiles(skuId: ParamValue): Promise<SkuFile[]> {
    return this.request<SkuFile[]>("GET", "/api/catalog/pvt/stockkeepingunit/{skuId}/file", {
      pathParams: { skuId },
    });
  }

  /** `GET /api/catalog/pvt/stockkeepingunit/{skuId}/ean` - Get EAN by SKU ID. */
  getSkuEans(skuId: ParamValue): Promise<string[]> {
    return this.request<string[]>("GET", "/api/catalog/pvt/stockkeepingunit/{skuId}/ean", {
      pathParams: { skuId },
    });
  }

  /** `GET /api/catalog/pvt/stockkeepingunit/{skuId}/complement` - Get SKU Complement by SKU ID. */
  getSkuComplements(skuId: ParamValue): Promise<SkuComplement[]> {
    return this.request<SkuComplement[]>("GET", "/api/catalog/pvt/stockkeepingunit/{skuId}/complement", {
      pathParams: { skuId },
    });
  }

  // ---- SKU Kit -------------------------------------------------------------

  /** `GET /api/catalog/pvt/stockkeepingunitkit` - Get SKU Kit by SKU ID or Parent SKU ID. */
  getSkuKit(query: QueryParams): Promise<SkuKit> {
    return this.request<SkuKit>("GET", "/api/catalog/pvt/stockkeepingunitkit", { query });
  }

  /** `POST /api/catalog/pvt/stockkeepingunitkit` - Create SKU Kit. */
  createSkuKit(body: Record<string, unknown>): Promise<SkuKit> {
    return this.request<SkuKit>("POST", "/api/catalog/pvt/stockkeepingunitkit", { body });
  }

  // ---- SKU Service ---------------------------------------------------------

  /** `GET /api/catalog/pvt/skuservice/{skuServiceId}` - Get SKU Service. */
  getSkuService(skuServiceId: ParamValue): Promise<SkuService> {
    return this.request<SkuService>("GET", "/api/catalog/pvt/skuservice/{skuServiceId}", {
      pathParams: { skuServiceId },
    });
  }

  /** `PUT /api/catalog/pvt/skuservice/{skuServiceId}` - Update SKU Service. */
  updateSkuService(skuServiceId: ParamValue, body: Record<string, unknown>): Promise<SkuService> {
    return this.request<SkuService>("PUT", "/api/catalog/pvt/skuservice/{skuServiceId}", {
      pathParams: { skuServiceId },
      body,
    });
  }

  /** `GET /api/catalog/pvt/skuservicetype/{skuServiceTypeId}` - Get SKU Service Type. */
  getSkuServiceType(skuServiceTypeId: ParamValue): Promise<SkuServiceType> {
    return this.request<SkuServiceType>("GET", "/api/catalog/pvt/skuservicetype/{skuServiceTypeId}", {
      pathParams: { skuServiceTypeId },
    });
  }

  /** `GET /api/catalog/pvt/skuservicevalue/{skuServiceValueId}` - Get SKU Service Value. */
  getSkuServiceValue(skuServiceValueId: ParamValue): Promise<SkuServiceValue> {
    return this.request<SkuServiceValue>("GET", "/api/catalog/pvt/skuservicevalue/{skuServiceValueId}", {
      pathParams: { skuServiceValueId },
    });
  }

  // ---- Specification -------------------------------------------------------

  /** `GET /api/catalog/pvt/specification/{specificationId}` - Get Specification. */
  getSpecification(specificationId: ParamValue): Promise<Specification> {
    return this.request<Specification>("GET", "/api/catalog/pvt/specification/{specificationId}", {
      pathParams: { specificationId },
    });
  }

  /** `PUT /api/catalog/pvt/specification/{specificationId}` - Update Specification. */
  updateSpecification(specificationId: ParamValue, body: Record<string, unknown>): Promise<Specification> {
    return this.request<Specification>("PUT", "/api/catalog/pvt/specification/{specificationId}", {
      pathParams: { specificationId },
      body,
    });
  }

  /** `GET /api/catalog/pvt/specificationvalue/{specificationValueId}` - Get Specification Value. */
  getSpecificationValue(specificationValueId: ParamValue): Promise<SpecificationValue> {
    return this.request<SpecificationValue>("GET", "/api/catalog/pvt/specificationvalue/{specificationValueId}", {
      pathParams: { specificationValueId },
    });
  }

  /** `POST /api/catalog/pvt/specificationgroup` - Create Specification Group. */
  createSpecificationGroup(body: Record<string, unknown>): Promise<SpecificationGroup> {
    return this.request<SpecificationGroup>("POST", "/api/catalog/pvt/specificationgroup", { body });
  }

  // ---- Subcollection -------------------------------------------------------

  /** `GET /api/catalog/pvt/subcollection/{subCollectionId}` - Get Subcollection. */
  getSubcollection(subCollectionId: ParamValue): Promise<Subcollection> {
    return this.request<Subcollection>("GET", "/api/catalog/pvt/subcollection/{subCollectionId}", {
      pathParams: { subCollectionId },
    });
  }

  /** `POST /api/catalog/pvt/subcollection` - Create Subcollection. */
  createSubcollection(body: Record<string, unknown>): Promise<Subcollection> {
    return this.request<Subcollection>("POST", "/api/catalog/pvt/subcollection", { body });
  }

  // ---- Supplier ------------------------------------------------------------

  /** `POST /api/catalog/pvt/supplier` - Create Supplier. */
  createSupplier(body: Record<string, unknown>): Promise<Supplier> {
    return this.request<Supplier>("POST", "/api/catalog/pvt/supplier", { body });
  }

  /** `PUT /api/catalog/pvt/supplier/{supplierId}` - Update Supplier. */
  updateSupplier(supplierId: ParamValue, body: Record<string, unknown>): Promise<Supplier> {
    return this.request<Supplier>("PUT", "/api/catalog/pvt/supplier/{supplierId}", {
      pathParams: { supplierId },
      body,
    });
  }

  /** `DELETE /api/catalog/pvt/supplier/{supplierId}` - Delete Supplier. */
  deleteSupplier(supplierId: ParamValue): Promise<void> {
    return this.request<void>("DELETE", "/api/catalog/pvt/supplier/{supplierId}", { pathParams: { supplierId } });
  }

  // ---- Sales channel and seller --------------------------------------------

  /** `GET /api/catalog_system/pub/saleschannel/{salesChannelId}` - Get Sales Channel by ID. */
  getSalesChannel(salesChannelId: ParamValue): Promise<SalesChannel> {
    return this.request<SalesChannel>("GET", "/api/catalog_system/pub/saleschannel/{salesChannelId}", {
      pathParams: { salesChannelId },
    });
  }

  /** `GET /api/catalog_system/pvt/saleschannel/list` - Get Sales Channel List. */
  listSalesChannels(): Promise<SalesChannel[]> {
    return this.request<SalesChannel[]>("GET", "/api/catalog_system/pvt/saleschannel/list");
  }

  /** `GET /api/catalog_system/pvt/seller/{sellerId}` - Get Seller by ID. */
  getSeller(sellerId: ParamValue): Promise<Seller> {
    return this.request<Seller>("GET", "/api/catalog_system/pvt/seller/{sellerId}", {
      pathParams: { sellerId },
    });
  }

  /** `PUT /api/catalog_system/pvt/seller` - Update Seller. */
  updateSeller(body: Record<string, unknown>): Promise<Seller> {
    return this.request<Seller>("PUT", "/api/catalog_system/pvt/seller", { body });
  }

  // ---- Commercial conditions ----------------------------------------------

  /** `GET /api/catalog_system/pvt/commercialcondition/list` - Get all commercial conditions. */
  listCommercialConditions(): Promise<CommercialCondition[]> {
    return this.request<CommercialCondition[]>("GET", "/api/catalog_system/pvt/commercialcondition/list");
  }

  /** `GET /api/catalog_system/pvt/commercialcondition/{commercialConditionId}` - Get commercial condition. */
  getCommercialCondition(commercialConditionId: ParamValue): Promise<CommercialCondition> {
    return this.request<CommercialCondition>(
      "GET",
      "/api/catalog_system/pvt/commercialcondition/{commercialConditionId}",
      { pathParams: { commercialConditionId } }
    );
  }
}

/** Converts a multipart body object into a {@link FormData} payload. */
function toFormData(body: unknown): FormData {
  const form = new FormData();
  if (body instanceof FormData) {
    return body;
  }
  if (body && typeof body === "object") {
    for (const [key, value] of Object.entries(body as Record<string, unknown>)) {
      if (typeof value === "string" || value instanceof Blob) {
        form.set(key, value);
      }
    }
  }
  return form;
}

/**
 * Machine-readable manifest of every operation implemented by this SDK.
 * One entry per `(METHOD, path)` pair in the OpenAPI document.
 */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = OPERATIONS.map((operation) => ({
  method: operation.method,
  path: operation.path,
  operationId: operation.id,
}));
