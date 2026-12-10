/**
 * Zero-dependency TypeScript SDK for the Amadeus Travel Recommendations API.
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

export interface RecommendedLocation {
  geoCode?: GeoCode;
  iataCode?: string;
  name?: string;
  subtype?: string;
  relevance?: number;
  type?: string;
}

export interface Links {
  self?: string;
}

export interface Meta {
  count?: number;
  links?: Links;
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

export interface RecommendedLocationsResponse {
  data: RecommendedLocation[];
  meta?: Meta;
  warnings?: Issue[];
}

export interface GetRecommendedLocationsParams {
  /** City used by the algorithm to recommend new destinations, comma separated (IATA codes). */
  cityCodes: string;
  /** Origin country of the traveler, ISO 3166-1 alpha-2 (e.g. FR). */
  travelerCountryCode?: string;
  /** Countries the traveler wants to visit, comma separated ISO 3166-1 alpha-2 codes. */
  destinationCountryCodes?: string;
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
  { method: "GET", path: "/reference-data/recommended-locations", operationId: "getRecommendedLocation" },
];

const DEFAULT_BASE_URL = "https://test.api.amadeus.com/v1";

const CITY_CODES_PATTERN = /^[A-Za-z0-9]+(?:,[A-Za-z0-9]+)*$/;
const COUNTRY_CODE_PATTERN = /^[A-Za-z]{2}$/;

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

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function assertCityCodes(cityCodes: string): void {
  if (!CITY_CODES_PATTERN.test(cityCodes)) {
    throw new Error("cityCodes must be a comma separated list of IATA city codes");
  }
}

function assertCountryCode(value: string, field: string): void {
  if (!COUNTRY_CODE_PATTERN.test(value)) {
    throw new Error(`${field} must be a 2-letter ISO 3166-1 alpha-2 country code`);
  }
}

function assertCountryCodeList(value: string): void {
  for (const code of value.split(",")) {
    assertCountryCode(code.trim(), "destinationCountryCodes");
  }
}

export class TravelRecommendationsClient {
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
    const lastError: unknown = new Error("Request failed");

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
   * Returns recommended destinations for the given city codes
   * (GET /reference-data/recommended-locations).
   */
  async getRecommendedLocations(
    params: GetRecommendedLocationsParams
  ): Promise<RecommendedLocationsResponse> {
    const { cityCodes, travelerCountryCode, destinationCountryCodes } = params;
    if (cityCodes === undefined || cityCodes === "") {
      throw new Error("cityCodes is required");
    }
    assertCityCodes(cityCodes);
    if (travelerCountryCode !== undefined && travelerCountryCode !== "") {
      assertCountryCode(travelerCountryCode, "travelerCountryCode");
    }
    if (destinationCountryCodes !== undefined && destinationCountryCodes !== "") {
      assertCountryCodeList(destinationCountryCodes);
    }
    return this.request<RecommendedLocationsResponse>("GET", "/reference-data/recommended-locations", {
      cityCodes,
      travelerCountryCode,
      destinationCountryCodes,
    });
  }
}

export function createClient(options: ClientOptions = {}): TravelRecommendationsClient {
  return new TravelRecommendationsClient(options);
}
