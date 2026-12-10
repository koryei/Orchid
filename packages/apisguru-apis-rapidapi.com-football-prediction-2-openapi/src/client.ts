/**
 * Zero-dependency TypeScript SDK for the Football Prediction API (RapidAPI).
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export interface FederationListResponse {
  data?: string[];
}

export interface MarketListResponse {
  data?: {
    all?: string[];
    allowed_for_your_subscription?: string[];
  };
}

export interface AccuracyWindow {
  lost?: number;
  pending?: number;
  postponed?: number;
  total?: number;
  won?: number;
}

export interface PerformanceStatsResponse {
  data?: {
    accuracy?: {
      last_14_days?: number;
      last_30_days?: number;
      last_7_days?: number;
      yesterday?: number;
    };
    details?: {
      last_14_days?: AccuracyWindow;
      last_30_days?: AccuracyWindow;
      last_7_days?: AccuracyWindow;
      yesterday?: AccuracyWindow;
    };
    market?: string;
  };
}

export interface Prediction {
  id?: number;
  match_id?: number;
  federation?: string;
  market?: string;
  prediction?: string;
  status?: string;
  date?: string;
  home_team?: string;
  away_team?: string;
  home_team_name?: string;
  away_team_name?: string;
  competition?: string;
  competition_cluster?: string;
  odds?: Record<string, number>;
  [key: string]: unknown;
}

export interface PredictionsResponse {
  data?: Prediction[];
}

export interface PredictionsByIdResponse {
  data?: Record<string, unknown>[];
}

export interface ErrorEntry {
  "column-with-errors"?: string;
  [key: string]: unknown;
}

export interface ErrorResponse {
  errors?: ErrorEntry | ErrorEntry[];
}

export interface PredictionsQuery {
  federation?: string;
  market?: string;
  iso_date?: string;
  page?: number;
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
  { method: "GET", path: "/api/v2/list-federations", operationId: "listFederations" },
  { method: "GET", path: "/api/v2/list-markets", operationId: "listMarkets" },
  { method: "GET", path: "/api/v2/performance-stats", operationId: "performanceStats" },
  { method: "GET", path: "/api/v2/predictions", operationId: "listPredictions" },
  { method: "GET", path: "/api/v2/predictions/{id}", operationId: "listPredictionsByMatch" },
];

const DEFAULT_BASE_URL = "https://football-prediction-api.p.rapidapi.com";

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(value: string | number): string {
  const raw = String(value);
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\") || !/^[A-Za-z0-9_-]+$/.test(raw)) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

function buildUrl(baseUrl: string, path: string, query?: Record<string, string | number | undefined>): string {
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
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
  }
  return url.toString();
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class FootballPredictionClient {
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

  private async request<T>(
    method: string,
    path: string,
    options: { apiKey?: string; query?: Record<string, string | number | undefined> } = {}
  ): Promise<T> {
    const url = buildUrl(this.baseUrl, path, options.query);
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers({ Accept: "application/json" });
      for (const [key, value] of Object.entries(this.headers)) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      if (options.apiKey !== undefined && options.apiKey !== "") {
        headers.set("X-RapidApi-Key", sanitizeHeaderValue(options.apiKey));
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

  /** List every available federation (GET /api/v2/list-federations). */
  listFederations(apiKey?: string): Promise<FederationListResponse> {
    return this.request<FederationListResponse>("GET", "/api/v2/list-federations", { apiKey });
  }

  /** List supported prediction markets (GET /api/v2/list-markets). */
  listMarkets(apiKey?: string): Promise<MarketListResponse> {
    return this.request<MarketListResponse>("GET", "/api/v2/list-markets", { apiKey });
  }

  /** Prediction accuracy for the last 1, 7, 14 and 30 days (GET /api/v2/performance-stats). */
  performanceStats(apiKey?: string): Promise<PerformanceStatsResponse> {
    return this.request<PerformanceStatsResponse>("GET", "/api/v2/performance-stats", { apiKey });
  }

  /** Upcoming predictions, optionally filtered (GET /api/v2/predictions). */
  listPredictions(apiKey?: string, query: PredictionsQuery = {}): Promise<PredictionsResponse> {
    return this.request<PredictionsResponse>("GET", "/api/v2/predictions", {
      apiKey,
      query: {
        federation: query.federation,
        market: query.market,
        iso_date: query.iso_date,
        page: query.page,
      },
    });
  }

  /** All predictions for one match id (GET /api/v2/predictions/{id}). */
  listPredictionsByMatch(id: number | string, apiKey?: string): Promise<PredictionsByIdResponse> {
    const safeId = sanitizePathParam(id);
    return this.request<PredictionsByIdResponse>("GET", `/api/v2/predictions/${safeId}`, { apiKey });
  }
}

export function createClient(options: ClientOptions = {}): FootballPredictionClient {
  return new FootballPredictionClient(options);
}
