/**
 * Zero-dependency TypeScript SDK for the AviationData.Systems Airports API V1.
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export type AirportServiceType = "All" | "Scheduled" | "NonScheduled";

export interface Country {
  continent?: string;
  country_code?: string;
  flag_url?: string;
  name?: string;
}

export interface LocationCountry {
  country_code?: string;
  flag_url?: string;
  name?: string;
}

export interface Region {
  local_code?: string;
  name?: string;
  region_code?: string;
}

export interface Frequency {
  desc?: string;
  frequency_mhz?: string;
  frequency_type?: string;
}

export interface Runway {
  closed?: boolean;
  hE_latitude?: string;
  hE_longitude?: string;
  he_displaced_threshold_ft?: string;
  he_elevation_ft?: string;
  he_heading_deg?: string;
  le_displaced_threshold_ft?: string;
  le_elevation_ft?: string;
  le_heading_deg?: string;
  le_latitude?: string;
  le_longitude?: string;
  length_ft?: string;
  lighted?: boolean;
  surface_type?: string;
  width_ft?: string;
}

export interface Airport {
  Country?: LocationCountry;
  Frequency?: Frequency[];
  Region?: Region;
  Runway?: Runway[];
  airport_name?: string;
  airport_type?: string;
  elevation_ft?: string;
  gps_code?: string;
  iata_code?: string;
  latitude?: string;
  local_code?: string;
  location?: string;
  logo_url?: string;
  longitude?: string;
  scheduled_service?: boolean;
  website?: string;
  wikipedia?: string;
}

export interface AirportList {
  airport_name?: string;
  airport_type?: string;
  iata_code?: string;
  latitude?: string;
  location?: string;
  longitude?: string;
}

export interface AirportListAutocomplete {
  label?: string;
  value?: string;
}

export interface ApiEnvelope {
  disclaimer?: string;
  message?: string;
  status_code?: string;
}

export interface AirportResponse extends ApiEnvelope {
  airport_list?: Airport[];
}

export interface AutocompleteResponse extends ApiEnvelope {
  airport_list?: AirportListAutocomplete[];
}

export interface CountryAirportListResponse extends ApiEnvelope {
  airport_list?: AirportList[];
  country?: Country;
}

export interface CountryListResponse extends ApiEnvelope {
  country?: Country[];
}

export interface AutocompleteAirportNameParams {
  airportName: string;
  airportServiceType: AirportServiceType;
  optionalCountryCode?: string;
}

export interface AirportIataParams {
  airportIata: string;
}

export interface AirportDetailsParams {
  airportName: string;
}

export interface NearestAirportsParams {
  resultCount: number;
  latitude: number;
  longitude: number;
}

export interface CountryAirportListParams {
  countryCode: string;
  airportServiceType: AirportServiceType;
}

export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

export interface ClientOptions extends RetryOptions {
  baseUrl?: string;
  fetch?: FetchLike;
  headers?: Record<string, string>;
  basicAuth?: { username: string; password: string };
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
  {
    method: "GET",
    path: "/v1/airport/autocomplete/{airport_name}",
    operationId: "AutoCompleteAirportName_AirportNameSearch",
  },
  {
    method: "GET",
    path: "/v1/airport/iata/{airport_iata}",
    operationId: "AirportIATA_AirportIATASearch",
  },
  {
    method: "GET",
    path: "/v1/airport/name/{airport_name}",
    operationId: "AirportDetails_AirportNameSearch",
  },
  {
    method: "GET",
    path: "/v1/airport/nearest/{result_count}/{latitude}/{longitude}",
    operationId: "NearestAirports_NearestAirportList",
  },
  {
    method: "GET",
    path: "/v1/country/code/{country_code}",
    operationId: "CountryAirportList_CountryAirportList",
  },
  {
    method: "GET",
    path: "/v1/country_list",
    operationId: "CountryList_CountryAirportList",
  },
];

const DEFAULT_BASE_URL = "https://api.aviationdata.systems";
const SERVICE_TYPES: readonly AirportServiceType[] = ["All", "Scheduled", "NonScheduled"];

function encodePathSegment(value: string): string {
  if (value.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  if (/[/\\?#\u0000-\u001f\u007f]/.test(value)) {
    throw new Error("Path parameter contains forbidden characters");
  }
  if (value === "." || value === "..") {
    throw new Error("Path parameter must not traverse directories");
  }
  return encodeURIComponent(value);
}

function encodeServiceType(value: AirportServiceType): string {
  if (!SERVICE_TYPES.includes(value)) {
    throw new Error(`Invalid airport_service_type: ${String(value)}`);
  }
  return value;
}

function encodeResultCount(value: number): string {
  if (!Number.isInteger(value) || value < 1 || value > 20) {
    throw new Error("result_count must be an integer between 1 and 20");
  }
  return String(value);
}

function encodeCoordinate(value: number, limit: number, label: string): string {
  if (!Number.isFinite(value) || Math.abs(value) > limit) {
    throw new Error(`${label} must be a finite number within +/-${limit}`);
  }
  return String(value);
}

function encodeCountryCode(value: string): string {
  const trimmed = value.trim();
  if (!/^[A-Za-z]{2,3}$/.test(trimmed)) {
    throw new Error("Country code must be a 2 or 3 letter ISO 3166-1 code");
  }
  return trimmed.toUpperCase();
}

function buildUrl(
  baseUrl: string,
  path: string,
  query?: Record<string, string | undefined>,
): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const basePath = base.pathname.replace(/\/+$/, "");
  const rel = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${base.origin}${basePath}${rel}`);
  if (url.origin !== base.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined) {
        url.searchParams.set(key, value);
      }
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

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class AirportsClient {
  private readonly baseUrl: string;
  private readonly fetchFn: FetchLike;
  private readonly headers: Record<string, string>;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    const headers: Record<string, string> = { ...(options.headers ?? {}) };
    if (options.basicAuth) {
      const credentials = `${options.basicAuth.username}:${options.basicAuth.password}`;
      headers.Authorization = `Basic ${btoa(credentials)}`;
    }
    this.headers = headers;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  private async request<T>(
    method: string,
    path: string,
    query?: Record<string, string | undefined>,
  ): Promise<T> {
    const url = buildUrl(this.baseUrl, path, query);
    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.headers)) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
        const text = await response.text();
        const parsed = parseBody(text);
        if (response.ok) {
          return parsed as T;
        }
        const retryable =
          response.status === 429 ||
          response.status === 502 ||
          response.status === 503 ||
          response.status === 504;
        if (retryable && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const wait =
            retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : this.baseDelayMs * (attempt + 1);
          await delay(wait);
          continue;
        }
        throw new ApiError(`HTTP ${response.status}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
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
    throw new Error("Request failed");
  }

  /**
   * Autocomplete airport names (max 10 results).
   * GET /v1/airport/autocomplete/{airport_name}
   */
  async autocompleteAirportName(
    params: AutocompleteAirportNameParams,
  ): Promise<AutocompleteResponse> {
    const name = encodePathSegment(params.airportName.trim());
    return this.request<AutocompleteResponse>("GET", `/v1/airport/autocomplete/${name}`, {
      airport_service_type: encodeServiceType(params.airportServiceType),
      optional_country_code:
        params.optionalCountryCode === undefined
          ? undefined
          : encodeCountryCode(params.optionalCountryCode),
    });
  }

  /** Search for an airport by IATA code. GET /v1/airport/iata/{airport_iata} */
  async getAirportByIata(params: AirportIataParams): Promise<AirportResponse> {
    const iata = encodePathSegment(params.airportIata.trim().toUpperCase());
    return this.request<AirportResponse>("GET", `/v1/airport/iata/${iata}`);
  }

  /** Search for an airport by name. GET /v1/airport/name/{airport_name} */
  async getAirportByName(params: AirportDetailsParams): Promise<AirportResponse> {
    const name = encodePathSegment(params.airportName.trim());
    return this.request<AirportResponse>("GET", `/v1/airport/name/${name}`);
  }

  /**
   * Search for the nearest airports to a coordinate.
   * GET /v1/airport/nearest/{result_count}/{latitude}/{longitude}
   */
  async getNearestAirports(params: NearestAirportsParams): Promise<AirportResponse> {
    const count = encodeResultCount(params.resultCount);
    const latitude = encodeCoordinate(params.latitude, 90, "latitude");
    const longitude = encodeCoordinate(params.longitude, 180, "longitude");
    return this.request<AirportResponse>(
      "GET",
      `/v1/airport/nearest/${count}/${latitude}/${longitude}`,
    );
  }

  /**
   * List airports for an ISO 3166-1 country code.
   * GET /v1/country/code/{country_code}
   */
  async listAirportsByCountry(
    params: CountryAirportListParams,
  ): Promise<CountryAirportListResponse> {
    const code = encodePathSegment(encodeCountryCode(params.countryCode));
    return this.request<CountryAirportListResponse>("GET", `/v1/country/code/${code}`, {
      airport_service_type: encodeServiceType(params.airportServiceType),
    });
  }

  /** List countries with available airport data. GET /v1/country_list */
  async listCountries(): Promise<CountryListResponse> {
    return this.request<CountryListResponse>("GET", "/v1/country_list");
  }
}

export function createClient(options: ClientOptions = {}): AirportsClient {
  return new AirportsClient(options);
}
