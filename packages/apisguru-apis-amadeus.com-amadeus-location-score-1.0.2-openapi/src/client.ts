/**
 * Zero-dependency TypeScript SDK for the Amadeus Location Score API.
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export interface NightLifeCategory {
  overall?: number;
}

export interface RestaurantCategory {
  overall?: number;
  vegetarian?: number;
}

export interface ShoppingCategory {
  luxury?: number;
  overall?: number;
}

export interface SightCategory {
  beachAndPark?: number;
  historical?: number;
  overall?: number;
}

export interface CategoryScores {
  nightLife?: NightLifeCategory;
  restaurant?: RestaurantCategory;
  shopping?: ShoppingCategory;
  sight?: SightCategory;
}

export interface GeoCode {
  latitude?: number;
  longitude?: number;
}

export interface CategoryRatedArea {
  categoryScores?: CategoryScores;
  geoCode?: GeoCode;
  radius?: number;
  type?: string;
}

export interface CollectionLinks {
  self?: string;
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

export interface Warning {
  code: number;
  detail?: string;
  source?: IssueSource;
  title: string;
}

export interface ErrorPayload {
  errors?: Issue[];
}

export interface CategoryRatedAreasCollection {
  data?: CategoryRatedArea[];
  meta?: CollectionMeta;
  warnings?: Warning[];
}

export interface GetCategoryRatedAreasParams {
  latitude: number;
  longitude: number;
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
  { method: "GET", path: "/location/analytics/category-rated-areas", operationId: "get-category-rated-areas" },
];

export const DEFAULT_BASE_URL = "https://test.api.amadeus.com/v1";

export const ACCEPT_HEADER = "application/vnd.amadeus+json";

function parseBaseUrl(baseUrl: string): URL {
  const url = new URL(baseUrl);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  return url;
}

function buildUrl(baseUrl: string, path: string, query: Record<string, string | undefined>): string {
  const base = parseBaseUrl(baseUrl);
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

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function assertCoordinate(value: number, name: string, limit: number): number {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new Error(`${name} must be a finite number`);
  }
  if (value < -limit || value > limit) {
    throw new Error(`${name} must be between -${limit} and ${limit}`);
  }
  return value;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class LocationScoreClient {
  private readonly baseUrl: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = { Accept: ACCEPT_HEADER, ...(options.headers ?? {}) };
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

  /**
   * Returns the category scores (night life, restaurant, shopping, sight) of the areas
   * surrounding a coordinate, for several radii (GET /location/analytics/category-rated-areas).
   */
  async getCategoryRatedAreas(params: GetCategoryRatedAreasParams): Promise<CategoryRatedAreasCollection> {
    const latitude = assertCoordinate(params.latitude, "latitude", 90);
    const longitude = assertCoordinate(params.longitude, "longitude", 180);
    return this.request<CategoryRatedAreasCollection>("GET", "/location/analytics/category-rated-areas", {
      latitude: String(latitude),
      longitude: String(longitude),
    });
  }
}

export function createClient(options: ClientOptions = {}): LocationScoreClient {
  return new LocationScoreClient(options);
}
