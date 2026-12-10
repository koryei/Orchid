/**
 * Zero-dependency TypeScript SDK for the Polygon.io market-data API
 * (`apisguru-apis-polygon.io-1.0.0-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/v1/companies", operationId: "get_companies" },
  { method: "GET", path: "/v1/currencies", operationId: "get_currencies" },
  { method: "GET", path: "/v1/historic/agg/{size}/{symbol}/{date}", operationId: "get_historic_aggregates" },
  { method: "GET", path: "/v1/historic/forex/{from}/{to}/{date}", operationId: "get_historic_forex_ticks" },
  { method: "GET", path: "/v1/historic/quotes/{symbol}/{date}", operationId: "get_historic_quotes" },
  { method: "GET", path: "/v1/historic/trades/{symbol}/{date}", operationId: "get_historic_trades" },
  { method: "GET", path: "/v1/last/currencies/{from}/{to}", operationId: "get_last_forex_trade" },
  { method: "GET", path: "/v1/last/stocks/{symbol}", operationId: "get_last_trade" },
  { method: "GET", path: "/v1/last_quote/currencies/{from}/{to}", operationId: "get_last_forex_quote" },
  { method: "GET", path: "/v1/last_quote/stocks/{symbol}", operationId: "get_last_quote" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Aggregate OHLCV bar. */
export interface Aggregate {
  readonly o?: number;
  readonly h?: number;
  readonly l?: number;
  readonly c?: number;
  readonly v?: number;
  readonly k?: number;
  readonly t?: number;
}

/** A company whose securities Polygon.io streams. */
export interface Company {
  readonly symbol?: string;
  readonly name?: string;
  readonly exchange?: string;
  readonly industry?: string;
  readonly sector?: string;
  readonly country?: string;
  readonly marketcap?: number;
  readonly updated?: string;
}

/** Error payload returned by the API for unexpected failures. */
export interface ApiErrorBody {
  readonly code?: number;
  readonly fields?: string;
  readonly message?: string;
}

/** Currency-pair tick from the historic forex endpoint. */
export interface Forex {
  readonly a?: number;
  readonly b?: number;
  readonly t?: number;
}

/** Last quote tick for a currency pair. */
export interface LastForexQuote {
  readonly askprice?: number;
  readonly bidprice?: number;
  readonly timestamp?: number;
}

/** Last trade tick for a currency pair. */
export interface LastForexTrade {
  readonly exchange?: number;
  readonly price?: number;
  readonly timestamp?: number;
}

/** Last quote tick for a stock symbol. */
export interface LastQuote {
  readonly askexchange?: number;
  readonly askprice?: number;
  readonly asksize?: number;
  readonly bidexchange?: number;
  readonly bidprice?: number;
  readonly bidsize?: number;
  readonly cond?: number;
  readonly timestamp?: number;
}

/** Last trade for a stock symbol. */
export interface LastTrade {
  readonly cond1?: number;
  readonly cond2?: number;
  readonly cond3?: number;
  readonly cond4?: number;
  readonly exchange?: number;
  readonly price?: number;
  readonly size?: number;
  readonly timestamp?: number;
}

/** Historic quote tick. */
export interface Quote {
  readonly aE?: string;
  readonly aP?: number;
  readonly aS?: number;
  readonly bE?: string;
  readonly bP?: number;
  readonly bS?: number;
  readonly c?: number;
  readonly t?: number;
}

/** Historic trade tick. */
export interface Trade {
  readonly c1?: number;
  readonly c2?: number;
  readonly c3?: number;
  readonly c4?: number;
  readonly e?: string;
  readonly p?: number;
  readonly s?: number;
  readonly t?: number;
}

/** Historic tick envelope shared by the aggregate/forex/quote/trade endpoints. */
export interface TickEnvelope<T> {
  readonly day?: string;
  readonly msLatency?: number;
  readonly status?: string;
  readonly symbol?: string;
  readonly ticks?: readonly T[];
}

