/**
 * Zero-dependency TypeScript SDK for the Amadeus Flight Order Management API.
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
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

export interface AssociatedRecord {
  creationDate?: string;
  originSystemCode?: string;
  reference?: string;
  flightOfferId?: string;
}

export interface LocationValue {
  cityCode?: string;
  countryCode?: string;
}

export interface Dictionaries {
  aircraft?: Record<string, string>;
  carriers?: Record<string, string>;
  currencies?: Record<string, string>;
  locations?: Record<string, LocationValue>;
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

export interface FlightOrder {
  type?: string;
  id?: string;
  queuingOfficeId?: string;
  ownerOfficeId?: string;
  associatedRecords?: AssociatedRecord[];
  contacts?: unknown[];
  flightOffers?: unknown[];
  formOfIdentifications?: unknown[];
  formOfPayments?: unknown[];
  travelers?: unknown[];
  tickets?: unknown[];
  remarks?: unknown;
  ticketingAgreement?: unknown;
  automatedProcess?: unknown[];
}

export interface FlightOrderResponse {
  data: FlightOrder;
  dictionaries?: Dictionaries;
  meta?: CollectionMeta;
  warnings?: Issue[];
}

export interface FlightOrderIdParams {
  flightOrderId: string;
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
  { method: "GET", path: "/booking/flight-orders/{flight-orderId}", operationId: "getFlightOrder" },
  { method: "DELETE", path: "/booking/flight-orders/{flight-orderId}", operationId: "cancelFlightOrder" },
];

const DEFAULT_BASE_URL = "https://test.api.amadeus.com/v1";

function assertSafeBaseUrl(baseUrl: string): URL {
  const url = new URL(baseUrl);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  return url;
}

function sanitizePathParam(value: string): string {
  if (value.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  if (value.includes("..") || value.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${value}`);
  }
  // Slashes are legitimately part of Amadeus order ids and are percent-encoded
  // here, so they can never introduce an extra path segment.
  return encodeURIComponent(value);
}

function buildUrl(baseUrl: string, template: string, pathParams: Record<string, string>): string {
  const base = assertSafeBaseUrl(baseUrl);
  const resolved = template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const raw = pathParams[key];
    if (raw === undefined) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return sanitizePathParam(raw);
  });
  const basePath = base.pathname.replace(/\/+$/, "");
  const rel = resolved.startsWith("/") ? resolved : `/${resolved}`;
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

export class FlightOrderManagementClient {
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

  private async request<T>(method: string, path: string, pathParams: Record<string, string>): Promise<T> {
    const url = buildUrl(this.baseUrl, path, pathParams);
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

  /** Retrieve a given flight order (GET /booking/flight-orders/{flight-orderId}). */
  async getFlightOrder(params: FlightOrderIdParams): Promise<FlightOrderResponse> {
    return this.request<FlightOrderResponse>("GET", "/booking/flight-orders/{flight-orderId}", {
      "flight-orderId": params.flightOrderId,
    });
  }

  /** Cancel a given flight order (DELETE /booking/flight-orders/{flight-orderId}). */
  async cancelFlightOrder(params: FlightOrderIdParams): Promise<void> {
    await this.request<unknown>("DELETE", "/booking/flight-orders/{flight-orderId}", {
      "flight-orderId": params.flightOrderId,
    });
  }
}

export function createClient(options: ClientOptions = {}): FlightOrderManagementClient {
  return new FlightOrderManagementClient(options);
}
