/**
 * Zero-dependency TypeScript SDK for the iDT Beyond IATU API (`v1`).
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
  { method: "GET", path: "/iatu/balance", operationId: "getBalance" },
  { method: "GET", path: "/iatu/charges/reports/all", operationId: "getChargesReport" },
  { method: "GET", path: "/iatu/charges/reports/all.csv", operationId: "getChargesReportCsv" },
  { method: "GET", path: "/iatu/number-validator", operationId: "validateMobileNumber" },
  { method: "GET", path: "/iatu/products/promotions", operationId: "getPromotions" },
  { method: "GET", path: "/iatu/products/reports/all", operationId: "getProductReport" },
  { method: "GET", path: "/iatu/products/reports/all.csv", operationId: "getProductReportCsv" },
  { method: "GET", path: "/iatu/products/reports/local-value", operationId: "getLocalValue" },
  { method: "POST", path: "/iatu/topups", operationId: "createTopup" },
  { method: "POST", path: "/iatu/topups/reports", operationId: "searchTopups" },
  { method: "GET", path: "/iatu/topups/reports/all", operationId: "getTopupsReport" },
  { method: "GET", path: "/iatu/topups/reports/all.csv", operationId: "getTopupsReportCsv" },
  { method: "GET", path: "/iatu/topups/reports/totals", operationId: "getTopupsTotals" },
  { method: "POST", path: "/iatu/topups/reverse", operationId: "reverseTopup" },
  { method: "GET", path: "/status", operationId: "getStatus" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Any JSON scalar returned by the API. */
export type JsonPrimitive = string | number | boolean | null;

/** Any JSON value returned by the API. */
export type JsonValue = JsonPrimitive | JsonObject | JsonValue[];

/** A JSON object returned by the API. */
export interface JsonObject {
  readonly [key: string]: JsonValue;
}

/** Date range used by every report endpoint (`YYYY-MM-DD`, America/New_York). */
export interface DateRangeParams {
  readonly dateFrom: string;
  readonly dateTo: string;
}

/** Parameters of `GET /iatu/number-validator`. */
export interface NumberValidationParams {
  readonly countryCode: string;
  readonly mobileNumber: string;
}

/** Parameters of `GET /iatu/products/reports/local-value`. */
export interface LocalValueParams {
  readonly countryCode: string;
  readonly carrierCode: string;
  readonly amount: number;
  readonly currencyCode: string;
}

/** Body of `POST /iatu/topups`. */
export interface TopupRequest {
  readonly amount?: number;
  readonly carrierCode?: string;
  readonly clientTransactionId?: string;
  readonly countryCode?: string;
  readonly mobileNumber?: string;
  readonly plan?: string;
  readonly productCode?: string;
  readonly terminalId?: string;
}

/** Body of `POST /iatu/topups/reports`. */
export interface TopupsReportRequest {
  readonly clientTransactionId?: string;
  readonly dateFrom?: string;
  readonly dateTo?: string;
  readonly toServiceNumber?: string;
  readonly typeOfReport?: string;
}

/** Body of `POST /iatu/topups/reverse`. */
export interface TopupReversalRequest {
  readonly clientTransactionId?: string;
  readonly toServiceNumber?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Application ID sent as the `x-idt-beyond-app-id` header. */
  appId?: string;
  /** Application key sent as the `x-idt-beyond-app-key` header. */
  appKey?: string;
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
  readonly signal?: AbortSignal;
  /** Per-call application ID overriding the client one. */
  readonly appId?: string;
  /** Per-call application key overriding the client one. */
  readonly appKey?: string;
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

interface RequestConfig {
  readonly query?: Record<string, QueryValue>;
  readonly body?: Record<string, unknown>;
  readonly text?: boolean;
}

const DEFAULT_BASE_URL = "https://api.idtbeyond.com/v1";
const APP_ID_HEADER = "x-idt-beyond-app-id";
const APP_KEY_HEADER = "x-idt-beyond-app-key";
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

function compact(source: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(source)) {
    if (value !== undefined) {
      out[key] = value;
    }
  }
  return out;
}

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    throw new ApiError("Malformed JSON response", 200, text);
  }
}

