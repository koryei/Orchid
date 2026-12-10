/**
 * Zero-dependency TypeScript SDK for the Amadeus Flight Delay Prediction API.
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export type PredictionResultType =
  | "LESS_THAN_30_MINUTES"
  | "BETWEEN_30_AND_60_MINUTES"
  | "BETWEEN_60_AND_120_MINUTES"
  | "OVER_120_MINUTES_OR_CANCELLED";

export interface DelayPrediction {
  id?: string;
  probability?: string;
  result?: PredictionResultType;
  subType?: string;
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

export interface Prediction {
  data?: DelayPrediction[];
  meta?: CollectionMeta;
}

export interface FlightDelayPredictionParams {
  originLocationCode: string;
  destinationLocationCode: string;
  departureDate: string;
  departureTime: string;
  arrivalDate: string;
  arrivalTime: string;
  aircraftCode: string;
  carrierCode: string;
  flightNumber: string;
  duration: string;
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
  { method: "GET", path: "/travel/predictions/flight-delay", operationId: "getFlightDelayPrediction" },
];

const DEFAULT_BASE_URL = "https://test.api.amadeus.com/v1";

const IATA_LOCATION_PATTERN = /^[A-Z]{3}$/;
const AIRCRAFT_CODE_PATTERN = /^[a-zA-Z0-9]{3}$/;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const TIME_PATTERN = /^\d{2}:\d{2}:\d{2}$/;
const DURATION_PATTERN = /^P(?=\d|T\d)(\d+Y)?(\d+M)?(\d+W)?(\d+D)?(T(?=\d)(\d+H)?(\d+M)?(\d+S)?)?$/;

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

function requireMatch(value: string, pattern: RegExp, name: string, hint: string): string {
  if (!value) {
    throw new Error(`${name} is required`);
  }
  if (!pattern.test(value)) {
    throw new Error(`${name} ${hint}`);
  }
  return value;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class FlightDelayPredictionClient {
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

  /**
   * Returns the delay segment where the flight is likely to lay
   * (GET /travel/predictions/flight-delay).
   */
  async getFlightDelayPrediction(params: FlightDelayPredictionParams): Promise<Prediction> {
    const originLocationCode = requireMatch(
      params.originLocationCode,
      IATA_LOCATION_PATTERN,
      "originLocationCode",
      "must be a 3 letter IATA code"
    );
    const destinationLocationCode = requireMatch(
      params.destinationLocationCode,
      IATA_LOCATION_PATTERN,
      "destinationLocationCode",
      "must be a 3 letter IATA code"
    );
    const departureDate = requireMatch(params.departureDate, DATE_PATTERN, "departureDate", "must be YYYY-MM-DD");
    const departureTime = requireMatch(params.departureTime, TIME_PATTERN, "departureTime", "must be HH:MM:SS");
    const arrivalDate = requireMatch(params.arrivalDate, DATE_PATTERN, "arrivalDate", "must be YYYY-MM-DD");
    const arrivalTime = requireMatch(params.arrivalTime, TIME_PATTERN, "arrivalTime", "must be HH:MM:SS");
    const aircraftCode = requireMatch(
      params.aircraftCode,
      AIRCRAFT_CODE_PATTERN,
      "aircraftCode",
      "must be a 3 character alphanumeric IATA aircraft code"
    );
    if (!params.carrierCode) {
      throw new Error("carrierCode is required");
    }
    if (params.carrierCode.length > 2) {
      throw new Error("carrierCode must be at most 2 characters");
    }
    if (!params.flightNumber) {
      throw new Error("flightNumber is required");
    }
    if (params.flightNumber.length > 4) {
      throw new Error("flightNumber must be at most 4 characters");
    }
    const duration = requireMatch(
      params.duration,
      DURATION_PATTERN,
      "duration",
      "must be an ISO 8601 duration such as PT31H10M"
    );

    return this.request<Prediction>("GET", "/travel/predictions/flight-delay", {
      originLocationCode,
      destinationLocationCode,
      departureDate,
      departureTime,
      arrivalDate,
      arrivalTime,
      aircraftCode,
      carrierCode: params.carrierCode,
      flightNumber: params.flightNumber,
      duration,
    });
  }
}

export function createClient(options: ClientOptions = {}): FlightDelayPredictionClient {
  return new FlightDelayPredictionClient(options);
}
