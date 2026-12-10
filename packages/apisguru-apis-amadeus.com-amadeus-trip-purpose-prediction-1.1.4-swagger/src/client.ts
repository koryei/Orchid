/**
 * Zero-dependency TypeScript SDK for the Amadeus Trip Purpose Prediction API.
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export type PredictionResultType = "BUSINESS" | "LEISURE";

export interface Defaults {
  searchDate?: string;
}

export interface Links {
  related?: string;
  self?: string;
  type?: string;
}

export interface Meta {
  defaults?: Defaults;
  links?: Links;
}

export interface PurposePrediction {
  id?: string;
  probability?: string;
  result?: PredictionResultType;
  subType?: string;
  type?: string;
}

export interface Prediction {
  data?: PurposePrediction;
  meta?: Meta;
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

export interface GetTripPurposePredictionParams {
  originLocationCode: string;
  destinationLocationCode: string;
  departureDate: string;
  returnDate: string;
  searchDate?: string;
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
  { method: "GET", path: "/travel/predictions/trip-purpose", operationId: "getTripPurposePrediction" },
];

const DEFAULT_BASE_URL = "https://test.api.amadeus.com/v1";

const IATA_PATTERN = /^[A-Z]{3}$/;

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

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

function validateIata(value: string, field: string): void {
  if (!value) {
    throw new Error(`${field} is required`);
  }
  if (!IATA_PATTERN.test(value)) {
    throw new Error(`${field} must be a 3-letter uppercase IATA code`);
  }
}

function validateDate(value: string, field: string): void {
  if (!value) {
    throw new Error(`${field} is required`);
  }
  if (!DATE_PATTERN.test(value)) {
    throw new Error(`${field} must use the ISO 8601 YYYY-MM-DD format`);
  }
}

export class TripPurposePredictionClient {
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

  /** Returns the forecast purpose of a trip (GET /travel/predictions/trip-purpose). */
  async getTripPurposePrediction(params: GetTripPurposePredictionParams): Promise<Prediction> {
    validateIata(params.originLocationCode, "originLocationCode");
    validateIata(params.destinationLocationCode, "destinationLocationCode");
    validateDate(params.departureDate, "departureDate");
    validateDate(params.returnDate, "returnDate");
    if (params.searchDate !== undefined) {
      validateDate(params.searchDate, "searchDate");
    }
    return this.request<Prediction>("GET", "/travel/predictions/trip-purpose", {
      originLocationCode: params.originLocationCode,
      destinationLocationCode: params.destinationLocationCode,
      departureDate: params.departureDate,
      returnDate: params.returnDate,
      searchDate: params.searchDate,
    });
  }
}

export function createClient(options: ClientOptions = {}): TripPurposePredictionClient {
  return new TripPurposePredictionClient(options);
}
