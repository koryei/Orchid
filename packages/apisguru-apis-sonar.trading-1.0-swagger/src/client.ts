/**
 * Zero-dependency TypeScript SDK for the Sonar Trading currency API
 * (`apisguru-apis-sonar.trading-1.0-swagger`).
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
  { method: "GET", path: "/convert", operationId: "convertCurrency" },
  { method: "GET", path: "/country/currencies", operationId: "listCountryCurrencies" },
  { method: "GET", path: "/digital/currencies", operationId: "listDigitalCurrencies" },
  { method: "GET", path: "/history", operationId: "getHistory" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Currency code, e.g. `EUR`, `USD` or a crypto ticker such as `BTC`. */
export type CurrencyCode = string;

/** Conversion result for a single target currency. */
export interface ConversionRate {
  readonly from?: CurrencyCode;
  readonly to?: CurrencyCode;
  readonly amount?: number;
  readonly result?: number;
  readonly rate?: number;
}

/** Payload returned by `GET /convert`. */
export interface ConvertResult {
  readonly from?: CurrencyCode;
  readonly amount?: number;
  readonly decimal_places?: number;
  readonly result?: Readonly<Record<string, number>> | readonly ConversionRate[];
  readonly [key: string]: unknown;
}

/** Payload returned by `GET /history`. */
export interface HistoryResult {
  readonly from?: CurrencyCode;
  readonly date?: string;
  readonly amount?: number;
  readonly result?: Readonly<Record<string, number>> | readonly ConversionRate[];
  readonly [key: string]: unknown;
}

/** One currency entry of the country / digital currency catalogues. */
export interface CurrencyEntry {
  readonly code?: string;
  readonly name?: string;
  readonly country?: string;
  readonly symbol?: string;
  readonly [key: string]: unknown;
}

/** Payload returned by the catalogue endpoints. */
export type CurrencyCatalog = readonly CurrencyEntry[] | Readonly<Record<string, unknown>>;

/** Parameters accepted by {@link OrchidClient.convertCurrency}. */
export interface ConvertParams {
  /** Currency to convert from, e.g. `EUR`. */
  from: CurrencyCode;
  /** Comma separated list of target currency codes, e.g. `USD,GBP`. */
  to: string;
  /** Amount to convert; the API assumes `1` when omitted. */
  amount?: string | number;
  /** Decimal places in the output; the API assumes `12` when omitted. */
  decimalPlaces?: string | number;
}

/** Parameters accepted by {@link OrchidClient.getHistory}. */
export interface HistoryParams {
  /** Currency to convert from, e.g. `EUR`. */
  from: CurrencyCode;
  /** Comma separated list of target currency codes, e.g. `USD,GBP`. */
  to: string;
  /** UTC date in the form `YYYY-MM-DD` (data available from 2018-06-19). */
  date: string;
  /** Amount to convert; the API assumes `1` when omitted. */
  amount?: string | number;
  /** Decimal places in the output; the API assumes `4` when omitted. */
  decimalPlaces?: string | number;
}

/** Parameters accepted by the catalogue endpoints. */
export interface CatalogParams {
  /** Language for currency names; the API currently supports `EN`. */
  language?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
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

const DEFAULT_BASE_URL = "https://sonar.trading/api/v1";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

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

/**
 * Typed client for the Sonar Trading currency API.
 *
 * @example
 * const client = new OrchidClient();
 * const converted = await client.convertCurrency({ from: "EUR", to: "USD", amount: 10 });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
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
    return url;
  }

  /** `GET /convert` — convert an amount into several currencies. */
  async convertCurrency(params: ConvertParams, options: RequestOptions = {}): Promise<ConvertResult> {
    return this.request<ConvertResult>(
      "GET",
      "/convert",
      {
        from: params.from,
        to: params.to,
        amount: params.amount,
        decimal_places: params.decimalPlaces,
      },
      options
    );
  }

  /** `GET /country/currencies` — every country currency known to the service. */
  async listCountryCurrencies(params: CatalogParams = {}, options: RequestOptions = {}): Promise<CurrencyCatalog> {
    return this.request<CurrencyCatalog>("GET", "/country/currencies", { language: params.language }, options);
  }

  /** `GET /digital/currencies` — every digital currency known to the service. */
  async listDigitalCurrencies(params: CatalogParams = {}, options: RequestOptions = {}): Promise<CurrencyCatalog> {
    return this.request<CurrencyCatalog>("GET", "/digital/currencies", { language: params.language }, options);
  }

  /** `GET /history` — historic rate between currencies for a UTC date. */
  async getHistory(params: HistoryParams, options: RequestOptions = {}): Promise<HistoryResult> {
    if (!DATE_PATTERN.test(params.date)) {
      throw new ApiError(`Invalid date "${params.date}": expected YYYY-MM-DD`, 422, params.date);
    }
    return this.request<HistoryResult>(
      "GET",
      "/history",
      {
        from: params.from,
        to: params.to,
        date: params.date,
        amount: params.amount,
        decimal_places: params.decimalPlaces,
      },
      options
    );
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
