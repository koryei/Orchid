/**
 * Zero-dependency TypeScript SDK for the Where to Credit API.
 *
 * Mileage earning calculations for frequent flyer programs around the world.
 * Uses only Web Standards: fetch, URL, Headers and AbortController.
 */

/** One operation of the OpenAPI document. */
export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** A supported frequent flyer program. */
export interface Program {
  /** Two-letter IATA carrier codes associated with the program. */
  airlines?: string[] | null;
  /** Name of the unit of a mile or point. */
  denomination?: string | null;
  /** Full name of the program including the airline, if applicable. */
  fullName?: string | null;
  /** Unique identifier for the program. */
  id?: string | null;
  /** Name of the program. */
  programName?: string | null;
  /** Name of each tier level for the program. */
  tierNames?: string[] | null;
}

/** A single flight segment; every transfer or stopover is its own segment. */
export interface Segment {
  /** Single-letter booking class used to determine the earning rate. */
  bookingClass: string;
  /** Two-letter IATA carrier code for the marketing airline. */
  carrier: string;
  /** Departure date, used to pick the earnings chart in effect. */
  departure?: string | null;
  /** Three-letter IATA airport code of the destination. */
  destination: string;
  /** Segment distance in miles; computed from origin/destination when absent. */
  distance?: number | null;
  /** Airline flight identifier, used by flight-number-restricted charts. */
  flightNumber?: number | null;
  /** Two-letter IATA carrier code for the operating airline. */
  operatingCarrier?: string | null;
  /** Three-letter IATA airport code of the origin. */
  origin: string;
}

/** One itinerary to calculate miles for. */
export interface Itinerary {
  /** Amount in USD used for revenue program earning (default 0). */
  baseFareUSD?: number;
  /** Caller-supplied identifier echoed back in the result. */
  id?: string | null;
  /** Segments of the itinerary. */
  segments: Segment[];
  /** Two-letter IATA ticketing carrier code; enables revenue programs. */
  ticketingCarrier?: string | null;
}

/** Miles earned for one frequent flyer program. */
export interface CalculateItineraryProgramResult {
  /** IATA carrier codes associated with the program. */
  airlines?: string[] | null;
  /** Unique identifier for the program. */
  id?: string | null;
  /** Program name. */
  name?: string | null;
  /** Whether revenue-based earning was applied. */
  revenueBased?: boolean;
  /** Whether unpublished earning rates may have reduced the value. */
  unpublished?: boolean;
  /** Total redeemable miles or points earned. */
  value?: number;
}

/** Calculation totals for one itinerary. */
export interface CalculateItineraryResult {
  /** Identifier of the itinerary this result belongs to. */
  id?: string | null;
  /** Total miles earned per program. */
  totals?: CalculateItineraryProgramResult[] | null;
}

/** Result envelope for a single itinerary calculation. */
export interface CalculateResult {
  /** Error message when the calculation failed. */
  errorMessage?: string | null;
  /** Whether the calculation succeeded. */
  success?: boolean;
  value?: CalculateItineraryResult;
}

export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

export interface ClientOptions extends RetryOptions {
  baseUrl?: string;
  /** Value for the `Authorization-Token` header (subscribers only). */
  apiKey?: string;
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
  { method: "POST", path: "/api/1.0/calculate", operationId: "Calculate_Calculate" },
  { method: "GET", path: "/api/1.0/programs", operationId: "Programs_GetPrograms" },
];

export const DEFAULT_BASE_URL = "https://www.wheretocredit.com";

const API_KEY_HEADER = "Authorization-Token";

function buildUrl(baseUrl: string, path: string): string {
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

function decodeBody(text: string, contentType: string, status: number, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  const looksJson = contentType.toLowerCase().includes("json") || /^\s*[[{]/.test(text);
  if (!looksJson) {
    return text;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError(`Malformed JSON response (${status})`, status, text);
    }
    return text;
  }
}

/** Client for the Where to Credit API. */
export class WhereToCreditClient {
  private readonly baseUrl: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = { ...(options.headers ?? {}) };
    if (options.apiKey) {
      this.headers[API_KEY_HEADER] = options.apiKey;
    }
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 30_000;
  }

  private async request<T>(method: string, path: string, body?: unknown): Promise<T> {
    const url = buildUrl(this.baseUrl, path);
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      for (const [name, value] of Object.entries(this.headers)) {
        headers.set(name, sanitizeHeaderValue(value));
      }
      let payload: string | undefined;
      if (body !== undefined) {
        headers.set("Content-Type", "application/json");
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
        const parsed = decodeBody(text, response.headers.get("Content-Type") ?? "", response.status, response.ok);
        if (response.ok) {
          return parsed as T;
        }
        const retryable =
          response.status === 429 || response.status === 502 || response.status === 503 || response.status === 504;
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

  /** List all supported frequent flyer programs (GET /api/1.0/programs). */
  getPrograms(): Promise<Program[]> {
    return this.request<Program[]>("GET", "/api/1.0/programs");
  }

  /**
   * Calculate miles earned for every frequent flyer program for each itinerary
   * (POST /api/1.0/calculate). Individual results can still report failure.
   */
  calculate(itineraries: Itinerary[]): Promise<CalculateResult[]> {
    return this.request<CalculateResult[]>("POST", "/api/1.0/calculate", itineraries);
  }
}

export function createClient(options: ClientOptions = {}): WhereToCreditClient {
  return new WhereToCreditClient(options);
}