/** Response of `GET /v1/last/currencies/{from}/{to}`. */
export interface LastForexTradeEnvelope {
  readonly last?: LastForexTrade;
  readonly status?: string;
  readonly symbol?: string;
}

/** Response of `GET /v1/last/stocks/{symbol}`. */
export interface LastTradeEnvelope {
  readonly last?: LastTrade;
  readonly status?: string;
  readonly symbol?: string;
}

/** Response of `GET /v1/last_quote/currencies/{from}/{to}`. */
export interface LastForexQuoteEnvelope {
  readonly last?: LastForexQuote;
  readonly status?: string;
  readonly symbol?: string;
}

/** Response of `GET /v1/last_quote/stocks/{symbol}`. */
export interface LastQuoteEnvelope {
  readonly last?: LastQuote;
  readonly status?: string;
  readonly symbol?: string;
}

/** Pagination parameters shared by the historic tick endpoints. */
export interface PaginationParams {
  /** Timestamp offset, used for pagination. */
  offset?: number;
  /** Maximum response size, at most 10000 (API default 100). */
  limit?: number;
}

/** Path and query parameters of `GET /v1/historic/agg/{size}/{symbol}/{date}`. */
export interface HistoricAggParams extends PaginationParams {
  /** Size of the aggregation: `second` or `minute`. */
  size: "second" | "minute";
  /** Symbol of the company to retrieve. */
  symbol: string;
  /** Date of the historic ticks to retrieve (YYYY-MM-DD). */
  date: string;
}

/** Path and query parameters of `GET /v1/historic/forex/{from}/{to}/{date}`. */
export interface HistoricForexParams extends PaginationParams {
  /** From symbol of the currency pair. */
  from: string;
  /** To symbol of the currency pair. */
  to: string;
  /** Date of the historic ticks to retrieve (YYYY-MM-DD). */
  date: string;
}

/** Path and query parameters of the historic quote/trade endpoints. */
export interface HistoricSymbolParams extends PaginationParams {
  /** Symbol of the company to retrieve. */
  symbol: string;
  /** Date of the historic ticks to retrieve (YYYY-MM-DD). */
  date: string;
}

/** Path parameters of `GET /v1/last_quote/stocks/{symbol}` and `GET /v1/last/stocks/{symbol}`. */
export interface SymbolParams {
  /** Symbol of the stock to query. */
  symbol: string;
}

/** Path parameters of the currency-pair endpoints. */
export interface PairParams {
  /** From symbol of the pair. */
  from: string;
  /** To symbol of the pair. */
  to: string;
}

/** Query parameters of `GET /v1/companies`. */
export interface CompaniesParams {
  /** Field to sort by; prefix with `-` for descending order, e.g. `-marketcap`. */
  sort?: string;
  /** How many items to return per page. */
  perpage?: number;
  /** Which page of results to return (API default 1). */
  page?: number;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Optional API key sent as the `apiKey` query parameter. */
  apiKey?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Error thrown for non-2xx responses or malformed payloads. */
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

const DEFAULT_BASE_URL = "https://api.polygon.io";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

function encodePathSegment(value: string): string {
  return encodeURIComponent(value);
}

function fillPath(template: string, values: Readonly<Record<string, string>>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value = values[name];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return encodePathSegment(value);
  });
}

