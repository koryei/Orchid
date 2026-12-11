/**
 * Zero-dependency TypeScript SDK for the Zettle Product Library API
 * (`apisguru-apis-izettle.com-products-1.0.0-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Runtime behaviour is driven by a single compact route table, so adding an
 * operation costs one string instead of a hand-written method.
 */

import type {
  BulkImportRequest,
  CategoryResponse,
  CreateCategoriesRequest,
  CreateSlugRequest,
  DiscountRequest,
  DiscountResponse,
  FullProductUpdateRequest,
  ImportResponse,
  LibraryImagesResponse,
  LibraryQuery,
  LibraryResponse,
  ProductCountResponse,
  ProductCreateRequest,
  ProductResponse,
  RenameCategoryRequest,
  SlugResponse,
  TaxRate,
  TaxRateProductCountResponse,
  TaxRatesCreateRequest,
  TaxRatesResponse,
  TaxRateUpdateRequest,
  TaxSettingsResponse,
  TaxSettingsUpdateRequest,
  VariantOptionsResponse,
} from "./types";

export type * from "./types";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/**
 * Compact route table: one `"METHOD path operationId flags"` string per
 * operation. Flags describe the positional arguments after the path
 * parameters: `b` JSON body, `q` query object, `h` conditional headers,
 * `u` product UUID list sent as repeated `uuid` query values.
 */
const ROUTES: readonly string[] = [
  "GET /organizations/{organizationUuid}/categories/v2 getProductTypes",
  "POST /organizations/{organizationUuid}/categories/v2 createCategories b",
  "DELETE /organizations/{organizationUuid}/categories/v2/{categoryUuid} deleteCategory",
  "PATCH /organizations/{organizationUuid}/categories/v2/{categoryUuid} renameCategory b",
  "GET /organizations/{organizationUuid}/discounts getAllDiscounts",
  "POST /organizations/{organizationUuid}/discounts createDiscount b",
  "DELETE /organizations/{organizationUuid}/discounts/{discountUuid} deleteDiscount",
  "GET /organizations/{organizationUuid}/discounts/{discountUuid} getDiscount h",
  "PUT /organizations/{organizationUuid}/discounts/{discountUuid} updateDiscount bh",
  "GET /organizations/{organizationUuid}/images getAllImageUrls",
  "GET /organizations/{organizationUuid}/import/status getLatestImportStatus",
  "GET /organizations/{organizationUuid}/import/status/{importUuid} getStatusByUuid",
  "POST /organizations/{organizationUuid}/import/v2 importLibraryV2 b",
  "GET /organizations/{organizationUuid}/library getLibrary q",
  "DELETE /organizations/{organizationUuid}/products deleteProducts u",
  "GET /organizations/{organizationUuid}/products getAllProductsInPos",
  "POST /organizations/{organizationUuid}/products createProduct bq",
  "POST /organizations/{organizationUuid}/products/online/slug createProductSlug b",
  "GET /organizations/{organizationUuid}/products/options getAllOptions",
  "GET /organizations/{organizationUuid}/products/v2 getAllProductsV2 q",
  "GET /organizations/{organizationUuid}/products/v2/count countAllProducts",
  "PUT /organizations/{organizationUuid}/products/v2/{productUuid} updateProduct bh",
  "DELETE /organizations/{organizationUuid}/products/{productUuid} deleteProduct",
  "GET /organizations/{organizationUuid}/products/{productUuid} getProduct h",
  "GET /v1/taxes getTaxRates",
  "POST /v1/taxes createTaxRates b",
  "GET /v1/taxes/count getProductCountForAllTaxes",
  "GET /v1/taxes/settings getTaxSettings",
  "PUT /v1/taxes/settings setTaxationMode b",
  "DELETE /v1/taxes/{taxRateUuid} deleteTaxRate",
  "GET /v1/taxes/{taxRateUuid} getTaxRate",
  "PUT /v1/taxes/{taxRateUuid} updateTaxRate b",
];

interface RouteParts {
  method: string;
  path: string;
  operationId: string;
  flags: string;
}

function parseRoute(route: string): RouteParts {
  const [method = "", path = "", operationId = "", flags = ""] = route.split(" ");
  return { method, path, operationId, flags };
}

