/**
 * Zero-dependency TypeScript SDK for the Amadeus Airport & City Search API.
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export type LocationSubType = "AIRPORT" | "CITY";

export type SearchView = "LIGHT" | "FULL";

export type SearchSort = "analytics.travelers.score";

export interface Address {
  cityCode?: string;
  cityName?: string;
  countryCode?: string;
  countryName?: string;
  regionCode?: string;
  stateCode?: string;
}

export interface Travelers {
  score?: number;
}

export interface Analytics {
  travelers?: Travelers;
}

export interface GeoCode {
  latitude?: number;
  longitude?: number;
}

export interface Distance {
  unit?: "KM" | "MI";
  value?: number;
}

export interface Links {
  count?: number;
  href: string;
  methods?: Array<"GET" | "PUT" | "DELETE" | "POST" | "PATCH">;
}

export interface Location {
  address?: Address;
  analytics?: Analytics;
  category?: "SIGHTS" | "BEACH_PARK" | "HISTORICAL" | "NIGHTLIFE" | "RESTAURANT" | "SHOPPING";
  detailedName?: string;
  distance?: Distance;
  geoCode?: GeoCode;
  iataCode?: string;
  id?: string;
  name?: string;
  rank?: string;
  relevance?: number;
  self?: Links;
  subType?: "AIRPORT" | "CITY" | "POINT_OF_INTEREST" | "DISTRICT";
  tags?: string[];
  timeZoneOffset?: string;
  type?: string;
}

export interface CollectionLinks {
  first?: string;
  last?: string;
  next?: string;
  previous?: string;
  self?: string;
  up?: string;
}

export interface CollectionMeta {
  count?: number;
  links?: CollectionLinks;
}

export interface IssueSource {
  example?: string;
  parameter?: string;
  pointer?: string;
}

export interface Issue {
  code?: number;
  detail?: string;
  source?: IssueSource;
  status?: number;
  title?: string;
}

export interface ErrorPayload {
  errors: Issue[];
}

export interface LocationCollection {
  data: Location[];
  meta?: CollectionMeta;
}

export interface LocationResponse {
  data: Location;
  meta?: CollectionMeta;
}

export interface SearchLocationsParams {
  subType: LocationSubType[];
  keyword: string;
  countryCode?: string;
  pageLimit?: number;
  pageOffset?: number;
  sort?: SearchSort;
  view?: SearchView;
}

export interface GetLocationParams {
  locationId: string;
}

export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

export interface ClientOptions extends RetryOptions {
  baseUrl?: string;
  accessToken?: string;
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
  { method: "GET", path: "/reference-data/locations", operationId: "getAirportCitySearch" },
  { method: "GET", path: "/reference-data/locations/{locationId}", operationId: "getAirportCity" },
];

const DEFAULT_BASE_URL = "https://test.api.amadeus.com/v1";

const KEYWORD_PATTERN = /^[A-Za-z0-9./:()'"-]+$/;

function assertSafeBaseUrl(baseUrl: string): URL {
  const url = new URL(baseUrl);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  return url;
}

function buildUrl(baseUrl: string, path: string, query: Record<string, string | undefined>): string {
  const base = assertSafeBaseUrl(baseUrl);
  const basePath = base.pathname.replace(/\/+$/, "");
  const rel = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${base.origin}${basePath}${rel}`);
  if (url.origin !== base.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== "") {
      url.searchParams.set(key, value);
    }
  }
  return url.toString();
}

function encodePathSegment(segment: string): string {
  if (/[/\\?#]/.test(segment) || segment === "." || segment === "..") {
    throw new Error("Invalid path segment");
  }
  return encodeURIComponent(segment);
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

export class AirportCitySearchClient {
  private readonly baseUrl: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = { Accept: "application/vnd.amadeus+json", ...(options.headers ?? {}) };
    if (options.accessToken) {
      this.headers.Authorization = `Bearer ${options.accessToken}`;
    }
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  private async request<T>(method: string, path: string, query: Record<string, string | undefined>): Promise<T> {
    const url = buildUrl(this.baseUrl, path, query);
    let lastError: unknown = new Error("Request failed");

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
          response.status === 429 ||
          response.status === 502 ||
          response.status === 503 ||
          response.status === 504;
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

  /** Returns a list of airports and cities matching a given keyword (GET /reference-data/locations). */
  async searchLocations(params: SearchLocationsParams): Promise<LocationCollection> {
    if (!Array.isArray(params.subType) || params.subType.length === 0) {
      throw new Error("subType is required");
    }
    if (!params.keyword) {
      throw new Error("keyword is required");
    }
    if (!KEYWORD_PATTERN.test(params.keyword)) {
      throw new Error("keyword contains unsupported characters");
    }
    const subType = params.subType.join(",");
    return this.request<LocationCollection>("GET", "/reference-data/locations", {
      subType,
      keyword: params.keyword,
      countryCode: params.countryCode,
      "page[limit]": params.pageLimit === undefined ? undefined : String(params.pageLimit),
      "page[offset]": params.pageOffset === undefined ? undefined : String(params.pageOffset),
      sort: params.sort,
      view: params.view,
    });
  }

  /** Returns a specific airport or city based on its id (GET /reference-data/locations/{locationId}). */
  async getLocation(params: GetLocationParams): Promise<LocationResponse> {
    if (!params.locationId) {
      throw new Error("locationId is required");
    }
    const segment = encodePathSegment(params.locationId);
    return this.request<LocationResponse>("GET", `/reference-data/locations/${segment}`, {});
  }
}

export function createClient(options: ClientOptions = {}): AirportCitySearchClient {
  return new AirportCitySearchClient(options);
}
