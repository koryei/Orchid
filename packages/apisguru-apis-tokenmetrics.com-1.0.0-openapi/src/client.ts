/**
 * Zero-dependency TypeScript SDK for the Token Metrics market data API.
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export type QueryValue = string | number | boolean | undefined;

export type TokenMetricsPayload = Record<string, unknown>;

export type TokenMetricsResponse = TokenMetricsPayload | TokenMetricsPayload[] | string | number | boolean | null;

export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

export interface ClientOptions extends RetryOptions {
  baseUrl?: string;
  apiKey?: string;
  fetch?: typeof globalThis.fetch;
  headers?: Record<string, string>;
}

export interface CorrelationParams {
  tokens?: QueryValue;
  limit?: QueryValue;
}

export interface IndicesParams {
  exchanges?: QueryValue;
  timeHorizon?: QueryValue;
  lowCap?: QueryValue;
  startDate?: QueryValue;
  endDate?: QueryValue;
  limit?: QueryValue;
}

export interface InvestorGradesParams {
  tokens?: QueryValue;
  startDate?: QueryValue;
  endDate?: QueryValue;
  limit?: QueryValue;
}

export interface MarketIndicatorParams {
  startDate?: QueryValue;
  endDate?: QueryValue;
  limit?: QueryValue;
}

export interface PriceParams {
  tokens?: QueryValue;
  startDate?: QueryValue;
  endDate?: QueryValue;
  limit?: QueryValue;
  page?: QueryValue;
}

export interface PricePredictionParams {
  tokens?: QueryValue;
  date?: QueryValue;
  limit?: QueryValue;
}

export interface QuantmetricsParams {
  tokens?: QueryValue;
  date?: QueryValue;
  limit?: QueryValue;
}

export interface ResistanceSupportParams {
  tokens?: QueryValue;
  startDate?: QueryValue;
  endDate?: QueryValue;
  limit?: QueryValue;
}

export interface ScenarioAnalysisParams {
  tokens?: QueryValue;
  limit?: QueryValue;
}

export interface SentimentsParams {
  tokens?: QueryValue;
  startDate?: QueryValue;
  endDate?: QueryValue;
  limit?: QueryValue;
}

export interface TokensParams {
  tokenIds?: QueryValue;
  tokenNames?: QueryValue;
  tokenSymbols?: QueryValue;
}

export interface TraderGradesParams {
  tokens?: QueryValue;
  startDate?: QueryValue;
  endDate?: QueryValue;
  limit?: QueryValue;
}

export interface TradingIndicatorParams {
  tokens?: QueryValue;
  limit?: QueryValue;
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
  { method: "GET", path: "/v1/correlation", operationId: "correlation" },
  { method: "GET", path: "/v1/indices", operationId: "indices" },
  { method: "GET", path: "/v1/investor-grades", operationId: "investorGrades" },
  { method: "GET", path: "/v1/market-indicator", operationId: "marketIndicator" },
  { method: "GET", path: "/v1/price", operationId: "price" },
  { method: "GET", path: "/v1/price-prediction", operationId: "pricePrediction" },
  { method: "GET", path: "/v1/quantmetrics-tier-1", operationId: "quantmetricsTier1" },
  { method: "GET", path: "/v1/quantmetrics-tier-2", operationId: "quantmetricsTier2" },
  { method: "GET", path: "/v1/resistance-support", operationId: "resistanceSupport" },
  { method: "GET", path: "/v1/scenario-analysis", operationId: "scenarioAnalysis" },
  { method: "GET", path: "/v1/sentiments", operationId: "sentiments" },
  { method: "GET", path: "/v1/tokens", operationId: "tokens" },
  { method: "GET", path: "/v1/trader-grades", operationId: "traderGrades" },
  { method: "GET", path: "/v1/trading-indicator", operationId: "tradingIndicator" },
];

const DEFAULT_BASE_URL = "https://api.tokenmetrics.com";

function parseBaseUrl(baseUrl: string): URL {
  const url = new URL(baseUrl);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  return url;
}

function toQueryString(query: Record<string, QueryValue>): string {
  const out: string[] = [];
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null || value === "") continue;
    out.push(`${encodeURIComponent(key)}=${encodeURIComponent(String(value))}`);
  }
  return out.join("&");
}

export function buildRequestUrl(
  baseUrl: string,
  path: string,
  query: Record<string, QueryValue> = {},
): string {
  const base = parseBaseUrl(baseUrl);
  const basePath = base.pathname.replace(/\/+$/, "");
  const rel = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${base.origin}${basePath}${rel}`);
  if (url.origin !== base.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  const search = toQueryString(query);
  if (search) {
    url.search = search;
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
  return new Promise((resolve) => setTimeout(resolve, Math.max(0, ms)));
}

function parseBody(text: string): unknown {
  if (text.length === 0) return null;
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

export class TokenMetricsClient {
  private readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  private buildHeaders(): Headers {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, sanitizeHeaderValue(value));
    }
    if (this.apiKey) {
      headers.set("api_key", sanitizeHeaderValue(this.apiKey));
    }
    headers.set("accept", "application/json");
    return headers;
  }

  private async request(path: string, query: Record<string, QueryValue>): Promise<TokenMetricsResponse> {
    const url = buildRequestUrl(this.baseUrl, path, query);
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const response = await this.fetchFn(url, {
          method: "GET",
          headers: this.buildHeaders(),
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text);
        if (response.ok) {
          return parsed as TokenMetricsResponse;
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

  /** Correlation between tokens (GET /v1/correlation). */
  correlation(params: CorrelationParams = {}): Promise<TokenMetricsResponse> {
    return this.request("/v1/correlation", { tokens: params.tokens, limit: params.limit });
  }

  /** Token Metrics index snapshots (GET /v1/indices). */
  indices(params: IndicesParams = {}): Promise<TokenMetricsResponse> {
    return this.request("/v1/indices", {
      exchanges: params.exchanges,
      timeHorizon: params.timeHorizon,
      lowCap: params.lowCap,
      startDate: params.startDate,
      endDate: params.endDate,
      limit: params.limit,
    });
  }

  /** Investor grades per token (GET /v1/investor-grades). */
  investorGrades(params: InvestorGradesParams = {}): Promise<TokenMetricsResponse> {
    return this.request("/v1/investor-grades", {
      tokens: params.tokens,
      startDate: params.startDate,
      endDate: params.endDate,
      limit: params.limit,
    });
  }

  /** Aggregate market indicator (GET /v1/market-indicator). */
  marketIndicator(params: MarketIndicatorParams = {}): Promise<TokenMetricsResponse> {
    return this.request("/v1/market-indicator", {
      startDate: params.startDate,
      endDate: params.endDate,
      limit: params.limit,
    });
  }

  /** Historical and current price data (GET /v1/price). */
  price(params: PriceParams = {}): Promise<TokenMetricsResponse> {
    return this.request("/v1/price", {
      tokens: params.tokens,
      startDate: params.startDate,
      endDate: params.endDate,
      limit: params.limit,
      page: params.page,
    });
  }

  /** Price prediction per token (GET /v1/price-prediction). */
  pricePrediction(params: PricePredictionParams = {}): Promise<TokenMetricsResponse> {
    return this.request("/v1/price-prediction", {
      tokens: params.tokens,
      date: params.date,
      limit: params.limit,
    });
  }

  /** Tier 1 quant metrics (GET /v1/quantmetrics-tier-1). */
  quantmetricsTier1(params: QuantmetricsParams = {}): Promise<TokenMetricsResponse> {
    return this.request("/v1/quantmetrics-tier-1", {
      tokens: params.tokens,
      date: params.date,
      limit: params.limit,
    });
  }

  /** Tier 2 quant metrics (GET /v1/quantmetrics-tier-2). */
  quantmetricsTier2(params: QuantmetricsParams = {}): Promise<TokenMetricsResponse> {
    return this.request("/v1/quantmetrics-tier-2", {
      tokens: params.tokens,
      date: params.date,
      limit: params.limit,
    });
  }

  /** Resistance and support levels (GET /v1/resistance-support). */
  resistanceSupport(params: ResistanceSupportParams = {}): Promise<TokenMetricsResponse> {
    return this.request("/v1/resistance-support", {
      tokens: params.tokens,
      startDate: params.startDate,
      endDate: params.endDate,
      limit: params.limit,
    });
  }

  /** Scenario analysis per token (GET /v1/scenario-analysis). */
  scenarioAnalysis(params: ScenarioAnalysisParams = {}): Promise<TokenMetricsResponse> {
    return this.request("/v1/scenario-analysis", { tokens: params.tokens, limit: params.limit });
  }

  /** Social and market sentiments (GET /v1/sentiments). */
  sentiments(params: SentimentsParams = {}): Promise<TokenMetricsResponse> {
    return this.request("/v1/sentiments", {
      tokens: params.tokens,
      startDate: params.startDate,
      endDate: params.endDate,
      limit: params.limit,
    });
  }

  /** Token directory lookup by id, name or symbol (GET /v1/tokens). */
  tokens(params: TokensParams = {}): Promise<TokenMetricsResponse> {
    return this.request("/v1/tokens", {
      token_ids: params.tokenIds,
      token_names: params.tokenNames,
      token_symbols: params.tokenSymbols,
    });
  }

  /** Trader grades per token (GET /v1/trader-grades). */
  traderGrades(params: TraderGradesParams = {}): Promise<TokenMetricsResponse> {
    return this.request("/v1/trader-grades", {
      tokens: params.tokens,
      startDate: params.startDate,
      endDate: params.endDate,
      limit: params.limit,
    });
  }

  /** Trading indicator per token (GET /v1/trading-indicator). */
  tradingIndicator(params: TradingIndicatorParams = {}): Promise<TokenMetricsResponse> {
    return this.request("/v1/trading-indicator", { tokens: params.tokens, limit: params.limit });
  }
}

export function createClient(options: ClientOptions = {}): TokenMetricsClient {
  return new TokenMetricsClient(options);
}
