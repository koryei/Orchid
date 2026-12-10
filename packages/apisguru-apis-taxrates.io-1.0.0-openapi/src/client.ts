/**
 * Zero-dependency TypeScript SDK for the Taxrates.io API (v1/v3 tax endpoints).
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export interface TaxRateEntry {
  Country?: string;
  Type?: string;
  data_name?: string;
  data_value?: string;
}

export interface CountryTaxRates {
  country_name?: string;
  taxes?: TaxRateEntry[];
}

export interface LocationRateEntry {
  data_name?: string;
  data_value?: string;
  product_code?: string;
  type?: string;
}

export interface LocationTaxRates {
  id?: string;
  name?: string;
  rates?: LocationRateEntry[];
  state?: string;
  zip?: string;
}

export interface ApiErrorPayload {
  code?: string;
  fields?: string;
  message?: string;
}

export interface CountryCodeParams {
  domain?: string;
  countryCode: string;
  filter?: string;
  zip?: string;
  productCodes?: string[];
  province?: string;
  date?: string;
}

export interface IpAddressParams {
  domain?: string;
  ip?: string;
  filter?: string;
  zip?: string;
  productCode?: string;
}

export interface AllRatesParams {
  domain?: string;
  filter?: string;
  cursor?: string;
  productCode?: string;
}

export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

export interface ClientOptions extends RetryOptions {
  baseUrl?: string;
  apiKey?: string;
  fetch?: typeof globalThis.fetch;
  headers?: Record<string, string>;
}

export interface RatePage<T> {
  data: T;
  nextCursor: string | null;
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
  { method: "GET", path: "/v1/tax/countrycode", operationId: "taxRatesByCountryCode" },
  { method: "GET", path: "/v1/tax/ip", operationId: "taxRatesByIpAddress" },
  { method: "GET", path: "/v3/tax/rates", operationId: "allTaxRates" },
];

const DEFAULT_BASE_URL = "https://api.taxrates.io/api";

function assertNoTraversal(raw: string): void {
  for (const segment of raw.split(/[\\/]/)) {
    const bare = segment.split(/[?#]/)[0] ?? "";
    let decoded = bare;
    try {
      decoded = decodeURIComponent(bare);
    } catch {
      decoded = bare;
    }
    if (decoded === ".." || decoded === ".") {
      throw new Error("Path traversal segment rejected");
    }
  }
}

function buildUrl(baseUrl: string, path: string, query: Record<string, string | undefined>): string {
  assertNoTraversal(`${baseUrl}${path}`);
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const basePath = base.pathname.replace(/\/+$/, "");
  const rel = path.startsWith("/") ? path : `/${path}`;
  const segments = `${basePath}${rel}`.split("/").filter((part) => part.length > 0);
  const url = new URL(`${base.origin}/${segments.join("/")}`);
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

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isRetryableStatus(status: number): boolean {
  return status === 429 || status === 502 || status === 503 || status === 504;
}

interface RawResponse<T> {
  data: T;
  headers: Headers;
}

export class TaxratesClient {
  private readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  private buildHeaders(): Headers {
    const headers = new Headers({ Accept: "application/json" });
    if (this.apiKey) {
      headers.set("Authorization", sanitizeHeaderValue(`Apikey ${this.apiKey}`));
    }
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, sanitizeHeaderValue(value));
    }
    return headers;
  }

  private async send<T>(url: string): Promise<RawResponse<T>> {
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
          return { data: parsed as T, headers: response.headers };
        }
        if (isRetryableStatus(response.status) && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const wait = retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : this.baseDelayMs * (attempt + 1);
          await delay(wait);
          continue;
        }
        throw new ApiError(`HTTP ${response.status}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (error instanceof ApiError && !isRetryableStatus(error.status)) {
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

  private async get<T>(path: string, query: Record<string, string | undefined>): Promise<RawResponse<T>> {
    return this.send<T>(buildUrl(this.baseUrl, path, query));
  }

  /** Tax rates for every region of a country, discovered from its alpha-2 country code (GET /v1/tax/countrycode). */
  async taxRatesByCountryCode(params: CountryCodeParams): Promise<CountryTaxRates> {
    if (!params.countryCode) {
      throw new Error("countryCode is required");
    }
    const productCodes =
      params.productCodes && params.productCodes.length > 0 ? params.productCodes.join(",") : undefined;
    const res = await this.get<CountryTaxRates>("/v1/tax/countrycode", {
      domain: params.domain,
      country_code: params.countryCode,
      filter: params.filter,
      zip: params.zip,
      "product_codes[]": productCodes,
      province: params.province,
      date: params.date,
    });
    return res.data;
  }

  /** Tax rates for the country behind an IP address, or behind the caller's own address (GET /v1/tax/ip). */
  async taxRatesByIpAddress(params: IpAddressParams = {}): Promise<CountryTaxRates[]> {
    const res = await this.get<CountryTaxRates[]>("/v1/tax/ip", {
      domain: params.domain,
      ip: params.ip,
      filter: params.filter,
      zip: params.zip,
      product_code: params.productCode,
    });
    return res.data;
  }

  /** Every tax rate configured on the account, following one page of the cursor API (GET /v3/tax/rates). */
  async allTaxRatesPage(params: AllRatesParams = {}): Promise<RatePage<LocationTaxRates[]>> {
    const res = await this.get<LocationTaxRates[]>("/v3/tax/rates", {
      domain: params.domain,
      filter: params.filter,
      cursor: params.cursor,
      Product_code: params.productCode,
    });
    return { data: res.data, nextCursor: res.headers.get("X-Cursor-Next") };
  }

  /** Every tax rate configured on the account (GET /v3/tax/rates). */
  async allTaxRates(params: AllRatesParams = {}): Promise<LocationTaxRates[]> {
    const page = await this.allTaxRatesPage(params);
    return page.data;
  }
}

export function createClient(options: ClientOptions = {}): TaxratesClient {
  return new TaxratesClient(options);
}
