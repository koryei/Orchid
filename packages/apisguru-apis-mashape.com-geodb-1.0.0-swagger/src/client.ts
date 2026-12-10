/**
 * Zero-dependency TypeScript SDK for the GeoDB Cities API (Geo + Locale endpoints).
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export interface ErrorInfo {
  code?: string;
  message?: string;
}

export interface Link {
  href?: string;
  rel?: string;
}

export interface Metadata {
  currentOffset?: number;
  totalCount?: number;
}

export interface BaseResponse {
  errors?: ErrorInfo[];
}

export interface CollectionResponse<T> extends BaseResponse {
  data?: T[];
  links?: Link[];
  metadata?: Metadata;
}

export interface DetailResponse<T> extends BaseResponse {
  data?: T;
}

export type PopulatedPlaceType = "ADM2" | "CITY";

export interface PopulatedPlaceSummary {
  country?: string;
  countryCode?: string;
  distance?: number;
  id?: number;
  latitude?: number;
  longitude?: number;
  name?: string;
  population?: number;
  region?: string;
  regionCode?: string;
  type?: PopulatedPlaceType;
  wikiDataId?: string;
}

export interface PopulatedPlaceDetails extends PopulatedPlaceSummary {
  deleted?: boolean;
  elevationMeters?: number;
  timezone?: string;
}

export interface CountrySummary {
  code?: string;
  currencyCodes?: string[];
  name?: string;
  wikiDataId?: string;
}

export interface CountryDetails extends CountrySummary {
  callingCode?: string;
  flagImageUri?: string;
  numRegions?: number;
}

export interface RegionSummary {
  countryCode?: string;
  fipsCode?: string;
  isoCode?: string;
  name?: string;
  wikiDataId?: string;
}

export interface RegionDetails extends RegionSummary {
  capital?: string;
  numCities?: number;
}

export interface Currency {
  code?: string;
  countryCodes?: string[];
  symbol?: string;
}

export interface LanguageDescriptor {
  code?: string;
  name?: string;
}

export interface Locale {
  code?: string;
}

export interface TimeZoneDescriptor {
  id?: string;
  name?: string;
  rawUtcOffsetHours?: number;
}

export type PopulatedPlacesResponse = CollectionResponse<PopulatedPlaceSummary>;
export type PopulatedPlaceResponse = DetailResponse<PopulatedPlaceDetails>;
export type CountriesResponse = CollectionResponse<CountrySummary>;
export type CountryResponse = DetailResponse<CountryDetails>;
export type RegionsResponse = CollectionResponse<RegionSummary>;
export type RegionResponse = DetailResponse<RegionDetails>;
export type CurrenciesResponse = CollectionResponse<Currency>;
export type LanguagesResponse = CollectionResponse<LanguageDescriptor>;
export type LocalesResponse = CollectionResponse<Locale>;
export type TimeZonesResponse = CollectionResponse<TimeZoneDescriptor>;
export type TimeZoneResponse = BaseResponse & TimeZoneDescriptor;
export type DateTimeResponse = DetailResponse<string>;
export type DistanceResponse = DetailResponse<number>;
export type TimeResponse = DetailResponse<string>;

export type DistanceUnit = "MI" | "KM";
export type IncludeDeleted = "ALL" | "SINCE_YESTERDAY" | "SINCE_LAST_WEEK" | "NONE";
export type PlaceType = "CITY" | "ADM2";

/** Query parameters shared by the GeoDB endpoints (all optional unless the endpoint requires them). */
export type QueryParams = {
  asciiMode?: boolean;
  hateoasMode?: boolean;
  languageCode?: string;
  limit?: number;
  offset?: number;
  namePrefix?: string;
  namePrefixDefaultLangResults?: boolean;
  timeZoneIds?: string;
  countryIds?: string;
  excludedCountryIds?: string;
  minPopulation?: number;
  maxPopulation?: number;
  location?: string;
  radius?: number;
  distanceUnit?: DistanceUnit;
  types?: string;
  sort?: string;
  includeDeleted?: IncludeDeleted;
  currencyCode?: string;
  toCityId?: string;
  countryId?: string;
};

/** Path parameters used by the GeoDB endpoints. */
export type PathParams = {
  divisionId?: string;
  cityId?: string;
  countryId?: string;
  regionCode?: string;
  locationId?: string;
  zoneId?: string;
};

export type GeoDbParams = QueryParams & PathParams;

