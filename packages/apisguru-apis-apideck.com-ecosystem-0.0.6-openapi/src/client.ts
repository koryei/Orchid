/**
 * Zero-dependency TypeScript SDK for the Apideck Ecosystem API
 * (`apisguru-apis-apideck.com-ecosystem-0.0.6-openapi`).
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
  { method: "GET", path: "/ecosystems/{ecosystem_id}", operationId: "ecosystemsOne" },
  { method: "GET", path: "/ecosystems/{ecosystem_id}/categories", operationId: "categoriesAll" },
  { method: "GET", path: "/ecosystems/{ecosystem_id}/categories/{id}", operationId: "categoriesOne" },
  { method: "GET", path: "/ecosystems/{ecosystem_id}/categories/{id}/listings", operationId: "categoryListingsAll" },
  { method: "GET", path: "/ecosystems/{ecosystem_id}/collections", operationId: "collectionsAll" },
  { method: "GET", path: "/ecosystems/{ecosystem_id}/collections/{id}", operationId: "collectionsOne" },
  { method: "GET", path: "/ecosystems/{ecosystem_id}/collections/{id}/listings", operationId: "collectionListingsAll" },
  { method: "GET", path: "/ecosystems/{ecosystem_id}/listings", operationId: "listingsAll" },
  { method: "GET", path: "/ecosystems/{ecosystem_id}/listings/{id}", operationId: "listingsOne" },
  { method: "GET", path: "/ecosystems/{ecosystem_id}/products", operationId: "productsAll" },
  { method: "GET", path: "/ecosystems/{ecosystem_id}/products/{id}", operationId: "productsOne" },
  { method: "GET", path: "/ecosystems/{ecosystem_id}/products/{id}/listings", operationId: "productListingsAll" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** A JSON object value as returned by the API. */
export type JsonObject = Record<string, unknown>;

/** Pagination cursors returned alongside list responses. */
export interface MetaCursors {
  readonly current?: string | null;
  readonly next?: string | null;
  readonly previous?: string | null;
}

/** Response metadata. */
export interface Meta {
  readonly cursors?: MetaCursors;
  readonly items_on_page?: number;
}

/** Navigation links for the current page. */
export interface Links {
  readonly current: string;
  readonly next?: string;
  readonly previous?: string;
}

/** Envelope shared by every Apideck Ecosystem response. */
export interface ApiResponse<T> {
  readonly status_code: number;
  readonly status: string;
  readonly data: T;
  readonly meta?: Meta;
  readonly links?: Links;
}

/** A stored file reference (logo, banner, screenshot). */
export interface FileRef {
  readonly id?: string;
  readonly url: string;
  readonly content_type?: string;
  readonly type?: "LOGO" | "BANNER" | "SCREENSHOT";
  readonly created_at?: string;
  readonly updated_at?: string;
}

/** A translated string override. */
export interface Translation {
  readonly key: string;
  readonly locale: string;
  readonly value?: string;
}

/** Ecosystem (storefront) configuration. */
export interface Ecosystem {
  readonly id?: string;
  readonly name: string;
  readonly slug: string;
  readonly is_published: boolean;
  readonly about?: string;
  readonly website?: string;
  readonly custom_domain?: string;
  readonly primary_color?: string;
  readonly total_published_listings?: number;
  readonly created_at?: string;
  readonly updated_at?: string;
}

/** A category grouping listings inside an ecosystem. */
export interface Category {
  readonly id?: string;
  readonly name: string;
  readonly slug: string;
  readonly description?: string;
  readonly count?: number;
  readonly logo?: FileRef;
  readonly translations?: readonly Translation[] | null;
  readonly created_at?: string;
  readonly updated_at?: string;
}

/** A curated collection of listings. */
export interface Collection {
  readonly id?: string;
  readonly name: string;
  readonly slug: string;
  readonly visible: boolean;
  readonly description?: string;
  readonly count?: number;
  readonly sequence?: number;
  readonly logo?: FileRef;
  readonly translations?: readonly Translation[] | null;
}