/**
 * Typed client for the Polygon.io market-data API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.POLYGON_API_KEY });
 * const companies = await client.getCompanies({ perpage: 10 });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    const origin = new URL(base).origin;
    if (url.origin !== origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    if (this.apiKey !== undefined && this.apiKey.length > 0 && !url.searchParams.has("apiKey")) {
      url.searchParams.set("apiKey", this.apiKey);
    }
    return url;
  }

  /** `GET /v1/companies` — traded companies streamed by Polygon.io. */
  async getCompanies(params: CompaniesParams = {}, options: RequestOptions = {}): Promise<Company[]> {
    return this.request<Company[]>(
      "GET",
      "/v1/companies",
      { sort: params.sort, perpage: params.perpage, page: params.page },
      options
    );
  }

  /** `GET /v1/currencies` — currencies streamed by Polygon.io. */
  async getCurrencies(options: RequestOptions = {}): Promise<string[]> {
    return this.request<string[]>("GET", "/v1/currencies", {}, options);
  }

  /** `GET /v1/historic/agg/{size}/{symbol}/{date}` — historic aggregations. */
  async getHistoricAggregates(
    params: HistoricAggParams,
    options: RequestOptions = {}
  ): Promise<TickEnvelope<Aggregate>> {
    const path = fillPath("/v1/historic/agg/{size}/{symbol}/{date}", {
      size: params.size,
      symbol: params.symbol,
      date: params.date,
    });
    return this.request<TickEnvelope<Aggregate>>(
      "GET",
      path,
      { offset: params.offset, limit: params.limit },
      options
    );
  }

  /** `GET /v1/historic/forex/{from}/{to}/{date}` — historic forex ticks. */
  async getHistoricForexTicks(
    params: HistoricForexParams,
    options: RequestOptions = {}
  ): Promise<TickEnvelope<Forex>> {
    const path = fillPath("/v1/historic/forex/{from}/{to}/{date}", {
      from: params.from,
      to: params.to,
      date: params.date,
    });
    return this.request<TickEnvelope<Forex>>(
      "GET",
      path,
      { offset: params.offset, limit: params.limit },
      options
    );
  }

  /** `GET /v1/historic/quotes/{symbol}/{date}` — historic quotes. */
  async getHistoricQuotes(
    params: HistoricSymbolParams,
    options: RequestOptions = {}
  ): Promise<TickEnvelope<Quote>> {
    const path = fillPath("/v1/historic/quotes/{symbol}/{date}", {
      symbol: params.symbol,
      date: params.date,
    });
    return this.request<TickEnvelope<Quote>>(
      "GET",
      path,
      { offset: params.offset, limit: params.limit },
      options
    );
  }

  /** `GET /v1/historic/trades/{symbol}/{date}` — historic trades. */
  async getHistoricTrades(
    params: HistoricSymbolParams,
    options: RequestOptions = {}
  ): Promise<TickEnvelope<Trade>> {
    const path = fillPath("/v1/historic/trades/{symbol}/{date}", {
      symbol: params.symbol,
      date: params.date,
    });
    return this.request<TickEnvelope<Trade>>(
      "GET",
      path,
      { offset: params.offset, limit: params.limit },
      options
    );
  }

  /** `GET /v1/last/currencies/{from}/{to}` — last trade for a currency pair. */
  async getLastForexTrade(params: PairParams, options: RequestOptions = {}): Promise<LastForexTradeEnvelope> {
    const path = fillPath("/v1/last/currencies/{from}/{to}", { from: params.from, to: params.to });
    return this.request<LastForexTradeEnvelope>("GET", path, {}, options);
  }

  /** `GET /v1/last/stocks/{symbol}` — last trade for a stock symbol. */
  async getLastTrade(params: SymbolParams, options: RequestOptions = {}): Promise<LastTradeEnvelope> {
    const path = fillPath("/v1/last/stocks/{symbol}", { symbol: params.symbol });
    return this.request<LastTradeEnvelope>("GET", path, {}, options);
  }

  /** `GET /v1/last_quote/currencies/{from}/{to}` — last quote for a currency pair. */
  async getLastForexQuote(params: PairParams, options: RequestOptions = {}): Promise<LastForexQuoteEnvelope> {
    const path = fillPath("/v1/last_quote/currencies/{from}/{to}", { from: params.from, to: params.to });
    return this.request<LastForexQuoteEnvelope>("GET", path, {}, options);
  }

  /** `GET /v1/last_quote/stocks/{symbol}` — last quote for a stock symbol. */
  async getLastQuote(params: SymbolParams, options: RequestOptions = {}): Promise<LastQuoteEnvelope> {
    const path = fillPath("/v1/last_quote/stocks/{symbol}", { symbol: params.symbol });
    return this.request<LastQuoteEnvelope>("GET", path, {}, options);
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");

        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = error;
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${method} ${path}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
