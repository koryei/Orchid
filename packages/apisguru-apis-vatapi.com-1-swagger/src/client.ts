/**
 * Zero-dependency TypeScript SDK for the VAT API (`apisguru-apis-vatapi.com-1-swagger`).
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
  { method: "GET", path: "/country-code-check", operationId: "country_code_check" },
  { method: "GET", path: "/currency-conversion", operationId: "currency_conversion" },
  { method: "POST", path: "/invoice", operationId: "create_invoice" },
  { method: "DELETE", path: "/invoice/{id}", operationId: "invoice_delete" },
  { method: "GET", path: "/invoice/{id}", operationId: "get_invoice" },
  { method: "PUT", path: "/invoice/{id}", operationId: "invoice_update" },
  { method: "GET", path: "/ip-check", operationId: "ip_check" },
  { method: "GET", path: "/usage-check", operationId: "api_usage" },
  { method: "GET", path: "/vat-number-check", operationId: "vat_number_validate" },
  { method: "GET", path: "/vat-price", operationId: "convert_price" },
  { method: "GET", path: "/vat-rates", operationId: "vat_rates" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** API key sent in the `apikey` header (the scheme of the OpenAPI document). */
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

/** Per-call options shared by every operation. */
export interface RequestOptions {
  signal?: AbortSignal;
  /** Sent as the `Response-Type` header; `"XML"` requests an XML payload. */
  responseType?: string;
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

/** A single EU VAT rate band. */
export interface CountryRate {
  readonly applies_to?: string;
  readonly value: number;
}

/** The rate bands of one country. */
export interface CountryRates {
  readonly parking: CountryRate;
  readonly reduced: CountryRate;
  readonly reduced_alt: CountryRate;
  readonly standard: { readonly value: number };
  readonly super_reduced: CountryRate;
}

/** Payload of `GET /country-code-check`. */
export interface CountryCodeCheck {
  readonly country: string;
  readonly country_code: string;
  readonly rates: CountryRates;
  readonly status: number;
  readonly vat_applies: string;
}

/** Payload of `GET /ip-check`. */
export interface IpCheck {
  readonly country: string;
  readonly country_code: string;
  readonly rates: CountryRates;
  readonly status: number;
  readonly vat_applies: string;
}

/** Payload of `GET /currency-conversion`. */
export interface CurrencyConversion {
  readonly amount_from?: string;
  readonly amount_to?: string;
  readonly currency_from: string;
  readonly currency_to: number;
  readonly rate: string;
  readonly status: number;
}

/** Payload of `GET /usage-check`. */
export interface ApiUsage {
  readonly requests_remaining: number;
  readonly requests_used: number;
  readonly status: number;
}

/** Payload of `GET /vat-price`. */
export interface ConvertPrice {
  readonly country_code: string;
  readonly country_rate: string;
  readonly price_excl_vat: number;
  readonly price_incl_vat: number;
  readonly rate: number;
  readonly status: number;
  readonly vat: number;
}

/** One line item of an invoice. */
export interface InvoiceItem {
  readonly description: string;
  readonly price_each: number;
  readonly quantity: number;
  readonly vat_rate: number;
}

/** Body of `POST /invoice`. */
export interface InvoiceData {
  readonly business_address: string;
  readonly business_name: string;
  readonly conversion_rate?: number;
  readonly currency_code: string;
  readonly currency_code_conversion?: string;
  readonly customer_address?: string;
  readonly customer_name?: string;
  readonly customer_vat_number?: string;
  readonly date?: string;
  readonly discount_rate?: string;
  readonly items: readonly InvoiceItem[];
  readonly notes?: string;
  readonly price_type?: string;
  readonly tax_point?: string;
  readonly type: string;
  readonly vat_number: string;
  readonly zero_rated?: string;
}

/** Stored invoice representation returned by the API. */
export interface InvoiceArray {
  readonly business_address: string;
  readonly business_name: string;
  readonly conversion_rate?: number;
  readonly currency_code: string;
  readonly currency_code_conversion?: string;
  readonly customer_address?: string;
  readonly customer_name?: string;
  readonly customer_vat_number?: string;
  readonly date: string;
  readonly discount_rate?: number;
  readonly discount_total: number;
  readonly invoice_number: number;
  readonly invoice_url: string;
  readonly items: readonly InvoiceItem[];
  readonly logo_url?: string;
  readonly notes?: string;
  readonly subtotal: number;
  readonly tax_point: string;
  readonly total: number;
  readonly type: string;
  readonly vat_number: string;
  readonly vat_total: number;
}

/** Stored invoice plus identifier returned by `GET /invoice/{id}`. */
export interface RetrieveInvoiceArray extends InvoiceArray {
  readonly id: number;
  readonly price_type?: string;
  readonly zero_rated?: string;
}

/** Payload of `POST /invoice`. */
export interface CreateInvoice {
  readonly invoice: InvoiceArray;
  readonly status: number;
}

/** Payload of `GET /invoice/{id}`. */
export interface RetrieveInvoice {
  readonly invoice: RetrieveInvoiceArray;
  readonly status: string;
}

/** Body of `PUT /invoice/{id}`. */
export interface UpdateInvoiceArray {
  readonly business_address: string;
  readonly business_name: string;
  readonly conversion_rate?: number;
  readonly currency_code: string;
  readonly currency_code_conversion?: string;
  readonly customer_address?: string;
  readonly customer_name?: string;
  readonly customervat_number: string;
  readonly date?: string;
  readonly discount_rate?: string;
  readonly items: readonly InvoiceItem[];
  readonly logo_url?: string;
  readonly notes?: string;
  readonly tax_point?: string;
  readonly type: string;
  readonly vat_number?: string;
}

/** Payload of `PUT /invoice/{id}`. */
export interface UpdateInvoice {
  readonly invoice: RetrieveInvoiceArray;
  readonly status: string;
}

/** One country entry of `GET /vat-rates`. */
export interface VatRatesCountry {
  readonly country_code: {
    readonly country: string;
    readonly rates: CountryRates;
  };
}

/** Payload of `GET /vat-rates`. */
export interface VatRates {
  readonly countries: readonly VatRatesCountry[];
  readonly status: number;
}

/** Parameters of `GET /country-code-check`. */
export interface CountryCodeCheckParams {
  /** The 2 digit country code. */
  code: string;
}

/** Parameters of `GET /currency-conversion`. */
export interface CurrencyConversionParams {
  /** The currency code you are converting from. */
  currency_from: string;
  /** The currency code you are converting to. */
  currency_to: string;
  /** Optional amount to convert; omit for the current rate. */
  amount?: number;
}

/** Parameters of `GET /ip-check`. */
export interface IpCheckParams {
  /** The IP address to search against. */
  address: string;
}

/** Parameters of `GET /vat-number-check`. */
export interface VatNumberCheckParams {
  /** The VAT number to validate. */
  vatid: string;
}

/** Parameters of `GET /vat-price`. */
export interface VatPriceParams {
  /** The 2 digit country code. */
  code: string;
  /** The VAT rate to use, defaults to `standard`. */
  country_rate?: string;
  /** The price to convert. */
  price: number;
  /** `incl` when the price already includes VAT, otherwise `excl`. */
  type?: string;
}

/** Parameters carrying an invoice identifier in the path. */
export interface InvoiceIdParams {
  /** The invoice id. */
  id: number;
}

const DEFAULT_BASE_URL = "https://vatapi.com/v1";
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

function fillPath(template: string, params: Readonly<Record<string, string | number>>): string {
  return template.replace(/\{([^}]+)\}/g, (match, key: string) => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeURIComponent(String(value));
  });
}