export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

export interface ClientOptions extends RetryOptions {
  baseUrl?: string;
  fetch?: typeof globalThis.fetch;
  headers?: Record<string, string>;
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
  { method: "GET", path: "/geo/adminDivisions", operationId: "findAdminDivisionsUsingGET" },
  { method: "GET", path: "/geo/adminDivisions/{divisionId}", operationId: "getAdminDivisionUsingGET" },
  {
    method: "GET",
    path: "/geo/adminDivisions/{divisionId}/nearbyCities",
    operationId: "findCitiesNearAdminDivisionUsingGET",
  },
  {
    method: "GET",
    path: "/geo/adminDivisions/{divisionId}/nearbyDivisions",
    operationId: "findDivisionsNearAdminDivisionUsingGET",
  },
  { method: "GET", path: "/geo/cities", operationId: "findCitiesUsingGET" },
  { method: "GET", path: "/geo/cities/{cityId}", operationId: "getCityUsingGET" },
  { method: "GET", path: "/geo/cities/{cityId}/dateTime", operationId: "getCityDateTimeUsingGET" },
  { method: "GET", path: "/geo/cities/{cityId}/distance", operationId: "getCityDistanceUsingGET" },
  { method: "GET", path: "/geo/cities/{cityId}/locatedIn", operationId: "getCityLocatedInUsingGET" },
  { method: "GET", path: "/geo/cities/{cityId}/nearbyCities", operationId: "findCitiesNearCityUsingGET" },
  { method: "GET", path: "/geo/cities/{cityId}/time", operationId: "getCityTimeUsingGET" },
  { method: "GET", path: "/geo/countries", operationId: "getCountriesUsingGET" },
  { method: "GET", path: "/geo/countries/{countryId}", operationId: "getCountryUsingGET" },
  { method: "GET", path: "/geo/countries/{countryId}/regions", operationId: "getRegionsUsingGET" },
  {
    method: "GET",
    path: "/geo/countries/{countryId}/regions/{regionCode}",
    operationId: "getRegionUsingGET",
  },
  {
    method: "GET",
    path: "/geo/countries/{countryId}/regions/{regionCode}/adminDivisions",
    operationId: "findRegionDivisionsUsingGET",
  },
  {
    method: "GET",
    path: "/geo/countries/{countryId}/regions/{regionCode}/cities",
    operationId: "findRegionCitiesUsingGET",
  },
  {
    method: "GET",
    path: "/geo/locations/{locationId}/nearbyCities",
    operationId: "findCitiesNearLocationUsingGET",
  },
  {
    method: "GET",
    path: "/geo/locations/{locationId}/nearbyDivisions",
    operationId: "findDivisionsNearLocationUsingGET",
  },
  { method: "GET", path: "/locale/currencies", operationId: "getCurrenciesUsingGET" },
  { method: "GET", path: "/locale/languages", operationId: "getLanguagesUsingGET" },
  { method: "GET", path: "/locale/locales", operationId: "getLocalesUsingGET" },
  { method: "GET", path: "/locale/timezones", operationId: "getTimezonesUsingGET" },
  { method: "GET", path: "/locale/timezones/{zoneId}", operationId: "getTimeZoneUsingGET" },
  { method: "GET", path: "/locale/timezones/{zoneId}/dateTime", operationId: "getTimeZoneDateTimeUsingGET" },
  { method: "GET", path: "/locale/timezones/{zoneId}/time", operationId: "getTimeZoneTimeUsingGET" },
];

const DEFAULT_BASE_URL = "https://wft-geo-db.p.rapidapi.com/v1";

function toBaseUrl(baseUrl: string): URL {
  const url = new URL(baseUrl);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  return url;
}

function encodeQueryValue(value: string | number | boolean): string {
  return typeof value === "string" ? value : String(value);
}

