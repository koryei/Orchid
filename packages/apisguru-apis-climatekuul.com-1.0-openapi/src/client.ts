/**
 * Zero-dependency TypeScript SDK for the climateKuul live footprint API.
 * Uses only Web Standards: fetch, URL, Headers, URLSearchParams, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Scalar value accepted by an `application/x-www-form-urlencoded` body. */
export type FormValue = string | number | boolean;

/** Form encoded request body; undefined members are omitted. */
export type FormBody = Record<string, FormValue | undefined>;

/** Parsed response payload returned by the API. */
export type ApiResult = Record<string, unknown> | string | undefined;

export interface Leg {
  origin_airport_code: string;
  destination_airport_code: string;
  travel_class: string;
}

export interface AirTravelMultilegRequest {
  travel_mode: string;
  legs_count: string;
  leg1: Leg;
  leg2: Leg;
  leg3: Leg;
  number_of_passengers: string;
  apiKey_l1: string;
  apiKey_l2: string;
  contactFirstName: string;
  contactLastName: string;
  contactEmail: string;
}

export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

export interface ClientOptions extends RetryOptions {
  baseUrl?: string;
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
  { method: "POST", path: "/airtravelCoordinates", operationId: "airtravelCoordinates" },
  { method: "PATCH", path: "/airtravelCoordinates/confirmCarbonOffset", operationId: "confirmCarbonOffset4" },
  { method: "PATCH", path: "/airtravelCoordinates/confirmPayment", operationId: "confirmPayment4" },
  { method: "PATCH", path: "/airtravelCoordinates/confirmPlanting", operationId: "confirmsPlanting4" },
  { method: "PATCH", path: "/airtravelCoordinates/confirmTransaction", operationId: "confirmPaymentOfTransaction4" },
  { method: "POST", path: "/airtravelMultileg", operationId: "airtravelMultileg" },
  { method: "PATCH", path: "/airtravelMultileg/confirmCarbonOffset", operationId: "confirmCarbonOffset3" },
  { method: "PATCH", path: "/airtravelMultileg/confirmPayment", operationId: "confirmPayment3" },
  { method: "PATCH", path: "/airtravelMultileg/confirmPlanting", operationId: "confirmsPlanting3" },
  { method: "PATCH", path: "/airtravelMultileg/confirmTransaction", operationId: "confirmPaymentOfTransaction3" },
  { method: "POST", path: "/ecommerceDelivery", operationId: "ecommerceDelivery" },
  { method: "PATCH", path: "/ecommerceDelivery/confirmCarbonOffset", operationId: "confirmCarbonOffset1" },
  { method: "PATCH", path: "/ecommerceDelivery/confirmPayment", operationId: "confirmPayment1" },
  { method: "PATCH", path: "/ecommerceDelivery/confirmPlanting", operationId: "confirmsPlanting2" },
  { method: "PATCH", path: "/ecommerceDelivery/confirmTransaction", operationId: "confirmPaymentOfTransaction1" },
  { method: "POST", path: "/requestApiKey", operationId: "requestApiKey" },
  { method: "POST", path: "/roadDistance", operationId: "roadDistance" },
  { method: "PATCH", path: "/roadDistance/confirmCarbonOffset", operationId: "confirmCarbonOffset5" },
  { method: "PATCH", path: "/roadDistance/confirmPayment", operationId: "confirmPayment5" },
  { method: "PATCH", path: "/roadDistance/confirmPlanting", operationId: "confirmsPlanting5" },
  { method: "PATCH", path: "/roadDistance/confirmTransaction", operationId: "confirmPaymentOfTransaction5" },
  { method: "POST", path: "/urbanDelivery", operationId: "urbanDelivery" },
  { method: "PATCH", path: "/urbanDelivery/confirmCarbonOffset", operationId: "confirmCarbonOffset" },
  { method: "PATCH", path: "/urbanDelivery/confirmPayment", operationId: "confirmPayment" },
  { method: "PATCH", path: "/urbanDelivery/confirmPlanting", operationId: "confirmsPlanting" },
  { method: "PATCH", path: "/urbanDelivery/confirmTransaction", operationId: "confirmPaymentOfTransaction" },
];

