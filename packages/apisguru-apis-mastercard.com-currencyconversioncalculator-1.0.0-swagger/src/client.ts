/**
 * Zero-dependency TypeScript SDK for the Mastercard Settlement Currency Rate
 * converter API (`apisguru-apis-mastercard.com-currencyconversioncalculator-1.0.0-swagger`).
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
  { method: "GET", path: "/conversion-rate", operationId: "getConversionDetailUsingGET" },
  { method: "GET", path: "/conversion-rate-issued", operationId: "isRateIssuedUsingGET" },
  { method: "GET", path: "/settlement-currencies", operationId: "getCurrencyRateDataUsingGET" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Conversion details nested inside a conversion-rate response. */
export interface Conversion {
  readonly bankFee?: number;
  readonly conversionRate?: number;
  readonly crdhldBillAmt?: number;
  readonly crdhldBillCurr?: string;
  readonly errorCode?: string;
  readonly errorMessage?: string;
  readonly fxDate?: string;
  readonly transAmt?: number;
  readonly transCurr?: string;
}

/** Envelope returned by `GET /conversion-rate`. */
export interface ConversionRateResponse {
  readonly data?: Conversion;
  readonly date?: string;
  readonly description?: string;
  readonly name?: string;
  readonly type?: string;
}

/** Settlement rate issuance payload. */
export interface SettlementRateIssued {
  readonly rateIssued?: string;
}

/** Envelope returned by `GET /conversion-rate-issued`. */
export interface SettlementRateIssuedResponse {
  readonly data?: SettlementRateIssued;
  readonly date?: string;
  readonly description?: string;
  readonly name?: string;
}

/** A single settlement currency entry. */
export interface Currency {
  readonly alphaCd?: string;
  readonly currNam?: string;
}

/** Settlement currency collection. */
export interface SettlementCurrency {
  readonly currencies?: readonly Currency[];
}

/** Envelope returned by `GET /settlement-currencies`. */
export interface SettlementCurrencyResponse {
  readonly data?: SettlementCurrency;
  readonly date?: string;
  readonly description?: string;
  readonly name?: string;
}

/** Parameters accepted by {@link OrchidClient.getConversionRate}. */
export interface ConversionRateParams {
  /** Date of the requested FX rates, e.g. `2019-09-30`. */
  fxDate: string;
  /** Currency of the transaction, e.g. `ALL`. */
  transCurr: string;
  /** Cardholder billing currency, e.g. `DZD`. */
  crdhldBillCurr: string;
  /** Amount in the transaction currency. */
  transAmt: number;
  /** Additional fees imposed by the bank. */
  bankFee?: number;
}

/** Parameters accepted by {@link OrchidClient.isRateIssued}. */
export interface RateIssuedParams {
  /** The date by which the rate would have been issued, e.g. `2019-08-08`. */
  date?: string;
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

const DEFAULT_BASE_URL = "https://api.mastercard.com/mcapi/settlement/currencyrate";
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

function normalizeBaseUrl(baseUrl: string): string {
  const withProtocol = baseUrl.startsWith("//") ? `https:${baseUrl}` : baseUrl;
  return withProtocol.endsWith("/") ? withProtocol.slice(0, -1) : withProtocol;
}

/**
 * Typed client for the Mastercard Settlement Currency Rate converter API.
 *
 * @example
 * const client = new OrchidClient();
 * const rate = await client.getConversionRate({
 *   fxDate: "2019-09-30",
 *   transCurr: "ALL",
 *   crdhldBillCurr: "DZD",
 *   transAmt: 23,
 * });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = normalizeBaseUrl(options.baseUrl ?? DEFAULT_BASE_URL);
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${this.baseUrl}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    const origin = new URL(this.baseUrl).origin;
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

  /** `GET /conversion-rate` — currency conversion rate details for one transaction. */
  async getConversionRate(
    params: ConversionRateParams,
    options: RequestOptions = {}
  ): Promise<ConversionRateResponse> {
    return this.request<ConversionRateResponse>(
      "GET",
      "/conversion-rate",
      {
        fxDate: params.fxDate,
        transCurr: params.transCurr,
        crdhldBillCurr: params.crdhldBillCurr,
        bankFee: params.bankFee,
        transAmt: params.transAmt,
      },
      options
    );
  }

  /** `GET /conversion-rate-issued` — whether the settlement rate has been issued. */
  async isRateIssued(
    params: RateIssuedParams = {},
    options: RequestOptions = {}
  ): Promise<SettlementRateIssuedResponse> {
    return this.request<SettlementRateIssuedResponse>(
      "GET",
      "/conversion-rate-issued",
      { date: params.date },
      options
    );
  }

  /** `GET /settlement-currencies` — list of supported settlement currencies. */
  async getSettlementCurrencies(
    options: RequestOptions = {}
  ): Promise<SettlementCurrencyResponse> {
    return this.request<SettlementCurrencyResponse>("GET", "/settlement-currencies", {}, options);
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
