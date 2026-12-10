/**
 * Zero-dependency TypeScript SDK for the Fungenerators random lottery number
 * generator API. Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Envelope shared by every successful lottery response. */
export interface LotteryEnvelope<TContents> {
  success?: { total?: number };
  contents?: TContents;
}

export interface CountryListContents {
  countries?: string[];
}

export interface SupportedGamesContents {
  country?: string;
  games?: string[];
}

/** One generated draw entry: `draw` holds the drawn number sets. */
export interface DrawEntry {
  draw?: number[][];
}

export interface DrawContents {
  numbers?: DrawEntry[];
}

export type CountriesResponse = LotteryEnvelope<CountryListContents>;
export type SupportedGamesResponse = LotteryEnvelope<SupportedGamesContents>;
export type DrawResponse = LotteryEnvelope<DrawContents>;

export interface ErrorPayload {
  error?: { code?: number; message?: string };
}

export interface DrawParams {
  game: string;
  count?: number;
}

export interface SupportedParams {
  country: string;
}

export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

export interface ClientOptions extends RetryOptions {
  apiSecret?: string;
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
  { method: "GET", path: "/lottery/countries", operationId: "getLotteryCountries" },
  { method: "GET", path: "/lottery/draw", operationId: "getLotteryDraw" },
  { method: "GET", path: "/lottery/supported", operationId: "getSupportedLotteryGames" },
];

export const DEFAULT_BASE_URL = "https://api.fungenerators.com";

export const API_SECRET_HEADER = "X-Fungenerators-Api-Secret";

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

export class LotteryClient {
  private readonly baseUrl: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly apiSecret: string | undefined;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.apiSecret = options.apiSecret;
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
      if (this.apiSecret !== undefined && this.apiSecret !== "") {
        headers.set(API_SECRET_HEADER, sanitizeHeaderValue(this.apiSecret));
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

  /** List every country supported by the number generation API (GET /lottery/countries). */
  async getCountries(): Promise<CountriesResponse> {
    return this.request<CountriesResponse>("GET", "/lottery/countries", {});
  }

  /** Generate a random draw for a lottery game (GET /lottery/draw). */
  async getDraw(params: DrawParams): Promise<DrawResponse> {
    if (!params.game) {
      throw new Error("game is required");
    }
    if (params.count !== undefined && (params.count < 1 || params.count > 5)) {
      throw new Error("count must be between 1 and 5");
    }
    return this.request<DrawResponse>("GET", "/lottery/draw", {
      game: params.game,
      count: params.count === undefined ? undefined : String(params.count),
    });
  }

  /** List the lottery games supported for a country (GET /lottery/supported). */
  async getSupportedGames(params: SupportedParams): Promise<SupportedGamesResponse> {
    if (!params.country) {
      throw new Error("country is required");
    }
    return this.request<SupportedGamesResponse>("GET", "/lottery/supported", { country: params.country });
  }
}

export function createClient(options: ClientOptions = {}): LotteryClient {
  return new LotteryClient(options);
}