/** An integration listing published in an ecosystem. */
export interface Listing {
  readonly id?: string;
  readonly name: string;
  readonly slug: string;
  readonly description?: string;
  readonly tag_line?: string;
  readonly external_id?: string;
  readonly published?: boolean;
  readonly upcoming?: boolean;
  readonly logo?: FileRef;
  readonly categories?: readonly Category[];
  readonly collections?: readonly Collection[];
  readonly products?: readonly Product[];
  readonly translations?: readonly Translation[] | null;
  readonly created_at?: string;
  readonly updated_at?: string;
}

/** A product attached to listings. */
export interface Product {
  readonly id?: string;
  readonly name: string;
  readonly slug: string;
  readonly visible: boolean;
  readonly description?: string;
  readonly count?: number;
  readonly sequence?: number;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the Apideck developer ecosystem host. */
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

/** Pagination parameters accepted by every list endpoint. */
export interface ListParams {
  cursor?: string | null;
  limit?: number;
}

/** Parameters accepted by the listings endpoint. */
export interface ListingParams extends ListParams {
  external_id?: string;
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

/** Internal request description shared by every SDK method. */
interface RequestConfig {
  method: string;
  path: string;
  pathParams?: Record<string, string>;
  query?: Record<string, QueryValue>;
  options?: RequestOptions;
}

const DEFAULT_BASE_URL = "https://developers.apideck.com";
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

function fillPath(template: string, params: Record<string, string> | undefined): string {
  if (!params) {
    return template;
  }
  return template.replace(/\{([^}]+)\}/g, (match, key: string) => {
    const value = params[key];
    return value === undefined ? match : encodeURIComponent(value);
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
 * Typed client for the Apideck Ecosystem API.
 *
 * @example
 * const client = new OrchidClient();
 * const ecosystem = await client.getEcosystem("main");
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
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, pathParams?: Record<string, string>, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const resolved = fillPath(path, pathParams);
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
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

  /** `GET /ecosystems/{ecosystem_id}` — get one ecosystem. */
  getEcosystem(ecosystemId: string, options: RequestOptions = {}): Promise<ApiResponse<Ecosystem>> {
    return this.send<ApiResponse<Ecosystem>>({
      method: "GET",
      path: "/ecosystems/{ecosystem_id}",
      pathParams: { ecosystem_id: ecosystemId },
      options,
    });
  }

  /** `GET /ecosystems/{ecosystem_id}/categories` — list categories. */
  listCategories(
    ecosystemId: string,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<ApiResponse<Category[]>> {
    return this.send<ApiResponse<Category[]>>({
      method: "GET",
      path: "/ecosystems/{ecosystem_id}/categories",
      pathParams: { ecosystem_id: ecosystemId },
      query: { cursor: params.cursor, limit: params.limit },
      options,
    });
  }

  /** `GET /ecosystems/{ecosystem_id}/categories/{id}` — get one category. */
  getCategory(ecosystemId: string, id: string, options: RequestOptions = {}): Promise<ApiResponse<Category>> {
    return this.send<ApiResponse<Category>>({
      method: "GET",
      path: "/ecosystems/{ecosystem_id}/categories/{id}",
      pathParams: { ecosystem_id: ecosystemId, id },
      options,
    });
  }

  /** `GET /ecosystems/{ecosystem_id}/categories/{id}/listings` — listings of a category. */
  listCategoryListings(
    ecosystemId: string,
    id: string,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<ApiResponse<Listing[]>> {
    return this.send<ApiResponse<Listing[]>>({
      method: "GET",
      path: "/ecosystems/{ecosystem_id}/categories/{id}/listings",
      pathParams: { ecosystem_id: ecosystemId, id },
      query: { cursor: params.cursor, limit: params.limit },
      options,
    });
  }

  /** `GET /ecosystems/{ecosystem_id}/collections` — list collections. */
  listCollections(
    ecosystemId: string,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<ApiResponse<Collection[]>> {
    return this.send<ApiResponse<Collection[]>>({
      method: "GET",
      path: "/ecosystems/{ecosystem_id}/collections",
      pathParams: { ecosystem_id: ecosystemId },
      query: { cursor: params.cursor, limit: params.limit },
      options,
    });
  }

  /** `GET /ecosystems/{ecosystem_id}/collections/{id}` — get one collection. */
  getCollection(ecosystemId: string, id: string, options: RequestOptions = {}): Promise<ApiResponse<Collection>> {
    return this.send<ApiResponse<Collection>>({
      method: "GET",
      path: "/ecosystems/{ecosystem_id}/collections/{id}",
      pathParams: { ecosystem_id: ecosystemId, id },
      options,
    });
  }

  /** `GET /ecosystems/{ecosystem_id}/collections/{id}/listings` — listings of a collection. */
  listCollectionListings(
    ecosystemId: string,
    id: string,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<ApiResponse<Listing[]>> {
    return this.send<ApiResponse<Listing[]>>({
      method: "GET",
      path: "/ecosystems/{ecosystem_id}/collections/{id}/listings",
      pathParams: { ecosystem_id: ecosystemId, id },
      query: { cursor: params.cursor, limit: params.limit },
      options,
    });
  }

  /** `GET /ecosystems/{ecosystem_id}/listings` — list listings. */
  listListings(
    ecosystemId: string,
    params: ListingParams = {},
    options: RequestOptions = {}
  ): Promise<ApiResponse<Listing[]>> {
    return this.send<ApiResponse<Listing[]>>({
      method: "GET",
      path: "/ecosystems/{ecosystem_id}/listings",
      pathParams: { ecosystem_id: ecosystemId },
      query: { cursor: params.cursor, limit: params.limit, external_id: params.external_id },
      options,
    });
  }

  /** `GET /ecosystems/{ecosystem_id}/listings/{id}` — get one listing. */
  getListing(ecosystemId: string, id: string, options: RequestOptions = {}): Promise<ApiResponse<Listing>> {
    return this.send<ApiResponse<Listing>>({
      method: "GET",
      path: "/ecosystems/{ecosystem_id}/listings/{id}",
      pathParams: { ecosystem_id: ecosystemId, id },
      options,
    });
  }

  /** `GET /ecosystems/{ecosystem_id}/products` — list products. */
  listProducts(ecosystemId: string, options: RequestOptions = {}): Promise<ApiResponse<Product[]>> {
    return this.send<ApiResponse<Product[]>>({
      method: "GET",
      path: "/ecosystems/{ecosystem_id}/products",
      pathParams: { ecosystem_id: ecosystemId },
      options,
    });
  }

  /** `GET /ecosystems/{ecosystem_id}/products/{id}` — get one product. */
  getProduct(ecosystemId: string, id: string, options: RequestOptions = {}): Promise<ApiResponse<Product>> {
    return this.send<ApiResponse<Product>>({
      method: "GET",
      path: "/ecosystems/{ecosystem_id}/products/{id}",
      pathParams: { ecosystem_id: ecosystemId, id },
      options,
    });
  }

  /** `GET /ecosystems/{ecosystem_id}/products/{id}/listings` — listings of a product. */
  listProductListings(
    ecosystemId: string,
    id: string,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<ApiResponse<Listing[]>> {
    return this.send<ApiResponse<Listing[]>>({
      method: "GET",
      path: "/ecosystems/{ecosystem_id}/products/{id}/listings",
      pathParams: { ecosystem_id: ecosystemId, id },
      query: { cursor: params.cursor, limit: params.limit },
      options,
    });
  }

  private async send<T>(cfg: RequestConfig): Promise<T> {
    const url = this.buildUrl(cfg.path, cfg.pathParams, cfg.query);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      cfg.options?.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");

        const response = await this.fetchFn(url, {
          method: cfg.method,
          headers,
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
        throw new ApiError(`HTTP ${response.status} for ${cfg.method} ${cfg.path}`, response.status, parsed);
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
        cfg.options?.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${cfg.method} ${cfg.path}`);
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
