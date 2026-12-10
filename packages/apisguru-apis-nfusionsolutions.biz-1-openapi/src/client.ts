/**
 * Zero-dependency TypeScript SDK for the nFusion Solutions Market Data API
 * (`apisguru-apis-nfusionsolutions.biz-1-openapi`).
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
  { method: "GET", path: "/api/v1/Currencies/history", operationId: "Currencies_History_GET" },
  {
    method: "GET",
    path: "/api/v1/Currencies/history/supported",
    operationId: "Currencies_SupportedCurrencies_History_GET",
  },
  { method: "GET", path: "/api/v1/Currencies/rate", operationId: "Currencies_Rate_GET" },
  {
    method: "GET",
    path: "/api/v1/Currencies/rate/supported",
    operationId: "Currencies_SupportedCurrencies_Rate_GET",
  },
  { method: "GET", path: "/api/v1/Currencies/summary", operationId: "Currencies_Summary_GET" },
  {
    method: "GET",
    path: "/api/v1/Currencies/summary/supported",
    operationId: "Currencies_SupportedCurrencies_Summary_GET",
  },
  { method: "GET", path: "/api/v1/Metals/benchmark/history", operationId: "Metals_BenchmarkHistory_GET" },
  { method: "GET", path: "/api/v1/Metals/benchmark/summary", operationId: "Metals_BenchmarkSummary_GET" },
  {
    method: "GET",
    path: "/api/v1/Metals/benchmark/supported",
    operationId: "Metals_BenchmarkSupportedMetals_GET",
  },
  { method: "GET", path: "/api/v1/Metals/spot/history", operationId: "Metals_SpotHistory_GET" },
  { method: "GET", path: "/api/v1/Metals/spot/performance", operationId: "Metals_SpotHistoricalPerformance_GET" },
  {
    method: "GET",
    path: "/api/v1/Metals/spot/performance/annual",
    operationId: "Metals_SpotAnnualHistoricalPerformance_GET",
  },
  { method: "GET", path: "/api/v1/Metals/spot/ratio/history", operationId: "Metals_SpotRatioHistory_GET" },
  { method: "GET", path: "/api/v1/Metals/spot/ratio/summary", operationId: "Metals_SpotRatioSummary_GET" },
  { method: "GET", path: "/api/v1/Metals/spot/summary", operationId: "Metals_SpotSummary_GET" },
  { method: "GET", path: "/api/v1/Metals/spot/supported", operationId: "Metals_SpotSupportedMetals_GET" },
  {
    method: "GET",
    path: "/api/v1/Metals/supported/currency",
    operationId: "Metals_SupportedCurrencies_Metals_GET",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number;

/** Content negotiation override accepted by every endpoint. */
export type Format = "json" | "xml";

/** Unit of measure accepted by the metals endpoints. */
export type UnitOfMeasure = "mg" | "g" | "kg" | "gr" | "oz" | "toz" | "ct" | "dwt";

/** Query parameters shared by every endpoint. */
export interface CommonQuery {
  format?: Format;
}

/** Query for endpoints that accept a comma separated list of symbols. */
export interface PairsQuery extends CommonQuery {
  pairs: string;
}

/** Query for historical endpoints (currency and metal ratio history). */
export interface HistoryQuery extends PairsQuery {
  start: string;
  end?: string;
  interval?: string;
}

/** Query for metals endpoints with currency conversion options. */
export interface MetalsQuery extends CommonQuery {
  metals: string;
  currency?: string;
  unitofmeasure?: UnitOfMeasure;
}

/** Query for metals history endpoints. */
export interface MetalsHistoryQuery extends MetalsQuery {
  start: string;
  end?: string;
  interval?: string;
  historicalfx?: boolean;
}

/** Extra query for the annual performance endpoint. */
export interface YearsQuery {
  years?: number;
}

/** One OHLC interval of a historical series. */
export interface Interval {
  change?: number | null;
  changePercent?: number | null;
  end?: string;
  high?: number | null;
  last?: number | null;
  low?: number | null;
  open?: number | null;
  start?: string;
}

/** A named collection of intervals for one symbol. */
export interface IntervalCollection {
  baseCurrency?: string | null;
  intervals?: readonly Interval[] | null;
  name?: string | null;
  symbol?: string | null;
}

/** Envelope returned by the historical endpoints. */
export interface IntervalCollectionResponse {
  data?: IntervalCollection;
  error?: string | null;
  requestedCurrency?: string | null;
  requestedSymbol?: string | null;
  requestedUnitOfMeasure?: string | null;
  success?: boolean;
}

/** A single mid rate value. */
export interface Rate {
  symbol?: string | null;
  timestamp?: string | null;
  value?: number | null;
}

