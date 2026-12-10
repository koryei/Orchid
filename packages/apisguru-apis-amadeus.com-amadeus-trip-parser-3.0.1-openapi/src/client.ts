/**
 * Zero-dependency TypeScript SDK for the Amadeus Trip Parser API.
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export type DocumentEncoding = "BASE_64" | "BASE_64_URL";

export interface DocumentMetaData {
  documentType?: string;
  encoding?: DocumentEncoding;
  name?: string;
}

export interface DocumentEnvelope {
  metaData?: DocumentMetaData;
  payload?: string;
}

export interface Address {
  category?: string;
  cityName?: string;
  countryCode?: string;
  lines?: string[];
  postalBox?: string;
  postalCode?: string;
  state?: string;
  stateCode?: string;
  text?: string;
}

export interface Name {
  firstName?: string;
  lastName?: string;
  middleName?: string;
  prefix?: string;
  suffix?: string;
  title?: string;
}

export interface Stakeholder {
  age?: number;
  dateOfBirth?: string;
  id?: string;
  name?: Name;
  nationality?: string;
  passangerTypeCode?: string;
}

export interface FlightDesignator {
  carrierCode?: string;
  flightNumber?: string;
  operationalSuffix?: string;
}

export interface Carrier {
  name?: string;
}

export interface AirPoint {
  iataCode?: string;
  localDateTime?: string;
  terminal?: string;
  checkInEndTime?: string;
}

export interface AirProduct {
  air?: {
    aircraft?: { aircraftDescription?: string; aircraftType?: string };
    arrival?: AirPoint;
    departure?: AirPoint;
    confirmationNumber?: string;
    marketing?: { carrier?: Carrier; flightDesignator?: FlightDesignator };
    operating?: { carrier?: Carrier; flightDesignator?: FlightDesignator };
    seats?: Array<{ cabin?: string; number?: string }>;
    meal?: { code?: string; description?: string };
  };
}

export interface TripProduct {
  air?: AirProduct["air"];
  hotel?: Record<string, unknown>;
  car?: Record<string, unknown>;
  train?: Record<string, unknown>;
}

export interface TripEndPoint {
  address?: Address;
  iataCode?: string;
  localDateTime?: string;
  name?: string;
}

export interface Price {
  base?: string;
  currency?: string;
  total?: string;
  totalTaxes?: string;
}

export interface Trip {
  bookingDate?: string;
  bookingNumber?: string;
  creationDateTime?: string;
  description?: string;
  end?: TripEndPoint;
  price?: Price;
  products?: TripProduct[];
  provider?: string;
  reference?: string;
  stakeholders?: Stakeholder[];
  start?: TripEndPoint;
  title?: string;
  travelAgency?: {
    address?: Address;
    email?: { address?: string; category?: string };
    officeName?: string;
    phone?: { category?: string; countryCode?: string; number?: string };
  };
  type?: string;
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
  code?: number;
  detail?: string;
  source?: IssueSource;
  title?: string;
}

export interface TripParserResponse {
  data: Trip;
  warnings?: Warning[];
}

export interface ErrorPayload {
  errors?: Issue[];
}

export interface PostTripParserParams {
  document: DocumentEnvelope;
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
  { method: "POST", path: "/travel/trip-parser", operationId: "PostTripParserRequest" },
];

export const DEFAULT_BASE_URL = "https://test.api.amadeus.com/v3";

export const ACCEPT_HEADER = "application/vnd.amadeus+json";

export const CONTENT_TYPE_HEADER = "application/vnd.amadeus+json";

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

function assertDocument(document: DocumentEnvelope): DocumentEnvelope {
  if (!document || typeof document !== "object") {
    throw new Error("document must be an object");
  }
  const payload = document.payload;
  if (payload !== undefined && typeof payload !== "string") {
    throw new Error("document.payload must be a string");
  }
  const encoding = document.metaData?.encoding;
  if (encoding !== undefined && encoding !== "BASE_64" && encoding !== "BASE_64_URL") {
    throw new Error("document.metaData.encoding must be BASE_64 or BASE_64_URL");
  }
  return document;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class TripParserClient {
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

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, string | undefined>,
    body?: unknown
  ): Promise<T> {
    const url = buildUrl(this.baseUrl, path, query);
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.headers)) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      let payload: string | undefined;
      if (body !== undefined) {
        headers.set("Content-Type", CONTENT_TYPE_HEADER);
        payload = JSON.stringify(body);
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
   * Parses a travel document (PDF, HTML, EML) into a structured trip.
   * POST /travel/trip-parser
   */
  async postTripParser(params: PostTripParserParams): Promise<TripParserResponse> {
    const document = assertDocument(params.document);
    return this.request<TripParserResponse>("POST", "/travel/trip-parser", {}, document);
  }
}

export function createClient(options: ClientOptions = {}): TripParserClient {
  return new TripParserClient(options);
}
