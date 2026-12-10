/**
 * Zero-dependency TypeScript SDK for the Amadeus Hotel Name Autocomplete API.
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export type HotelSubType = "HOTEL_LEISURE" | "HOTEL_GDS";

export interface LocationAddress {
  cityName: string;
  countryCode: string;
  stateCode?: string;
}

export interface LocationGeoCode {
  latitude: number;
  longitude: number;
}

export interface HotelLocation {
  id: number;
  type: string;
  name: string;
  iataCode: string;
  hotelIds: string[];
  subType: HotelSubType;
  address?: LocationAddress;
  geoCode?: LocationGeoCode;
  relevance?: number;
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

export interface HotelNameAutocompleteResponse {
  data: HotelLocation[];
}

export interface GetHotelsParams {
  /** Location query keyword (4-40 chars). Required by the API. */
  keyword: string;
  /** Category of search; repeat the query parameter for several values. Required by the API. */
  subType: HotelSubType[];
  /** Country code in ISO 3166-1 alpha-2 format. */
  countryCode?: string;
  /** Result language in ISO 639-1 format (defaults to EN server side). */
  lang?: string;
  /** Number of results requested, 1 to 20. */
  max?: number;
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
  { method: "GET", path: "/reference-data/locations/hotel", operationId: "gethotels" },
];

const DEFAULT_BASE_URL = "https://test.api.amadeus.com/v1";

const KEYWORD_PATTERN = /^[A-Za-z0-9 *'-]{4,40}$/;
const COUNTRY_CODE_PATTERN = /^[A-Za-z]{2}$/;
const SUB_TYPES: readonly HotelSubType[] = ["HOTEL_LEISURE", "HOTEL_GDS"];

function assertSafeBaseUrl(baseUrl: string): URL {
  const url = new URL(baseUrl);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  return url;
}

function buildUrl(baseUrl: string, path: string, query: Record<string, string | string[] | undefined>): string {
  const base = assertSafeBaseUrl(baseUrl);
  const basePath = base.pathname.replace(/\/+$/, "");
  const rel = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${base.origin}${basePath}${rel}`);
  if (url.origin !== base.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === "") continue;
    if (Array.isArray(value)) {
      for (const item of value) {
        url.searchParams.append(key, item);
      }
    } else {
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

function validateParams(params: GetHotelsParams): GetHotelsParams {
  if (typeof params.keyword !== "string" || !KEYWORD_PATTERN.test(params.keyword)) {
    throw new Error("keyword must be 4-40 characters matching ^[A-Za-z0-9 *'-]{4,40}$");
  }
  if (!Array.isArray(params.subType) || params.subType.length === 0) {
    throw new Error("subType must contain at least one of HOTEL_LEISURE, HOTEL_GDS");
  }
  for (const subType of params.subType) {
    if (!SUB_TYPES.includes(subType)) {
      throw new Error(`unsupported subType: ${String(subType)}`);
    }
  }
  if (params.countryCode !== undefined && !COUNTRY_CODE_PATTERN.test(params.countryCode)) {
    throw new Error("countryCode must be a 2 letter ISO 3166-1 alpha-2 code");
  }
  if (params.lang !== undefined && !COUNTRY_CODE_PATTERN.test(params.lang)) {
    throw new Error("lang must be a 2 letter ISO 639-1 code");
  }
  if (params.max !== undefined) {
    if (!Number.isInteger(params.max) || params.max < 1 || params.max > 20) {
      throw new Error("max must be an integer between 1 and 20");
    }
  }
  return params;
}

export class HotelNameAutocompleteClient {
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
    path: string,
    query: Record<string, string | string[] | undefined>
  ): Promise<T> {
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
   * Returns a list of hotels matching a given keyword
   * (GET /reference-data/locations/hotel).
   */
  async getHotels(params: GetHotelsParams): Promise<HotelNameAutocompleteResponse> {
    const valid = validateParams(params);
    return this.request<HotelNameAutocompleteResponse>("GET", "/reference-data/locations/hotel", {
      keyword: valid.keyword,
      subType: valid.subType,
      countryCode: valid.countryCode,
      lang: valid.lang,
      max: valid.max === undefined ? undefined : String(valid.max),
    });
  }
}

export function createClient(options: ClientOptions = {}): HotelNameAutocompleteClient {
  return new HotelNameAutocompleteClient(options);
}
