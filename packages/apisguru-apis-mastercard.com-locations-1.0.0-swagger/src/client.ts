/**
 * Zero-dependency TypeScript SDK for the MasterCard Locations API
 * (`apisguru-apis-mastercard.com-locations-1.0.0-swagger`).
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
  { method: "GET", path: "/atms/v1/atm", operationId: "getAtmLocations" },
  { method: "GET", path: "/atms/v1/country", operationId: "getAtmCountries" },
  { method: "GET", path: "/atms/v1/countrysubdivision", operationId: "getAtmCountrySubdivisions" },
  { method: "GET", path: "/merchants/v1/category", operationId: "getMerchantCategories" },
  { method: "GET", path: "/merchants/v1/country", operationId: "getMerchantCountries" },
  {
    method: "GET",
    path: "/merchants/v1/countrysubdivision",
    operationId: "getMerchantCountrySubdivisions",
  },
  { method: "GET", path: "/merchants/v1/merchant", operationId: "getMerchantLocations" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Named country reference returned by the location resources. */
export interface Country {
  readonly Name?: string;
  readonly Code?: string;
  readonly Geocoding?: boolean | string;
}

/** Named state or province reference. */
export interface CountrySubdivision {
  readonly Name?: string;
  readonly Code?: string;
}

/** Postal address of a location. */
export interface Address {
  readonly Line1?: string;
  readonly Line2?: string;
  readonly City?: string;
  readonly PostalCode?: string;
  readonly CountrySubdivision?: CountrySubdivision;
  readonly Country?: Country;
}

/** Geographic point of a location. */
export interface Point {
  readonly Latitude?: number | string;
  readonly Longitude?: number | string;
}

/** Shared location block used by both ATM and merchant records. */
export interface Location {
  readonly Name?: string;
  readonly Distance?: number | string;
  readonly DistanceUnit?: string;
  readonly Address?: Address;
  readonly Point?: Point;
  readonly LocationType?: { readonly Type?: string; readonly AirportCode?: string };
}

/** A single ATM record. */
export interface Atm {
  readonly Location?: Location;
  readonly HandicapAccessible?: string;
  readonly Camera?: string;
  readonly Availability?: string;
  readonly AccessFees?: string;
  readonly Owner?: string;
  readonly SharedDeposit?: string;
  readonly SurchargeFreeAlliance?: string;
  readonly SurchargeFreeAllianceNetwork?: string;
  readonly Sponsor?: string;
  readonly SupportEMV?: number;
  readonly InternationalMaestroAccepted?: number;
}

/** Paged ATM payload. */
export interface AtmsPage {
  readonly PageOffset?: string;
  readonly TotalCount?: number;
  readonly Atm?: readonly Atm[];
}

/** Response of `GET /atms/v1/atm`. */
export interface AtmsResponse {
  readonly Atms?: AtmsPage;
}

/** Response of the country resources. */
export interface CountriesResponse {
  readonly Countries?: { readonly Country?: readonly Country[] };
}

/** Response of the country subdivision resources. */
export interface CountrySubdivisionResponse {
  readonly CountrySubdivisions?: { readonly CountrySubdivision?: readonly CountrySubdivision[] };
}

/** Response of `GET /merchants/v1/category`. */
export interface CategoriesResponse {
  readonly Categories?: { readonly Category?: readonly string[] };
}

/** A single merchant record. */
export interface Merchant {
  readonly Id?: string;
  readonly Name?: string;
  readonly Category?: string;
  readonly MerchantOfferId?: string;
  readonly PhoneNumber?: string;
  readonly WebsiteUrl?: string;
  readonly Location?: Location;
  readonly Acceptance?: { readonly PayPass?: Readonly<Record<string, boolean>> };
  readonly Features?: { readonly Cashback?: { readonly MaximumAmount?: number } };
  readonly Products?: { readonly PrepaidTravelcard?: boolean };
  readonly Topup?: { readonly rePower?: Readonly<Record<string, boolean>> };
}

/** Paged merchant payload. */
export interface MerchantsPage {
  readonly PageOffset?: string;
  readonly TotalCount?: number;
  readonly Merchant?: readonly Merchant[];
}

