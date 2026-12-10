/**
 * Zero-dependency TypeScript SDK for the Mercedes-Benz Dealer API
 * (`apisguru-apis-mercedes-benz.com-dealer-1.0-swagger`).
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
  { method: "GET", path: "/countries", operationId: "countriesGET" },
  { method: "GET", path: "/dealers", operationId: "dealersGET" },
  { method: "GET", path: "/dealers/{dealerId}", operationId: "dealerGET" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** The representation of a link. */
export interface Link {
  readonly href: string;
}

/** Default navigation links. */
export interface DefaultLinks {
  readonly next?: Link;
  readonly previous?: Link;
  readonly self?: Link;
}

/** Self link of a dealer resource. */
export interface SelfLink {
  readonly self?: Link;
}

/** A country supported by the Dealer API. */
export interface Country {
  readonly countryId: string;
  readonly isoCode: string;
  readonly name: string;
}

/** Countries plus navigation links for additional results. */
export interface HalifiedCountries {
  readonly _links: DefaultLinks;
  readonly countries?: readonly Country[];
}

/** A postal address. */
export interface Address {
  readonly addressAddition?: string;
  readonly city?: string;
  readonly countryIsoCode?: string;
  readonly district?: string;
  readonly street?: string;
  readonly zipCode?: string;
}

/** A brand qualifier and name. */
export interface Brand {
  readonly code: string;
  readonly name: string;
}

/** A brand envelope. */
export interface BrandCode {
  readonly brand: Brand;
}

/** General communication channels of a dealer. */
export interface General {
  readonly email?: string;
  readonly facebook?: string;
  readonly fax?: string;
  readonly googlePlus?: string;
  readonly mobile?: string;
  readonly phone?: string;
  readonly twitter?: string;
  readonly website?: string;
}

/** Communication channels of a dealer. */
export interface CommunicationChannels {
  readonly general?: General;
}

/** Decimal degree geo coordinates. */
export interface GeoCoordinates {
  readonly latitude: number;
  readonly longitude: number;
}

/** A distance with an optional unit. */
export interface TheDistance {
  readonly unit?: "M" | "KM" | "MILE";
  readonly value: number;
}

/** A function activity classification. */
export interface ActivityOfAFunction {
  readonly code: string;
  readonly name: string;
}

/** A product group classification of a function. */
export interface ProductGroupOfAFunction {
  readonly code: string;
  readonly name: string;
}

/** One function performed at a dealer location. */
export interface DealerFunction {
  readonly activity: ActivityOfAFunction;
  readonly brand: Brand;
  readonly productGroup: ProductGroupOfAFunction;
}

/** A time period of opening hours. */
export interface Periods {
  readonly from: string;
  readonly until: string;
}

/** Opening status and periods for one weekday. */
export interface WeekdayInfo {
  readonly periods?: readonly Periods[];
  readonly status?: "OPEN" | "CLOSED";
}

/** Opening hours for a whole week keyed by weekday. */
export interface Weekdays {
  readonly FRIDAY?: WeekdayInfo;
  readonly MONDAY?: WeekdayInfo;
  readonly SATURDAY?: WeekdayInfo;
  readonly SUNDAY?: WeekdayInfo;
  readonly THURSDAY?: WeekdayInfo;
  readonly TUESDAY?: WeekdayInfo;
  readonly WEDNESDAY?: WeekdayInfo;
}

/** Opening hours for one function. */
export interface FunctionOpeningHours {
  readonly function?: DealerFunction;
  readonly weekdays?: Weekdays;
}

/** A region representation. */
export interface RegionRepresentation {
  readonly region?: string;
  readonly subRegion?: string;
}

/** The representation of a dealer. */
export interface Dealer {
  readonly _links: SelfLink;
  readonly address?: Address;
  readonly brandCodes?: readonly BrandCode[];
  readonly communication?: CommunicationChannels;
  readonly dealerId: string;
  readonly distance?: TheDistance;
  readonly functions?: readonly DealerFunction[];
  readonly geoCoordinates?: GeoCoordinates;
  readonly legalName: string;
  readonly nameAddition?: string;
  readonly openingHours?: readonly FunctionOpeningHours[];
  readonly region?: RegionRepresentation;
}

/** Dealers plus navigation links. */
export interface HalifiedDealers {
  readonly _links: DefaultLinks;
  readonly dealers?: readonly Dealer[];
}