function buildUrl(
  baseUrl: string,
  path: string,
  query: Record<string, string | number | boolean | undefined>
): string {
  const base = toBaseUrl(baseUrl);
  const basePath = base.pathname.replace(/\/+$/, "");
  const rel = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${base.origin}${basePath}${rel}`);
  if (url.origin !== base.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null) {
      url.searchParams.set(key, encodeQueryValue(value));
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

export class GeoDbClient {
  private readonly baseUrl: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  private async request<T>(path: string, params: GeoDbParams = {}): Promise<T> {
    const pathParamNames = new Set(Object.keys(params).filter((key) => path.includes(`{${key}}`)));
    let resolvedPath = path;
    for (const name of pathParamNames) {
      const value = params[name as keyof PathParams];
      if (value === undefined || value === "") {
        throw new Error(`Missing path parameter: ${name}`);
      }
      resolvedPath = resolvedPath.replace(`{${name}}`, encodeURIComponent(value));
    }
    const query: Record<string, string | number | boolean | undefined> = {};
    for (const [key, value] of Object.entries(params)) {
      if (pathParamNames.has(key)) continue;
      if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
        query[key] = value;
      }
    }
    const url = buildUrl(this.baseUrl, resolvedPath, query);
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.headers)) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const response = await this.fetchFn(url, { method: "GET", headers, signal: controller.signal });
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
          return parsed as T;
        }
        const retryable =
          response.status === 429 || response.status === 502 || response.status === 503 || response.status === 504;
        if (retryable && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const wait = retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : this.baseDelayMs * (attempt + 1);
          await delay(wait);
          continue;
        }
        throw new ApiError(`HTTP ${response.status}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (error instanceof ApiError && error.status < 500 && error.status !== 429) {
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

  /** Find administrative divisions (GET /geo/adminDivisions). */
  findAdminDivisions(params: QueryParams = {}): Promise<PopulatedPlacesResponse> {
    return this.request<PopulatedPlacesResponse>("/geo/adminDivisions", params);
  }

  /** Get administrative division details (GET /geo/adminDivisions/{divisionId}). */
  getAdminDivision(params: GeoDbParams & { divisionId: string }): Promise<PopulatedPlaceResponse> {
    return this.request<PopulatedPlaceResponse>("/geo/adminDivisions/{divisionId}", params);
  }

  /** Find cities near a division (GET /geo/adminDivisions/{divisionId}/nearbyCities). */
  findCitiesNearAdminDivision(params: GeoDbParams & { divisionId: string }): Promise<PopulatedPlacesResponse> {
    return this.request<PopulatedPlacesResponse>("/geo/adminDivisions/{divisionId}/nearbyCities", params);
  }

  /** Find divisions near a division (GET /geo/adminDivisions/{divisionId}/nearbyDivisions). */
  findDivisionsNearAdminDivision(params: GeoDbParams & { divisionId: string }): Promise<PopulatedPlacesResponse> {
    return this.request<PopulatedPlacesResponse>("/geo/adminDivisions/{divisionId}/nearbyDivisions", params);
  }

  /** Find cities (GET /geo/cities). */
  findCities(params: QueryParams = {}): Promise<PopulatedPlacesResponse> {
    return this.request<PopulatedPlacesResponse>("/geo/cities", params);
  }

  /** Get city details (GET /geo/cities/{cityId}). */
  getCity(params: GeoDbParams & { cityId: string }): Promise<PopulatedPlaceResponse> {
    return this.request<PopulatedPlaceResponse>("/geo/cities/{cityId}", params);
  }

  /** Get city date-time (GET /geo/cities/{cityId}/dateTime). */
  getCityDateTime(params: GeoDbParams & { cityId: string }): Promise<DateTimeResponse> {
    return this.request<DateTimeResponse>("/geo/cities/{cityId}/dateTime", params);
  }

  /** Get city distance (GET /geo/cities/{cityId}/distance). */
  getCityDistance(params: GeoDbParams & { cityId: string; toCityId: string }): Promise<DistanceResponse> {
    return this.request<DistanceResponse>("/geo/cities/{cityId}/distance", params);
  }

  /** Get the containing place for a city (GET /geo/cities/{cityId}/locatedIn). */
  getCityLocatedIn(params: GeoDbParams & { cityId: string }): Promise<PopulatedPlaceResponse> {
    return this.request<PopulatedPlaceResponse>("/geo/cities/{cityId}/locatedIn", params);
  }

  /** Find cities near a city (GET /geo/cities/{cityId}/nearbyCities). */
  findCitiesNearCity(params: GeoDbParams & { cityId: string }): Promise<PopulatedPlacesResponse> {
    return this.request<PopulatedPlacesResponse>("/geo/cities/{cityId}/nearbyCities", params);
  }

  /** Get city time (GET /geo/cities/{cityId}/time). */
  getCityTime(params: GeoDbParams & { cityId: string }): Promise<TimeResponse> {
    return this.request<TimeResponse>("/geo/cities/{cityId}/time", params);
  }

  /** Find countries (GET /geo/countries). */
  findCountries(params: QueryParams = {}): Promise<CountriesResponse> {
    return this.request<CountriesResponse>("/geo/countries", params);
  }

  /** Get country details (GET /geo/countries/{countryId}). */
  getCountry(params: GeoDbParams & { countryId: string }): Promise<CountryResponse> {
    return this.request<CountryResponse>("/geo/countries/{countryId}", params);
  }

  /** Find country regions (GET /geo/countries/{countryId}/regions). */
  findCountryRegions(params: GeoDbParams & { countryId: string }): Promise<RegionsResponse> {
    return this.request<RegionsResponse>("/geo/countries/{countryId}/regions", params);
  }

  /** Get region details (GET /geo/countries/{countryId}/regions/{regionCode}). */
  getRegion(params: GeoDbParams & { countryId: string; regionCode: string }): Promise<RegionResponse> {
    return this.request<RegionResponse>("/geo/countries/{countryId}/regions/{regionCode}", params);
  }

  /** Find country region administrative divisions (GET /geo/countries/{countryId}/regions/{regionCode}/adminDivisions). */
  findRegionAdminDivisions(
    params: GeoDbParams & { countryId: string; regionCode: string }
  ): Promise<PopulatedPlacesResponse> {
    return this.request<PopulatedPlacesResponse>(
      "/geo/countries/{countryId}/regions/{regionCode}/adminDivisions",
      params
    );
  }

  /** Find country region cities (GET /geo/countries/{countryId}/regions/{regionCode}/cities). */
  findRegionCities(params: GeoDbParams & { countryId: string; regionCode: string }): Promise<PopulatedPlacesResponse> {
    return this.request<PopulatedPlacesResponse>("/geo/countries/{countryId}/regions/{regionCode}/cities", params);
  }

  /** Find cities near a location (GET /geo/locations/{locationId}/nearbyCities). */
  findCitiesNearLocation(params: GeoDbParams & { locationId: string }): Promise<PopulatedPlacesResponse> {
    return this.request<PopulatedPlacesResponse>("/geo/locations/{locationId}/nearbyCities", params);
  }

  /** Find divisions near a location (GET /geo/locations/{locationId}/nearbyDivisions). */
  findDivisionsNearLocation(params: GeoDbParams & { locationId: string }): Promise<PopulatedPlacesResponse> {
    return this.request<PopulatedPlacesResponse>("/geo/locations/{locationId}/nearbyDivisions", params);
  }

  /** Find currencies (GET /locale/currencies). */
  findCurrencies(params: QueryParams & { countryId: string }): Promise<CurrenciesResponse> {
    return this.request<CurrenciesResponse>("/locale/currencies", params);
  }

  /** Get languages (GET /locale/languages). */
  getLanguages(params: QueryParams = {}): Promise<LanguagesResponse> {
    return this.request<LanguagesResponse>("/locale/languages", params);
  }

  /** Get locales (GET /locale/locales). */
  getLocales(params: QueryParams = {}): Promise<LocalesResponse> {
    return this.request<LocalesResponse>("/locale/locales", params);
  }

  /** Get time-zones (GET /locale/timezones). */
  getTimezones(params: QueryParams = {}): Promise<TimeZonesResponse> {
    return this.request<TimeZonesResponse>("/locale/timezones", params);
  }

  /** Get a time-zone (GET /locale/timezones/{zoneId}). */
  getTimeZone(params: GeoDbParams & { zoneId: string }): Promise<TimeZoneResponse> {
    return this.request<TimeZoneResponse>("/locale/timezones/{zoneId}", params);
  }

  /** Get time-zone date-time (GET /locale/timezones/{zoneId}/dateTime). */
  getTimeZoneDateTime(params: GeoDbParams & { zoneId: string }): Promise<DateTimeResponse> {
    return this.request<DateTimeResponse>("/locale/timezones/{zoneId}/dateTime", params);
  }

  /** Get time-zone time (GET /locale/timezones/{zoneId}/time). */
  getTimeZoneTime(params: GeoDbParams & { zoneId: string }): Promise<TimeResponse> {
    return this.request<TimeResponse>("/locale/timezones/{zoneId}/time", params);
  }
}

export function createClient(options: ClientOptions = {}): GeoDbClient {
  return new GeoDbClient(options);
}