/** Path parameter names of a route, in template order. */
function pathParamNames(path: string): string[] {
  return path
    .split("/")
    .filter((segment) => segment.startsWith("{") && segment.endsWith("}"))
    .map((segment) => segment.slice(1, -1));
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.map((route) => {
  const { method, path, operationId } = parseRoute(route);
  return { method, path, operationId };
});

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter; arrays are repeated keys. */
export type QueryValue = string | number | boolean | null | undefined | readonly (string | number)[];

/** Query-string parameters of a request. */
export type QueryParams = Record<string, QueryValue>;

/** Value accepted as a path parameter. */
export type PathValue = string | number;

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

/** Internal request description shared by every generated SDK method. */
interface SendInit {
  pathParams?: Record<string, PathValue>;
  query?: QueryParams;
  body?: unknown;
  headers?: Record<string, string | undefined>;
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

/** Optional argument bag, normalised so flags never see `undefined`. */
function asRecord(value: unknown): Record<string, string | undefined> {
  return (value ?? {}) as Record<string, string | undefined>;
}

/** `ifNoneMatch` -> `If-None-Match`. */
function headerNames(params: unknown): Record<string, string | undefined> {
  const out: Record<string, string | undefined> = {};
  for (const [key, value] of Object.entries(asRecord(params))) {
    out[key.replace(/[A-Z]/g, (c) => `-${c}`).replace(/^./, (c) => c.toUpperCase())] = value;
  }
  return out;
}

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

/** Operation signatures installed on {@link ProductLibraryClient}. */
export interface ProductLibraryOperations {
  getProductTypes(organizationUuid: string, options?: RequestOptions): Promise<CategoryResponse>;
  createCategories(
    organizationUuid: string,
    body: CreateCategoriesRequest,
    options?: RequestOptions
  ): Promise<void>;
  deleteCategory(
    organizationUuid: string,
    categoryUuid: string,
    options?: RequestOptions
  ): Promise<void>;
  renameCategory(
    organizationUuid: string,
    categoryUuid: string,
    body: RenameCategoryRequest,
    options?: RequestOptions
  ): Promise<void>;
  getAllDiscounts(organizationUuid: string, options?: RequestOptions): Promise<DiscountResponse[]>;
  createDiscount(
    organizationUuid: string,
    body: DiscountRequest,
    options?: RequestOptions
  ): Promise<void>;
  deleteDiscount(
    organizationUuid: string,
    discountUuid: string,
    options?: RequestOptions
  ): Promise<void>;
  getDiscount(
    organizationUuid: string,
    discountUuid: string,
    params?: { ifNoneMatch?: string },
    options?: RequestOptions
  ): Promise<DiscountResponse>;
  updateDiscount(
    organizationUuid: string,
    discountUuid: string,
    body: DiscountRequest,
    params?: { ifMatch?: string },
    options?: RequestOptions
  ): Promise<void>;
  getAllImageUrls(
    organizationUuid: string,
    options?: RequestOptions
  ): Promise<LibraryImagesResponse>;
  getLatestImportStatus(
    organizationUuid: string,
    options?: RequestOptions
  ): Promise<ImportResponse>;
  getStatusByUuid(
    organizationUuid: string,
    importUuid: string,
    options?: RequestOptions
  ): Promise<ImportResponse>;
  importLibraryV2(
    organizationUuid: string,
    body: BulkImportRequest,
    options?: RequestOptions
  ): Promise<ImportResponse>;
  getLibrary(
    organizationUuid: string,
    params?: LibraryQuery,
    options?: RequestOptions
  ): Promise<LibraryResponse>;
  deleteProducts(
    organizationUuid: string,
    uuids: readonly string[],
    options?: RequestOptions
  ): Promise<void>;
  getAllProductsInPos(
    organizationUuid: string,
    options?: RequestOptions
  ): Promise<ProductResponse[]>;
  createProduct(
    organizationUuid: string,
    body: ProductCreateRequest,
    params?: { returnEntity?: boolean },
    options?: RequestOptions
  ): Promise<ProductResponse | undefined>;
  createProductSlug(
    organizationUuid: string,
    body: CreateSlugRequest,
    options?: RequestOptions
  ): Promise<SlugResponse>;
  getAllOptions(
    organizationUuid: string,
    options?: RequestOptions
  ): Promise<VariantOptionsResponse[]>;
  getAllProductsV2(
    organizationUuid: string,
    params?: { sort?: boolean },
    options?: RequestOptions
  ): Promise<ProductResponse[]>;
  countAllProducts(
    organizationUuid: string,
    options?: RequestOptions
  ): Promise<ProductCountResponse[]>;
  updateProduct(
    organizationUuid: string,
    productUuid: string,
    body: FullProductUpdateRequest,
    params?: { ifMatch?: string },
    options?: RequestOptions
  ): Promise<void>;
  deleteProduct(
    organizationUuid: string,
    productUuid: string,
    options?: RequestOptions
  ): Promise<void>;
  getProduct(
    organizationUuid: string,
    productUuid: string,
    params?: { ifNoneMatch?: string },
    options?: RequestOptions
  ): Promise<ProductResponse>;
  getTaxRates(options?: RequestOptions): Promise<TaxRatesResponse[]>;
  createTaxRates(
    body: TaxRatesCreateRequest,
    options?: RequestOptions
  ): Promise<TaxRatesResponse>;
  getProductCountForAllTaxes(options?: RequestOptions): Promise<TaxRateProductCountResponse>;
  getTaxSettings(options?: RequestOptions): Promise<TaxSettingsResponse>;
  setTaxationMode(
    body: TaxSettingsUpdateRequest,
    options?: RequestOptions
  ): Promise<TaxSettingsResponse>;
  deleteTaxRate(taxRateUuid: string, options?: RequestOptions): Promise<void>;
  getTaxRate(taxRateUuid: string, options?: RequestOptions): Promise<TaxRate>;
  updateTaxRate(
    taxRateUuid: string,
    body: TaxRateUpdateRequest,
    options?: RequestOptions
  ): Promise<TaxRate>;
}

/**
 * Typed client for the Zettle Product Library API.
 *
 * Every operation method is installed from {@link ROUTES} in the constructor
 * and typed by {@link ProductLibraryOperations}.
 *
 * @example
 * const client = new ProductLibraryClient({ accessToken: "..." });
 * const products = await client.getAllProductsInPos("00000000-0000-0000-0000-000000000000");
 */
export class ProductLibraryClient implements ProductLibraryOperations {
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
    const self = this;
    for (const route of ROUTES) {
      const { method, path, operationId, flags } = parseRoute(route);
      const names = pathParamNames(path);
      const call = async (...args: unknown[]): Promise<unknown> => {
        const pathParams: Record<string, PathValue> = {};
        names.forEach((name, index) => {
          pathParams[name] = args[index] as PathValue;
        });
        let next = names.length;
        const init: SendInit = { pathParams };
        if (flags.includes("b")) init.body = args[next++];
        if (flags.includes("q")) init.query = args[next++] as QueryParams;
        if (flags.includes("h")) init.headers = headerNames(args[next++]);
        if (flags.includes("u")) {
          const uuids = (args[next++] ?? []) as readonly string[];
          if (uuids.length === 0) {
            throw new Error("At least one product UUID is required");
          }
          init.query = { uuid: uuids };
        }
        init.signal = ((args[next] ?? {}) as RequestOptions).signal;
        return self.send(method, path, init);
      };
      const name = operationId.charAt(0).toLowerCase() + operationId.slice(1);
      (this as unknown as Record<string, unknown>)[name] = call;
    }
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
    const prefix = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${prefix}${relative}`);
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

  private async send(method: string, path: string, init: SendInit): Promise<unknown> {
    const url = this.buildUrl(path, init.pathParams, init.query);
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
        const parsed = this.parseBody(text, response.ok);

        if (response.ok) {
          return parsed;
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

  private parseBody(text: string, ok: boolean): unknown {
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

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Merges the typed operation signatures onto the client class. */
export interface ProductLibraryClient extends ProductLibraryOperations {}

/** Convenience factory mirroring `new ProductLibraryClient(options)`. */
export function createClient(options: ClientOptions = {}): ProductLibraryClient {
  return new ProductLibraryClient(options);
}