/**
 * Typed client for the VAT API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.VAT_API_KEY });
 * const rates = await client.vatRates();
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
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
    return url;
  }

  /** `GET /country-code-check` — VAT rates for a 2 digit country code. */
  countryCodeCheck(params: CountryCodeCheckParams, options: RequestOptions = {}): Promise<CountryCodeCheck> {
    return this.request<CountryCodeCheck>("GET", "/country-code-check", { code: params.code }, undefined, options);
  }

  /** `GET /currency-conversion` — convert between currencies. */
  currencyConversion(
    params: CurrencyConversionParams,
    options: RequestOptions = {}
  ): Promise<CurrencyConversion> {
    return this.request<CurrencyConversion>(
      "GET",
      "/currency-conversion",
      { currency_from: params.currency_from, currency_to: params.currency_to, amount: params.amount },
      undefined,
      options
    );
  }

  /** `POST /invoice` — create a VAT invoice. */
  createInvoice(body: InvoiceData, options: RequestOptions = {}): Promise<CreateInvoice> {
    return this.request<CreateInvoice>("POST", "/invoice", undefined, body, options);
  }

  /** `GET /invoice/{id}` — retrieve an invoice. */
  getInvoice(params: InvoiceIdParams, options: RequestOptions = {}): Promise<RetrieveInvoice> {
    return this.request<RetrieveInvoice>(
      "GET",
      fillPath("/invoice/{id}", { id: params.id }),
      undefined,
      undefined,
      options
    );
  }

  /** `PUT /invoice/{id}` — update an existing invoice. */
  updateInvoice(
    params: InvoiceIdParams,
    body: UpdateInvoiceArray,
    options: RequestOptions = {}
  ): Promise<UpdateInvoice> {
    return this.request<UpdateInvoice>(
      "PUT",
      fillPath("/invoice/{id}", { id: params.id }),
      undefined,
      body,
      options
    );
  }

  /** `DELETE /invoice/{id}` — delete an invoice. */
  async deleteInvoice(params: InvoiceIdParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("DELETE", fillPath("/invoice/{id}", { id: params.id }), undefined, undefined, options);
  }

  /** `GET /ip-check` — VAT rates for an IP address. */
  ipCheck(params: IpCheckParams, options: RequestOptions = {}): Promise<IpCheck> {
    return this.request<IpCheck>("GET", "/ip-check", { address: params.address }, undefined, options);
  }

  /** `GET /usage-check` — requests remaining on the current plan. */
  usageCheck(options: RequestOptions = {}): Promise<ApiUsage> {
    return this.request<ApiUsage>("GET", "/usage-check", undefined, undefined, options);
  }

  /** `GET /vat-number-check` — validate a VAT number. */
  validateVatNumber(params: VatNumberCheckParams, options: RequestOptions = {}): Promise<unknown> {
    return this.request<unknown>("GET", "/vat-number-check", { vatid: params.vatid }, undefined, options);
  }

  /** `GET /vat-price` — convert a price to or from a VAT price. */
  convertPrice(params: VatPriceParams, options: RequestOptions = {}): Promise<ConvertPrice> {
    return this.request<ConvertPrice>(
      "GET",
      "/vat-price",
      { code: params.code, country_rate: params.country_rate, price: params.price, type: params.type },
      undefined,
      options
    );
  }

  /** `GET /vat-rates` — all current EU VAT rates. */
  vatRates(options: RequestOptions = {}): Promise<VatRates> {
    return this.request<VatRates>("GET", "/vat-rates", undefined, undefined, options);
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue> | undefined,
    body: unknown,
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
        if (this.apiKey !== undefined) {
          headers.set("apikey", sanitizeHeaderValue(this.apiKey));
        }
        if (options.responseType !== undefined) {
          headers.set("Response-Type", sanitizeHeaderValue(options.responseType));
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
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
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
