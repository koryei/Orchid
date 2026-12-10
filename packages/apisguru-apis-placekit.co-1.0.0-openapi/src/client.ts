/**
 * Zero-dependency TypeScript SDK for the PlaceKit geocoding API.
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export type EntityType =
  | "airport"
  | "bus"
  | "city"
  | "country"
  | "street"
  | "tourism"
  | "townhall"
  | "train";

export type ResultType =
  | "airport"
  | "-airport"
  | "bus"
  | "-bus"
  | "city"
  | "-city"
  | "country"
  | "-country"
  | "street"
  | "-street"
  | "tourism"
  | "-tourism"
  | "townhall"
  | "-townhall"
  | "train"
  | "-train";

export type Language = "en" | "fr";

export interface Entity {
  administrative?: string;
  city?: string;
  country?: string;
  countrycode?: string;
  county?: string;
  highlight?: string;
  lat?: number;
  lng?: number;
  name?: string;
  population?: number;
  type?: EntityType;
  zipcode?: string[];
}

export interface SearchResults {
  maxResults?: number;
  query?: string;
  results?: Entity[];
  resultsCount?: number;
}

export interface ValidationError {
  location?: string;
  msg?: string;
  param?: string;
  value?: string;
}

export interface ValidationErrorResponse {
  errors?: ValidationError[];
  message?: string;
}

export interface ErrorResponse {
  message?: string;
  status?: number;
}

export interface QueryParameters {
  coordinates?: string;
  countries?: string[];
  countryByIP?: boolean;
  language?: Language;
  maxResults?: number;
  types?: ResultType[];
}

export interface SearchParams extends QueryParameters {
  query?: string;
}

export interface RateLimitInfo {
  limit: number | null;
  remaining: number | null;
  reset: number | null;
  retryAfter: number | null;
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

export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  readonly rateLimit: RateLimitInfo;

  constructor(message: string, status: number, body: unknown, rateLimit?: RateLimitInfo) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
    this.rateLimit = rateLimit ?? { limit: null, remaining: null, reset: null, retryAfter: null };
  }
}

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "POST", path: "/reverse", operationId: "reverse" },
  { method: "POST", path: "/search", operationId: "search" },
];

export const API_KEY_HEADER = "x-placekit-api-key";

const DEFAULT_BASE_URL = "https://api.placekit.co";

function toUrl(baseUrl: string): URL {
  const url = new URL(baseUrl);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  return url;
}

function buildUrl(baseUrl: string, path: string): string {
  const base = toUrl(baseUrl);
  const basePath = base.pathname.replace(/\/+$/, "");
  const rel = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${base.origin}${basePath}${rel}`);
  if (url.origin !== base.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  return url.toString();
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function headerNumber(headers: Headers, name: string): number | null {
  const raw = headers.get(name);
  if (raw === null || raw.trim() === "") return null;
  const parsed = Number(raw);
  return Number.isFinite(parsed) ? parsed : null;
}

function readRateLimit(headers: Headers): RateLimitInfo {
  return {
    limit: headerNumber(headers, "RateLimit-Limit"),
    remaining: headerNumber(headers, "RateLimit-Remaining"),
    reset: headerNumber(headers, "RateLimit-Reset"),
    retryAfter: headerNumber(headers, "Retry-After"),
  };
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function compactBody(payload: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(payload)) {
    if (value === undefined || value === null) continue;
    if (Array.isArray(value)) {
      if (value.length === 0) continue;
      out[key] = [...value];
      continue;
    }
    out[key] = value;
  }
  return out;
}

export class PlaceKitClient {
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

  private async request<T>(method: string, path: string, body: Record<string, unknown>): Promise<T> {
    const url = buildUrl(this.baseUrl, path);
    const payload = JSON.stringify(compactBody(body));
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      headers.set("Content-Type", "application/json");
      headers.set("Accept", "application/json");
      if (this.apiKey) {
        headers.set(API_KEY_HEADER, sanitizeHeaderValue(this.apiKey));
      }
      for (const [key, value] of Object.entries(this.headers)) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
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
        const rateLimit = readRateLimit(response.headers);
        if (response.ok) {
          return parsed as T;
        }
        const retryable =
          response.status === 429 ||
          response.status === 502 ||
          response.status === 503 ||
          response.status === 504;
        if (retryable && attempt < this.maxRetries) {
          const retryAfter = rateLimit.retryAfter ?? 0;
          const wait = retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : this.baseDelayMs * (attempt + 1);
          await delay(wait);
          continue;
        }
        throw new ApiError(`HTTP ${response.status}`, response.status, parsed, rateLimit);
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

  /** Reverse geocoding search around coordinates (POST /reverse). */
  async reverse(params: QueryParameters = {}): Promise<SearchResults> {
    return this.request<SearchResults>("POST", "/reverse", {
      coordinates: params.coordinates,
      countries: params.countries,
      countryByIP: params.countryByIP,
      language: params.language,
      maxResults: params.maxResults,
      types: params.types,
    });
  }

  /** Forward geocoding search for a textual query (POST /search). */
  async search(params: SearchParams = {}): Promise<SearchResults> {
    return this.request<SearchResults>("POST", "/search", {
      query: params.query,
      coordinates: params.coordinates,
      countries: params.countries,
      countryByIP: params.countryByIP,
      language: params.language,
      maxResults: params.maxResults,
      types: params.types,
    });
  }
}

export function createClient(options: ClientOptions = {}): PlaceKitClient {
  return new PlaceKitClient(options);
}