export const DEFAULT_BASE_URL = "http://api.climatekuul.com:8000/footprint";

function resolveBase(baseUrl: string): URL {
  const url = new URL(baseUrl);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  return url;
}

function buildUrl(baseUrl: string, path: string): string {
  const base = resolveBase(baseUrl);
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

function encodeForm(body: object): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(body)) {
    if (value !== undefined) {
      params.set(key, String(value));
    }
  }
  return params.toString();
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class FootprintClient {
  private readonly baseUrl: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  private async request(method: string, path: string, payload?: object, isJson = false): Promise<ApiResult> {
    const url = buildUrl(this.baseUrl, path);
    let body: string | undefined;
    let contentType: string | undefined;
    if (payload !== undefined) {
      if (isJson) {
        body = JSON.stringify(payload);
        contentType = "application/json";
      } else {
        body = encodeForm(payload);
        contentType = "application/x-www-form-urlencoded";
      }
    }

    for (let attempt = 0; ; attempt++) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.headers)) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      if (contentType !== undefined) {
        headers.set("Content-Type", contentType);
      }
      headers.set("Accept", "application/json");
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const response = await this.fetchFn(url, { method, headers, body, signal: controller.signal });
        const text = await response.text();
        let parsed: unknown;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text) as unknown;
          } catch {
            if (response.ok) {
              throw new ApiError(`Malformed JSON response (${response.status})`, response.status, text);
            }
            parsed = text;
          }
        }
        if (response.ok) {
          return parsed as ApiResult;
        }
        const retryable =
          response.status === 429 ||
          response.status === 502 ||
          response.status === 503 ||
          response.status === 504;
        if (retryable && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const wait =
            retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : this.baseDelayMs * (attempt + 1);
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
  }

  private form(method: string, path: string, body: object): Promise<ApiResult> {
    return this.request(method, path, body);
  }

  /** POST /airtravelCoordinates */
  airtravelCoordinates(body: object): Promise<ApiResult> {
    return this.form("POST", "/airtravelCoordinates", body);
  }

  /** PATCH /airtravelCoordinates/confirmCarbonOffset */
  airtravelCoordinatesConfirmCarbonOffset(body: object): Promise<ApiResult> {
    return this.form("PATCH", "/airtravelCoordinates/confirmCarbonOffset", body);
  }

  /** PATCH /airtravelCoordinates/confirmPayment */
  airtravelCoordinatesConfirmPayment(body: object): Promise<ApiResult> {
    return this.form("PATCH", "/airtravelCoordinates/confirmPayment", body);
  }

  /** PATCH /airtravelCoordinates/confirmPlanting */
  airtravelCoordinatesConfirmPlanting(body: object): Promise<ApiResult> {
    return this.form("PATCH", "/airtravelCoordinates/confirmPlanting", body);
  }

  /** PATCH /airtravelCoordinates/confirmTransaction */
  airtravelCoordinatesConfirmTransaction(body: object): Promise<ApiResult> {
    return this.form("PATCH", "/airtravelCoordinates/confirmTransaction", body);
  }

  /** POST /airtravelMultileg */
  airtravelMultileg(body: AirTravelMultilegRequest): Promise<ApiResult> {
    return this.request("POST", "/airtravelMultileg", body, true);
  }

  /** PATCH /airtravelMultileg/confirmCarbonOffset */
  airtravelMultilegConfirmCarbonOffset(body: object): Promise<ApiResult> {
    return this.form("PATCH", "/airtravelMultileg/confirmCarbonOffset", body);
  }

  /** PATCH /airtravelMultileg/confirmPayment */
  airtravelMultilegConfirmPayment(body: object): Promise<ApiResult> {
    return this.form("PATCH", "/airtravelMultileg/confirmPayment", body);
  }

  /** PATCH /airtravelMultileg/confirmPlanting */
  airtravelMultilegConfirmPlanting(body: object): Promise<ApiResult> {
    return this.form("PATCH", "/airtravelMultileg/confirmPlanting", body);
  }

  /** PATCH /airtravelMultileg/confirmTransaction */
  airtravelMultilegConfirmTransaction(body: object): Promise<ApiResult> {
    return this.form("PATCH", "/airtravelMultileg/confirmTransaction", body);
  }

  /** POST /ecommerceDelivery */
  ecommerceDelivery(body: object): Promise<ApiResult> {
    return this.form("POST", "/ecommerceDelivery", body);
  }

  /** PATCH /ecommerceDelivery/confirmCarbonOffset */
  ecommerceDeliveryConfirmCarbonOffset(body: object): Promise<ApiResult> {
    return this.form("PATCH", "/ecommerceDelivery/confirmCarbonOffset", body);
  }

  /** PATCH /ecommerceDelivery/confirmPayment */
  ecommerceDeliveryConfirmPayment(body: object): Promise<ApiResult> {
    return this.form("PATCH", "/ecommerceDelivery/confirmPayment", body);
  }

  /** PATCH /ecommerceDelivery/confirmPlanting */
  ecommerceDeliveryConfirmPlanting(body: object): Promise<ApiResult> {
    return this.form("PATCH", "/ecommerceDelivery/confirmPlanting", body);
  }

  /** PATCH /ecommerceDelivery/confirmTransaction */
  ecommerceDeliveryConfirmTransaction(body: object): Promise<ApiResult> {
    return this.form("PATCH", "/ecommerceDelivery/confirmTransaction", body);
  }

  /** POST /requestApiKey */
  requestApiKey(body: object): Promise<ApiResult> {
    return this.form("POST", "/requestApiKey", body);
  }

  /** POST /roadDistance */
  roadDistance(body: object): Promise<ApiResult> {
    return this.form("POST", "/roadDistance", body);
  }

  /** PATCH /roadDistance/confirmCarbonOffset */
  roadDistanceConfirmCarbonOffset(body: object): Promise<ApiResult> {
    return this.form("PATCH", "/roadDistance/confirmCarbonOffset", body);
  }

  /** PATCH /roadDistance/confirmPayment */
  roadDistanceConfirmPayment(body: object): Promise<ApiResult> {
    return this.form("PATCH", "/roadDistance/confirmPayment", body);
  }

  /** PATCH /roadDistance/confirmPlanting */
  roadDistanceConfirmPlanting(body: object): Promise<ApiResult> {
    return this.form("PATCH", "/roadDistance/confirmPlanting", body);
  }

  /** PATCH /roadDistance/confirmTransaction */
  roadDistanceConfirmTransaction(body: object): Promise<ApiResult> {
    return this.form("PATCH", "/roadDistance/confirmTransaction", body);
  }

  /** POST /urbanDelivery */
  urbanDelivery(body: object): Promise<ApiResult> {
    return this.form("POST", "/urbanDelivery", body);
  }

  /** PATCH /urbanDelivery/confirmCarbonOffset */
  urbanDeliveryConfirmCarbonOffset(body: object): Promise<ApiResult> {
    return this.form("PATCH", "/urbanDelivery/confirmCarbonOffset", body);
  }

  /** PATCH /urbanDelivery/confirmPayment */
  urbanDeliveryConfirmPayment(body: object): Promise<ApiResult> {
    return this.form("PATCH", "/urbanDelivery/confirmPayment", body);
  }

  /** PATCH /urbanDelivery/confirmPlanting */
  urbanDeliveryConfirmPlanting(body: object): Promise<ApiResult> {
    return this.form("PATCH", "/urbanDelivery/confirmPlanting", body);
  }

  /** PATCH /urbanDelivery/confirmTransaction */
  urbanDeliveryConfirmTransaction(body: object): Promise<ApiResult> {
    return this.form("PATCH", "/urbanDelivery/confirmTransaction", body);
  }
}

export function createClient(options: ClientOptions = {}): FootprintClient {
  return new FootprintClient(options);
}
