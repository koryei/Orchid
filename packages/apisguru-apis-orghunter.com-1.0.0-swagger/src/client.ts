/**
 * Zero-dependency TypeScript SDK for the OrgHunter charity API.
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

export interface JsonObject {
  [key: string]: JsonValue;
}

export type ApiResponse = JsonValue;

export interface CharityQuery {
  ein?: string;
  searchTerm?: string;
  city?: string;
  state?: string;
  zipCode?: string;
  category?: string;
  eligible?: string;
  start?: string;
  rows?: string;
}

export interface RequestParams extends CharityQuery {
  apiKey: string;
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
  { method: "POST", path: "/v1/categories", operationId: "getCategories" },
  { method: "POST", path: "/v1/charitybasic", operationId: "getCharityBasic" },
  { method: "POST", path: "/v1/charityfinancial", operationId: "getCharityFinancial" },
  { method: "POST", path: "/v1/charitygeolocation", operationId: "getCharityGeoLocation" },
  { method: "POST", path: "/v1/charitypremium", operationId: "getCharityPremium" },
  { method: "POST", path: "/v1/charitysearch", operationId: "getCharitySearch" },
];

export const DEFAULT_BASE_URL = "http://data.orghunter.com";

export const API_KEY_PARAM = "user_key";

const RETRYABLE_STATUS: readonly number[] = [429, 502, 503, 504];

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
    if (value !== undefined && value !== null && value !== "") {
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

function toQuery(params: RequestParams): Record<string, string | undefined> {
  return {
    [API_KEY_PARAM]: params.apiKey,
    ein: params.ein,
    searchTerm: params.searchTerm,
    city: params.city,
    state: params.state,
    zipCode: params.zipCode,
    category: params.category,
    eligible: params.eligible,
    start: params.start,
    rows: params.rows,
  };
}

export class OrgHunterClient {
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

  private async request(method: string, path: string, query: Record<string, string | undefined>): Promise<ApiResponse> {
    const url = buildUrl(this.baseUrl, path, query);
    let attempt = 0;

    while (attempt <= this.maxRetries) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.headers)) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
        const text = await response.text();
        let parsed: ApiResponse = null;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text) as ApiResponse;
          } catch {
            if (response.ok) {
              throw new ApiError(`Malformed JSON response (${response.status})`, response.status, text);
            }
            parsed = text;
          }
        }
        if (response.ok) {
          return parsed;
        }
        const retryable = RETRYABLE_STATUS.includes(response.status);
        if (retryable && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const wait = retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : this.baseDelayMs * (attempt + 1);
          attempt++;
          await delay(wait);
          continue;
        }
        throw new ApiError(`HTTP ${response.status}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError && error.status < 500 && error.status !== 429) {
          throw error;
        }
        if (attempt >= this.maxRetries) {
          throw error;
        }
        attempt++;
        await delay(this.baseDelayMs * attempt);
      } finally {
        clearTimeout(timer);
      }
    }
    throw new ApiError("Retry budget exhausted", 0, null);
  }

  private async call(path: string, params: RequestParams): Promise<ApiResponse> {
    if (!params.apiKey) {
      throw new Error("apiKey is required");
    }
    return this.request("POST", path, toQuery(params));
  }

  /** List the charity categories (POST /v1/categories). */
  async getCategories(params: RequestParams): Promise<ApiResponse> {
    return this.call("/v1/categories", params);
  }

  /** Fetch basic charity details (POST /v1/charitybasic). */
  async getCharityBasic(params: RequestParams): Promise<ApiResponse> {
    return this.call("/v1/charitybasic", params);
  }

  /** Fetch charity financial details (POST /v1/charityfinancial). */
  async getCharityFinancial(params: RequestParams): Promise<ApiResponse> {
    return this.call("/v1/charityfinancial", params);
  }

  /** Fetch charity geolocation details (POST /v1/charitygeolocation). */
  async getCharityGeoLocation(params: RequestParams): Promise<ApiResponse> {
    return this.call("/v1/charitygeolocation", params);
  }

  /** Fetch premium charity details (POST /v1/charitypremium). */
  async getCharityPremium(params: RequestParams): Promise<ApiResponse> {
    return this.call("/v1/charitypremium", params);
  }

  /** Search charities by name, location, category or eligibility (POST /v1/charitysearch). */
  async getCharitySearch(params: RequestParams): Promise<ApiResponse> {
    return this.call("/v1/charitysearch", params);
  }
}

export function createClient(options: ClientOptions = {}): OrgHunterClient {
  return new OrgHunterClient(options);
}