/** Envelope returned by the rate endpoint. */
export interface RateResponse {
  data?: Rate;
  error?: string | null;
  requestedCurrency?: string | null;
  requestedSymbol?: string | null;
  requestedUnitOfMeasure?: string | null;
  success?: boolean;
}

/** Current and daily summary information for one symbol. */
export interface Summary {
  ask?: number | null;
  baseCurrency?: string | null;
  bid?: number | null;
  fiftyTwoWeekHigh?: number | null;
  fiftyTwoWeekLow?: number | null;
  fiftyTwoWeekPercentChange?: number | null;
  fourWeekPercentChange?: number | null;
  high?: number | null;
  last?: number | null;
  low?: number | null;
  oneDayChange?: number | null;
  oneDayPercentChange?: number | null;
  oneDayValue?: number | null;
  open?: number | null;
  symbol?: string | null;
  timeStamp?: string;
  twelveWeekPercentChange?: number | null;
  yearToDatePercentChange?: number | null;
}

/** Envelope returned by the summary endpoints. */
export interface SummaryResponse {
  data?: Summary;
  error?: string | null;
  requestedCurrency?: string | null;
  requestedSymbol?: string | null;
  requestedUnitOfMeasure?: string | null;
  success?: boolean;
}

/** Constructor options for {@link NfusionClient}. */
export interface ClientOptions {
  /** API root, defaults to the service host of the OpenAPI document. */
  baseUrl?: string;
  /** API key sent as the `token` query parameter (apiKey security scheme). */
  token?: string;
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

const DEFAULT_BASE_URL = "https://api.nfusionsolutions.biz";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(value: PathValue): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Empty path parameter");
  }
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\") || /%2e|%2f/i.test(raw)) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

