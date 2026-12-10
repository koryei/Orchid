/**
 * Zero-dependency TypeScript SDK for the Amentum Gravity API (EGM2008).
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export interface ScalarQuantity {
  units?: string;
  value?: number;
}

export interface GeoidHeight {
  height?: ScalarQuantity;
}

export interface GravityAnomaly {
  eta?: ScalarQuantity;
  gravity_anomaly?: ScalarQuantity;
  xi?: ScalarQuantity;
}

export interface CoordinateParams {
  latitude: number;
  longitude: number;
}

export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

export interface ClientOptions extends RetryOptions {
  apiKey?: string;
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
  {
    method: "GET",
    path: "/egm2008/geoid_height",
    operationId: "app.api_egm2008.endpoints.EGM2008.calculate_height",
  },
  {
    method: "GET",
    path: "/egm2008/gravity_anomaly",
    operationId: "app.api_egm2008.endpoints.EGM2008.calculate_anomaly",
  },
];

export const DEFAULT_BASE_URL = "https://gravity.amentum.io";

export function assertCoordinates(params: CoordinateParams): CoordinateParams {
  const { latitude, longitude } = params;
  if (typeof latitude !== "number" || !Number.isFinite(latitude)) {
    throw new Error("latitude must be a finite number");
  }
  if (typeof longitude !== "number" || !Number.isFinite(longitude)) {
    throw new Error("longitude must be a finite number");
  }
  if (latitude < -90 || latitude > 90) {
    throw new Error("latitude must be between -90 and 90 degrees");
  }
  if (longitude < -180 || longitude > 180) {
    throw new Error("longitude must be between -180 and 180 degrees");
  }
  return { latitude, longitude };
}

function buildUrl(baseUrl: string, path: string, query: Record<string, string | undefined>): string {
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

export class GravityClient {
  private readonly apiKey: string | undefined;
  private readonly baseUrl: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: ClientOptions = {}) {
    this.apiKey = options.apiKey;
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  private async request<T>(path: string, query: Record<string, string | undefined>): Promise<T> {
    const url = buildUrl(this.baseUrl, path, query);
    const apiKey = this.apiKey;
    if (apiKey !== undefined && apiKey !== "") {
      sanitizeHeaderValue(apiKey);
    }
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      headers.set("accept", "application/json");
      if (apiKey !== undefined && apiKey !== "") {
        headers.set("API-Key", sanitizeHeaderValue(apiKey));
      }
      for (const [key, value] of Object.entries(this.headers)) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const response = await this.fetchFn(url, { method: "GET", headers, signal: controller.signal });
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

  /** Calculate the EGM2008 geoid height for a coordinate (GET /egm2008/geoid_height). */
  async geoidHeight(params: CoordinateParams): Promise<GeoidHeight> {
    const { latitude, longitude } = assertCoordinates(params);
    return this.request<GeoidHeight>("/egm2008/geoid_height", {
      latitude: String(latitude),
      longitude: String(longitude),
    });
  }

  /** Calculate EGM2008 gravity anomaly and deflection of vertical (GET /egm2008/gravity_anomaly). */
  async gravityAnomaly(params: CoordinateParams): Promise<GravityAnomaly> {
    const { latitude, longitude } = assertCoordinates(params);
    return this.request<GravityAnomaly>("/egm2008/gravity_anomaly", {
      latitude: String(latitude),
      longitude: String(longitude),
    });
  }
}

export function createClient(options: ClientOptions = {}): GravityClient {
  return new GravityClient(options);
}
