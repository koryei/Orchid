/**
 * Zero-dependency TypeScript SDK for the EAN-Search.org API
 * (`apisguru-apis-ean-search.org-1.50.0-swagger`).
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
  { method: "GET", path: "/barcode-image", operationId: "barcode-image" },
  { method: "GET", path: "/barcode-lookup", operationId: "barcode-lookup" },
  { method: "GET", path: "/barcode-prefix-search", operationId: "barcode-prefix-search" },
  { method: "GET", path: "/category-search", operationId: "category-search" },
  { method: "GET", path: "/issuing-country", operationId: "issuing-country" },
  { method: "GET", path: "/product-search", operationId: "product-search" },
  { method: "GET", path: "/verify-checksum", operationId: "verify-checksum" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Requested output encoding; `json` is the default. */
export type OutputFormat = "json" | "xml";

/** Barcode image returned by the barcode-image operation. */
export interface Barcode {
  readonly ean: string;
  /** base64 encoded PNG image */
  readonly barcode: string;
}

/** Issuing country of an EAN code. */
export interface IssuingCountry {
  readonly ean: string;
  /** ISO 3166 Alpha-2 */
  readonly issuingCountry: string;
}

/** A product record from the EAN database. */
export interface Product {
  readonly categoryId?: string;
  readonly categoryName?: string;
  readonly ean: string;
  /** ISO 3166 Alpha-2 */
  readonly issuingCountry: string;
  readonly name: string;
}

/** Checksum verification result for an EAN code. */
export interface VerifyChecksum {
  readonly ean: string;
  readonly valid: "0" | "1";
}

/** Fields shared by every operation of the API. */
export interface CommonParams {
  /** Output format; when `xml` the payload is returned as raw XML text. */
  format?: OutputFormat;
}

/** Parameters of {@link EanSearchClient.barcodeImage}. */
export interface BarcodeImageParams extends CommonParams {
  /** EAN code to search for */
  ean: number;
  /** Image width in pixels (default 102) */
  width?: number;
  /** Image height in pixels (default 50) */
  height?: number;
}

/** Parameters of {@link EanSearchClient.barcodeLookup}. */
export interface BarcodeLookupParams extends CommonParams {
  /** EAN code to search for */
  ean: number;
  /** Preferred language for the product name (default 1) */
  language?: number;
}

/** Parameters of {@link EanSearchClient.barcodePrefixSearch}. */
export interface BarcodePrefixSearchParams extends CommonParams {
  /** Barcode prefix to search for, at least 4 digits */
  prefix: string;
  /** Preferred language for the product name (default 1) */
  language?: number;
  /** Result page (default 0) */
  page?: number;
}

/** Parameters of {@link EanSearchClient.categorySearch}. */
export interface CategorySearchParams extends CommonParams {
  /** Category number */
  category: number;
  /** Name or keywords to search for */
  name?: string;
  /** Preferred language (default 99, any language) */
  language?: number;
  /** Result page (default 0) */
  page?: number;
}

/** Parameters of {@link EanSearchClient.issuingCountry}. */
export interface IssuingCountryParams extends CommonParams {
  /** EAN code to search for */
  ean: number;
}

/** Parameters of {@link EanSearchClient.productSearch}. */
export interface ProductSearchParams extends CommonParams {
  /** Name or keywords to search for */
  name: string;
  /** Preferred language (default 99, any language) */
  language?: number;
  /** Result page (default 0) */
  page?: number;
}

/** Parameters of {@link EanSearchClient.verifyChecksum}. */
export interface VerifyChecksumParams extends CommonParams {
  /** EAN code to search for */
  ean: number;
}

/** Constructor options for {@link EanSearchClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** API access token sent as the `token` query parameter. */
  apiKey?: string;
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

/** Error thrown for non-2xx responses. */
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

const DEFAULT_BASE_URL = "https://api.ean-search.org";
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
      return text;
    }
    throw new ApiError("Malformed JSON error response", 500, text);
  }
}

/**
 * Typed client for the EAN-Search.org API.
 *
 * @example
 * const client = new EanSearchClient({ apiKey: "my-token" });
 * const products = await client.barcodeLookup({ ean: 4000000000000 });
 */
export class EanSearchClient {
  readonly baseUrl: string;
  readonly apiKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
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
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    if (this.apiKey !== undefined && this.apiKey !== "") {
      url.searchParams.set("token", this.apiKey);
    }
    return url;
  }

  /** `GET /barcode-image` — generate a PNG barcode image. */
  async barcodeImage(params: BarcodeImageParams, options: RequestOptions = {}): Promise<Barcode[]> {
    return this.request<Barcode[]>(
      "/barcode-image",
      {
        op: "barcode-image",
        ean: params.ean,
        width: params.width,
        height: params.height,
        format: params.format,
      },
      options
    );
  }

  /** `GET /barcode-lookup` — look up an EAN. */
  async barcodeLookup(params: BarcodeLookupParams, options: RequestOptions = {}): Promise<Product[]> {
    return this.request<Product[]>(
      "/barcode-lookup",
      { op: "barcode-lookup", ean: params.ean, language: params.language, format: params.format },
      options
    );
  }

  /** `GET /barcode-prefix-search` — all barcodes with the same beginning. */
  async barcodePrefixSearch(
    params: BarcodePrefixSearchParams,
    options: RequestOptions = {}
  ): Promise<Product[]> {
    return this.request<Product[]>(
      "/barcode-prefix-search",
      {
        op: "barcode-prefix-search",
        prefix: params.prefix,
        language: params.language,
        page: params.page,
        format: params.format,
      },
      options
    );
  }

  /** `GET /category-search` — products from a certain category. */
  async categorySearch(params: CategorySearchParams, options: RequestOptions = {}): Promise<Product[]> {
    return this.request<Product[]>(
      "/category-search",
      {
        op: "category-search",
        category: params.category,
        name: params.name,
        language: params.language,
        page: params.page,
        format: params.format,
      },
      options
    );
  }

  /** `GET /issuing-country` — issuing country of a barcode. */
  async issuingCountry(
    params: IssuingCountryParams,
    options: RequestOptions = {}
  ): Promise<IssuingCountry[]> {
    return this.request<IssuingCountry[]>(
      "/issuing-country",
      { op: "issuing-country", ean: params.ean, format: params.format },
      options
    );
  }

  /** `GET /product-search` — search by product name. */
  async productSearch(params: ProductSearchParams, options: RequestOptions = {}): Promise<Product[]> {
    return this.request<Product[]>(
      "/product-search",
      {
        op: "product-search",
        name: params.name,
        language: params.language,
        page: params.page,
        format: params.format,
      },
      options
    );
  }

  /** `GET /verify-checksum` — verify the checksum of an EAN code. */
  async verifyChecksum(
    params: VerifyChecksumParams,
    options: RequestOptions = {}
  ): Promise<VerifyChecksum[]> {
    return this.request<VerifyChecksum[]>(
      "/verify-checksum",
      { op: "verify-checksum", ean: params.ean, format: params.format },
      options
    );
  }

  private async request<T>(
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);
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

        const response = await this.fetchFn(url, { method: "GET", headers, signal: controller.signal });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for GET ${path}`, response.status, parsed);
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
    throw new Error(`Request failed: GET ${path}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new EanSearchClient(options)`. */
export function createClient(options: ClientOptions = {}): EanSearchClient {
  return new EanSearchClient(options);
}