function queryEntries(query: object | undefined): readonly (readonly [string, unknown])[] {
  return Object.entries(query ?? {});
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
    if (ok && /^\s*[[{]/.test(text)) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

/**
 * Typed client for the nFusion Solutions Market Data API.
 *
 * @example
 * const client = new NfusionClient({ token: process.env.NFUSION_TOKEN });
 * const rates = await client.currenciesRate({ pairs: "USD/CAD,USD/EUR" });
 */
export class NfusionClient {
  readonly baseUrl: string;
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.token = options.token;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, pathParams: Record<string, PathValue> = {}, query?: object): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = path.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return sanitizePathParam(value);
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of queryEntries(query)) {
      if (value === undefined || value === null || value === "") {
        continue;
      }
      url.searchParams.set(key, String(value));
    }
    if (this.token !== undefined && !url.searchParams.has("token")) {
      url.searchParams.set("token", this.token);
    }
    return url;
  }

  /** `GET /api/v1/Currencies/history` — historical OHLC prices for currency pairs. */
  async currenciesHistory(
    query: HistoryQuery,
    options: RequestOptions = {}
  ): Promise<readonly IntervalCollectionResponse[]> {
    return this.request<readonly IntervalCollectionResponse[]>(
      "/api/v1/Currencies/history",
      query,
      options
    );
  }

  /** `GET /api/v1/Currencies/history/supported` — pairs supported by the history endpoint. */
  async currenciesHistorySupported(
    query: CommonQuery = {},
    options: RequestOptions = {}
  ): Promise<readonly string[]> {
    return this.request<readonly string[]>("/api/v1/Currencies/history/supported", query, options);
  }

  /** `GET /api/v1/Currencies/rate` — latest mid rate for currency pairs. */
  async currenciesRate(
    query: PairsQuery,
    options: RequestOptions = {}
  ): Promise<readonly RateResponse[]> {
    return this.request<readonly RateResponse[]>("/api/v1/Currencies/rate", query, options);
  }

  /** `GET /api/v1/Currencies/rate/supported` — currencies supported by the rate endpoint. */
  async currenciesRateSupported(
    query: CommonQuery = {},
    options: RequestOptions = {}
  ): Promise<readonly string[]> {
    return this.request<readonly string[]>("/api/v1/Currencies/rate/supported", query, options);
  }

  /** `GET /api/v1/Currencies/summary` — latest summary for currency pairs. */
  async currenciesSummary(
    query: PairsQuery,
    options: RequestOptions = {}
  ): Promise<readonly SummaryResponse[]> {
    return this.request<readonly SummaryResponse[]>("/api/v1/Currencies/summary", query, options);
  }

  /** `GET /api/v1/Currencies/summary/supported` — pairs supported by the summary endpoint. */
  async currenciesSummarySupported(
    query: CommonQuery = {},
    options: RequestOptions = {}
  ): Promise<readonly string[]> {
    return this.request<readonly string[]>("/api/v1/Currencies/summary/supported", query, options);
  }

  /** `GET /api/v1/Metals/benchmark/history` — historical benchmark prices. */
  async metalsBenchmarkHistory(
    query: MetalsHistoryQuery,
    options: RequestOptions = {}
  ): Promise<readonly IntervalCollectionResponse[]> {
    return this.request<readonly IntervalCollectionResponse[]>(
      "/api/v1/Metals/benchmark/history",
      query,
      options
    );
  }

  /** `GET /api/v1/Metals/benchmark/summary` — latest benchmark prices. */
  async metalsBenchmarkSummary(
    query: MetalsQuery,
    options: RequestOptions = {}
  ): Promise<readonly SummaryResponse[]> {
    return this.request<readonly SummaryResponse[]>(
      "/api/v1/Metals/benchmark/summary",
      query,
      options
    );
  }

  /** `GET /api/v1/Metals/benchmark/supported` — symbols supported by the benchmark endpoints. */
  async metalsBenchmarkSupported(
    query: CommonQuery = {},
    options: RequestOptions = {}
  ): Promise<readonly string[]> {
    return this.request<readonly string[]>("/api/v1/Metals/benchmark/supported", query, options);
  }

  /** `GET /api/v1/Metals/spot/history` — historical spot prices. */
  async metalsSpotHistory(
    query: MetalsHistoryQuery,
    options: RequestOptions = {}
  ): Promise<readonly IntervalCollectionResponse[]> {
    return this.request<readonly IntervalCollectionResponse[]>(
      "/api/v1/Metals/spot/history",
      query,
      options
    );
  }

  /** `GET /api/v1/Metals/spot/performance` — historical performance. */
  async metalsSpotPerformance(
    query: MetalsQuery,
    options: RequestOptions = {}
  ): Promise<readonly IntervalCollectionResponse[]> {
    return this.request<readonly IntervalCollectionResponse[]>(
      "/api/v1/Metals/spot/performance",
      query,
      options
    );
  }

  /** `GET /api/v1/Metals/spot/performance/annual` — annual historical performance. */
  async metalsSpotPerformanceAnnual(
    query: MetalsQuery & YearsQuery,
    options: RequestOptions = {}
  ): Promise<readonly IntervalCollectionResponse[]> {
    return this.request<readonly IntervalCollectionResponse[]>(
      "/api/v1/Metals/spot/performance/annual",
      query,
      options
    );
  }

  /** `GET /api/v1/Metals/spot/ratio/history` — historical spot ratio prices. */
  async metalsSpotRatioHistory(
    query: HistoryQuery,
    options: RequestOptions = {}
  ): Promise<readonly IntervalCollectionResponse[]> {
    return this.request<readonly IntervalCollectionResponse[]>(
      "/api/v1/Metals/spot/ratio/history",
      query,
      options
    );
  }

  /** `GET /api/v1/Metals/spot/ratio/summary` — latest summary for metal ratios. */
  async metalsSpotRatioSummary(
    query: PairsQuery,
    options: RequestOptions = {}
  ): Promise<readonly SummaryResponse[]> {
    return this.request<readonly SummaryResponse[]>(
      "/api/v1/Metals/spot/ratio/summary",
      query,
      options
    );
  }

  /** `GET /api/v1/Metals/spot/summary` — latest spot summary. */
  async metalsSpotSummary(
    query: MetalsQuery,
    options: RequestOptions = {}
  ): Promise<readonly SummaryResponse[]> {
    return this.request<readonly SummaryResponse[]>("/api/v1/Metals/spot/summary", query, options);
  }

  /** `GET /api/v1/Metals/spot/supported` — symbols supported by the spot endpoints. */
  async metalsSpotSupported(
    query: CommonQuery = {},
    options: RequestOptions = {}
  ): Promise<readonly string[]> {
    return this.request<readonly string[]>("/api/v1/Metals/spot/supported", query, options);
  }

  /** `GET /api/v1/Metals/supported/currency` — currencies supported for conversion. */
  async metalsSupportedCurrency(
    query: CommonQuery = {},
    options: RequestOptions = {}
  ): Promise<readonly string[]> {
    return this.request<readonly string[]>("/api/v1/Metals/supported/currency", query, options);
  }

  private async request<T>(
    path: string,
    query: object | undefined,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, {}, query);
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

        const response = await this.fetchFn(url, {
          method: "GET",
          headers,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for GET ${path}`, response.status, parsed);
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
    throw new Error(`Request failed: GET ${path}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new NfusionClient(options)`. */
export function createClient(options: ClientOptions = {}): NfusionClient {
  return new NfusionClient(options);
}