/** Shared parameters accepted by every operation. */
export interface CommonParams {
  /** Index of the page to be returned. */
  page?: number;
  /** Number of entries per page. */
  pageSize?: number;
}

/** Parameters accepted by {@link OrchidClient.getDealers}. */
export interface DealersParams extends CommonParams {
  /** Array of dealer ids (GS ids), comma separated on the wire. */
  dealerIds?: readonly string[];
  /** Latitude geo coordinate of the search area centre. */
  latitude?: number;
  /** Longitude geo coordinate of the search area centre. */
  longitude?: number;
  /** Radius value of the search area (default 10). */
  radiusValue?: number;
  /** Radius unit of the search area (default KM). */
  radiusUnit?: "M" | "KM" | "MILE";
  /** ISO two letter country code of the dealer address. */
  countryIsoCode?: string;
  /** City of the dealer address. */
  city?: string;
  /** Full or partial dealer name. */
  legalName?: string;
  /** Brand filter. */
  brand?: "MB" | "SMT";
  /** Product group filter. */
  productGroup?: "PASSENGER-CAR" | "VAN";
  /** Activity filter. */
  activity?: "PARTS" | "SALES" | "SERVICE" | "USED-VEHICLES-TRADE";
  /** Field projection, e.g. `dealers(dealerId,address(street,city))`. */
  fields?: string;
}

/** Parameters accepted by {@link OrchidClient.getDealer}. */
export interface DealerParams {
  /** Field projection, e.g. `dealerId,address(street,city)`. */
  fields?: string;
}

/** Parameters accepted by {@link OrchidClient.getCountries}. */
export type CountriesParams = CommonParams;

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** API key sent as the `apiKey` query parameter when set. */
  apiKey?: string;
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

const DEFAULT_BASE_URL = "https://api.mercedes-benz.com/dealer_tryout/v1";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathSegment(value: string): string {
  if (value.length === 0) {
    throw new Error("Empty path parameter");
  }
  if (value.includes("..") || value.includes("/") || value.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${value}`);
  }
  return encodeURIComponent(value);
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

function setIfPresent(url: URL, key: string, value: QueryValue): void {
  if (value === undefined || value === null || value === "") {
    return;
  }
  url.searchParams.set(key, String(value));
}

/**
 * Typed client for the Mercedes-Benz Dealer API.
 *
 * @example
 * const client = new OrchidClient();
 * const countries = await client.getCountries();
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly apiKey: string | undefined;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.headers = options.headers ?? {};
    this.apiKey = options.apiKey;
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
    setIfPresent(url, "apiKey", this.apiKey);
    for (const [key, value] of Object.entries(query ?? {})) {
      setIfPresent(url, key, value);
    }
    return url;
  }

  /** `GET /countries` — countries supported by the Dealer API. */
  async getCountries(
    params: CountriesParams = {},
    options: RequestOptions = {}
  ): Promise<HalifiedCountries> {
    return this.request<HalifiedCountries>(
      "GET",
      "/countries",
      { page: params.page, pageSize: params.pageSize },
      options
    );
  }

  /** `GET /dealers` — dealers matching the given attributes. */
  async getDealers(params: DealersParams = {}, options: RequestOptions = {}): Promise<HalifiedDealers> {
    const dealerIds = params.dealerIds?.filter((id) => id.length > 0);
    return this.request<HalifiedDealers>(
      "GET",
      "/dealers",
      {
        dealerIds: dealerIds && dealerIds.length > 0 ? dealerIds.join(",") : undefined,
        latitude: params.latitude,
        longitude: params.longitude,
        radiusValue: params.radiusValue,
        radiusUnit: params.radiusUnit,
        countryIsoCode: params.countryIsoCode,
        city: params.city,
        name: params.legalName,
        brand: params.brand,
        productGroup: params.productGroup,
        activity: params.activity,
        fields: params.fields,
        page: params.page,
        pageSize: params.pageSize,
      },
      options
    );
  }

  /** `GET /dealers/{dealerId}` — one dealer by its business key. */
  async getDealer(
    dealerId: string,
    params: DealerParams = {},
    options: RequestOptions = {}
  ): Promise<Dealer> {
    return this.request<Dealer>(
      "GET",
      `/dealers/${sanitizePathSegment(dealerId)}`,
      { fields: params.fields },
      options
    );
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
        const parsed = parseBody(await response.text(), response.ok);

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