/**
 * Typed client for the iDT Beyond IATU API.
 *
 * @example
 * const client = new OrchidClient({ appId: "APP_ID", appKey: "APP_KEY" });
 * const balance = await client.getBalance();
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly appId: string | undefined;
  private readonly appKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.appId = options.appId;
    this.appKey = options.appKey;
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
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /iatu/balance` — account balance. */
  getBalance(options: RequestOptions = {}): Promise<JsonValue> {
    return this.request("GET", "/iatu/balance", {}, options);
  }

  /** `GET /iatu/charges/reports/all` — charges by date range as JSON. */
  getChargesReport(params: DateRangeParams, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request("GET", "/iatu/charges/reports/all", { query: dateRangeQuery(params) }, options);
  }

  /** `GET /iatu/charges/reports/all.csv` — charges by date range as CSV. */
  getChargesReportCsv(params: DateRangeParams, options: RequestOptions = {}): Promise<string> {
    return this.request(
      "GET",
      "/iatu/charges/reports/all.csv",
      { query: dateRangeQuery(params), text: true },
      options
    );
  }

  /** `GET /iatu/number-validator` — mobile number validation. */
  validateMobileNumber(params: NumberValidationParams, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request(
      "GET",
      "/iatu/number-validator",
      { query: { country_code: params.countryCode, mobile_number: params.mobileNumber } },
      options
    );
  }

  /** `GET /iatu/products/promotions` — current promotions. */
  getPromotions(options: RequestOptions = {}): Promise<JsonValue> {
    return this.request("GET", "/iatu/products/promotions", {}, options);
  }

  /** `GET /iatu/products/reports/all` — products, ranges and commissions as JSON. */
  getProductReport(options: RequestOptions = {}): Promise<JsonValue> {
    return this.request("GET", "/iatu/products/reports/all", {}, options);
  }

  /** `GET /iatu/products/reports/all.csv` — products, ranges and commissions as CSV. */
  getProductReportCsv(options: RequestOptions = {}): Promise<string> {
    return this.request("GET", "/iatu/products/reports/all.csv", { text: true }, options);
  }

  /** `GET /iatu/products/reports/local-value` — estimated local value of a product. */
  getLocalValue(params: LocalValueParams, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request(
      "GET",
      "/iatu/products/reports/local-value",
      {
        query: {
          country_code: params.countryCode,
          carrier_code: params.carrierCode,
          amount: params.amount,
          currency_code: params.currencyCode,
        },
      },
      options
    );
  }

  /** `POST /iatu/topups` — topup a mobile phone. */
  createTopup(body: TopupRequest, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request(
      "POST",
      "/iatu/topups",
      {
        body: compact({
          amount: body.amount,
          carrier_code: body.carrierCode,
          client_transaction_id: body.clientTransactionId,
          country_code: body.countryCode,
          mobile_number: body.mobileNumber,
          plan: body.plan,
          product_code: body.productCode,
          terminal_id: body.terminalId,
        }),
      },
      options
    );
  }

  /** `POST /iatu/topups/reports` — search topup transactions. */
  searchTopups(body: TopupsReportRequest, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request(
      "POST",
      "/iatu/topups/reports",
      {
        body: compact({
          client_transaction_id: body.clientTransactionId,
          date_from: body.dateFrom,
          date_to: body.dateTo,
          to_service_number: body.toServiceNumber,
          type_of_report: body.typeOfReport,
        }),
      },
      options
    );
  }

  /** `GET /iatu/topups/reports/all` — topups by date range as JSON. */
  getTopupsReport(params: DateRangeParams, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request("GET", "/iatu/topups/reports/all", { query: dateRangeQuery(params) }, options);
  }

  /** `GET /iatu/topups/reports/all.csv` — topups by date range as CSV. */
  getTopupsReportCsv(params: DateRangeParams, options: RequestOptions = {}): Promise<string> {
    return this.request(
      "GET",
      "/iatu/topups/reports/all.csv",
      { query: dateRangeQuery(params), text: true },
      options
    );
  }

  /** `GET /iatu/topups/reports/totals` — topup totals by date range. */
  getTopupsTotals(params: DateRangeParams, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request("GET", "/iatu/topups/reports/totals", { query: dateRangeQuery(params) }, options);
  }

  /** `POST /iatu/topups/reverse` — reversal of a topup. */
  reverseTopup(body: TopupReversalRequest, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request(
      "POST",
      "/iatu/topups/reverse",
      {
        body: compact({
          client_transaction_id: body.clientTransactionId,
          to_service_number: body.toServiceNumber,
        }),
      },
      options
    );
  }

  /** `GET /status` — API status check. */
  getStatus(options: RequestOptions = {}): Promise<JsonValue> {
    return this.request("GET", "/status", {}, options);
  }

  private async request<T>(
    method: string,
    path: string,
    config: RequestConfig,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, config.query);
    const payload = config.body === undefined ? undefined : JSON.stringify(config.body);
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
        headers.set("Accept", config.text === true ? "text/csv, application/json" : "application/json");
        const appId = options.appId ?? this.appId;
        const appKey = options.appKey ?? this.appKey;
        if (appId !== undefined) {
          headers.set(APP_ID_HEADER, sanitizeHeaderValue(appId));
        }
        if (appKey !== undefined) {
          headers.set(APP_KEY_HEADER, sanitizeHeaderValue(appKey));
        }
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed: unknown = config.text === true ? text : text.length === 0 ? undefined : parseJson(text);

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

function dateRangeQuery(params: DateRangeParams): Record<string, QueryValue> {
  return { date_from: params.dateFrom, date_to: params.dateTo };
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
