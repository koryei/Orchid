/**
 * Zero-dependency TypeScript SDK for the Amadeus Points of Interest API.
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export interface GeoCode {
  latitude?: number;
  longitude?: number;
}

export interface Links {
  href?: string;
  methods?: Array<"GET" | "PUT" | "DELETE" | "POST" | "PATCH">;
}

export type LocationCategory =
  | "SIGHTS"
  | "BEACH_PARK"
  | "HISTORICAL"
  | "NIGHTLIFE"
  | "RESTAURANT"
  | "SHOPPING";

export type LocationSubType = "AIRPORT" | "CITY" | "POINT_OF_INTEREST" | "DISTRICT";

export interface Location {
  category?: LocationCategory;
  geoCode?: GeoCode;
  id?: string;
  name?: string;
  rank?: string;
  self?: Links;
  subType?: LocationSubType;
  tags?: string[];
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

export interface PointsOfInterestCollection {
  data: Location[];
  meta?: CollectionMeta;
}

export interface PointOfInterestResponse {
  data: Location;
  meta?: CollectionMeta;
}

export type PoiCategoryFilter = "SIGHTS" | "NIGHTLIFE" | "RESTAURANT" | "SHOPPING";

export interface PageParams {
  /** maximum items in one page (default 10) */
  pageLimit?: number;
  /** start index of the requested page (default 0) */
  pageOffset?: number;
  /** category filter, sent as a comma separated list */
  categories?: PoiCategoryFilter[];
}

export interface GetPointsOfInterestParams extends PageParams {
  /** Latitude (decimal coordinates) */
  latitude: number;
  /** Longitude (decimal coordinates) */
  longitude: number;
  /** radius of the search in Kilometer, from 0 to 20 (default 1) */
  radius?: number;
}

export interface GetPointsOfInterestBySquareParams extends PageParams {
  /** Latitude north of bounding box (decimal coordinates) */
  north: number;
  /** Longitude west of bounding box (decimal coordinates) */
  west: number;
  /** Latitude south of bounding box (decimal coordinates) */
  south: number;
  /** Longitude east of bounding box (decimal coordinates) */
  east: number;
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
  { method: "GET", path: "/reference-data/locations/pois", operationId: "getPointsOfInterest" },
  {
    method: "GET",
    path: "/reference-data/locations/pois/by-square",
    operationId: "getPointsOfInterestBySquare",
  },
  { method: "GET", path: "/reference-data/locations/pois/{poisId}", operationId: "getPointOfInterest" },
];

const DEFAULT_BASE_URL = "https://test.api.amadeus.com/v1";

const POIS_ID_PATTERN = /^[A-Za-z0-9_-]+$/;

function assertSafeBaseUrl(baseUrl: string): URL {
  const url = new URL(baseUrl);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  return url;
}

function encodePathParam(value: string): string {
  if (!POIS_ID_PATTERN.test(value)) {
    throw new Error(`Unsafe path parameter: ${value}`);
  }
  return encodeURIComponent(value);
}

function buildUrl(
  baseUrl: string,
  pathTemplate: string,
  pathParams: Record<string, string>,
  query: Record<string, string | undefined>
): string {
  const base = assertSafeBaseUrl(baseUrl);
  const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = pathParams[key];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return encodePathParam(value);
  });
  const basePath = base.pathname.replace(/\/+$/, "");
  const rel = resolved.startsWith("/") ? resolved : `/${resolved}`;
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

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function assertCoordinate(name: string, value: number, min: number, max: number): string {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new Error(`${name} must be a finite number`);
  }
  if (value < min || value > max) {
    throw new Error(`${name} must be between ${min} and ${max}`);
  }
  return String(value);
}

function buildPageQuery(params: PageParams): Record<string, string | undefined> {
  const query: Record<string, string | undefined> = {};
  if (params.pageLimit !== undefined) {
    if (!Number.isInteger(params.pageLimit) || params.pageLimit < 0) {
      throw new Error("pageLimit must be a non-negative integer");
    }
    query["page[limit]"] = String(params.pageLimit);
  }
  if (params.pageOffset !== undefined) {
    if (!Number.isInteger(params.pageOffset) || params.pageOffset < 0) {
      throw new Error("pageOffset must be a non-negative integer");
    }
    query["page[offset]"] = String(params.pageOffset);
  }
  if (params.categories !== undefined && params.categories.length > 0) {
    query.categories = params.categories.join(",");
  }
  return query;
}

export class PointsOfInterestClient {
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

  private async request<T>(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, string>,
    query: Record<string, string | undefined>
  ): Promise<T> {
    const url = buildUrl(this.baseUrl, pathTemplate, pathParams, query);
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

  /** Returns points of interest for a given location and radius (GET /reference-data/locations/pois). */
  async getPointsOfInterest(params: GetPointsOfInterestParams): Promise<PointsOfInterestCollection> {
    const query: Record<string, string | undefined> = {
      latitude: assertCoordinate("latitude", params.latitude, -90, 90),
      longitude: assertCoordinate("longitude", params.longitude, -180, 180),
      ...buildPageQuery(params),
    };
    if (params.radius !== undefined) {
      if (!Number.isInteger(params.radius) || params.radius < 0 || params.radius > 20) {
        throw new Error("radius must be an integer between 0 and 20");
      }
      query.radius = String(params.radius);
    }
    return this.request<PointsOfInterestCollection>("GET", "/reference-data/locations/pois", {}, query);
  }

  /** Returns points of interest for a given area (GET /reference-data/locations/pois/by-square). */
  async getPointsOfInterestBySquare(
    params: GetPointsOfInterestBySquareParams
  ): Promise<PointsOfInterestCollection> {
    const query: Record<string, string | undefined> = {
      north: assertCoordinate("north", params.north, -90, 90),
      west: assertCoordinate("west", params.west, -180, 180),
      south: assertCoordinate("south", params.south, -90, 90),
      east: assertCoordinate("east", params.east, -180, 180),
      ...buildPageQuery(params),
    };
    return this.request<PointsOfInterestCollection>(
      "GET",
      "/reference-data/locations/pois/by-square",
      {},
      query
    );
  }

  /** Retrieves one point of interest by its id (GET /reference-data/locations/pois/{poisId}). */
  async getPointOfInterest(poisId: string): Promise<PointOfInterestResponse> {
    return this.request<PointOfInterestResponse>(
      "GET",
      "/reference-data/locations/pois/{poisId}",
      { poisId },
      {}
    );
  }
}

export function createClient(options: ClientOptions = {}): PointsOfInterestClient {
  return new PointsOfInterestClient(options);
}