/** Response of `GET /merchants/v1/merchant`. */
export interface MerchantsResponse {
  readonly Merchants?: MerchantsPage;
}

/** Error payload returned by the API for unexpected failures. */
export interface ErrorResponse {
  readonly Errors?: {
    readonly Error?: readonly { readonly ReasonCode?: string; readonly Source?: string }[];
  };
}

/** Address and radius filters shared by the ATM search. */
export interface AtmSearchParams {
  readonly PageOffset: number;
  readonly PageLength: number;
  readonly AddressLine1?: string;
  readonly AddressLine2?: string;
  readonly City?: string;
  readonly CountrySubdivision?: string;
  readonly PostalCode?: string;
  readonly Country?: string;
  readonly Latitude?: number;
  readonly Longitude?: number;
  readonly DistanceUnit?: string;
  readonly Radius?: number;
  readonly SupportEMV?: number;
  readonly InternationalMaestroAccepted?: number;
}

/** Filters for `GET /merchants/v1/merchant`. */
export interface MerchantSearchParams {
  readonly Details: string;
  readonly PageOffset: number;
  readonly PageLength: number;
  readonly Category?: string;
  readonly AddressLine1?: string;
  readonly AddressLine2?: string;
  readonly City?: string;
  readonly CountrySubdivision?: string;
  readonly PostalCode?: string;
  readonly Country?: string;
  readonly Latitude?: number;
  readonly Longitude?: number;
  readonly DistanceUnit?: string;
  readonly Radius?: number;
  readonly OfferMerchantID?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the OpenAPI server `https://api.mastercard.com`. */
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

const DEFAULT_BASE_URL = "https://api.mastercard.com";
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

/**
 * Typed client for the MasterCard Locations API.
 *
 * @example
 * const client = new OrchidClient();
 * const countries = await client.getAtmCountries();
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
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    const origin = new URL(base).origin;
    if (url.origin !== origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /atms/v1/atm` — ATM locations matching the supplied filters. */
  async getAtmLocations(params: AtmSearchParams, options: RequestOptions = {}): Promise<AtmsResponse> {
    return this.request<AtmsResponse>("GET", "/atms/v1/atm", { ...params }, options);
  }

  /** `GET /atms/v1/country` — countries that contain ATMs. */
  async getAtmCountries(options: RequestOptions = {}): Promise<CountriesResponse> {
    return this.request<CountriesResponse>("GET", "/atms/v1/country", {}, options);
  }

  /** `GET /atms/v1/countrysubdivision` — subdivisions of a country with ATMs. */
  async getAtmCountrySubdivisions(
    country: string,
    options: RequestOptions = {}
  ): Promise<CountrySubdivisionResponse> {
    return this.request<CountrySubdivisionResponse>(
      "GET",
      "/atms/v1/countrysubdivision",
      { Country: country },
      options
    );
  }

  /** `GET /merchants/v1/category` — supported merchant categories. */
  async getMerchantCategories(options: RequestOptions = {}): Promise<CategoriesResponse> {
    return this.request<CategoriesResponse>("GET", "/merchants/v1/category", {}, options);
  }

  /** `GET /merchants/v1/country` — countries with merchants for a service type. */
  async getMerchantCountries(details: string, options: RequestOptions = {}): Promise<CountriesResponse> {
    return this.request<CountriesResponse>("GET", "/merchants/v1/country", { details }, options);
  }

  /** `GET /merchants/v1/countrysubdivision` — subdivisions for a service type and country. */
  async getMerchantCountrySubdivisions(
    details: string,
    country: string,
    options: RequestOptions = {}
  ): Promise<CountrySubdivisionResponse> {
    return this.request<CountrySubdivisionResponse>(
      "GET",
      "/merchants/v1/countrysubdivision",
      { details, country },
      options
    );
  }

  /** `GET /merchants/v1/merchant` — merchant locations matching the supplied filters. */
  async getMerchantLocations(
    params: MerchantSearchParams,
    options: RequestOptions = {}
  ): Promise<MerchantsResponse> {
    return this.request<MerchantsResponse>("GET", "/merchants/v1/merchant", { ...params }, options);
  }

  private async request<T>(
    method: string,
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

        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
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
