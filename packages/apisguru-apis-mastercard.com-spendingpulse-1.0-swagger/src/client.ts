/**
 * Zero-dependency TypeScript SDK for the Mastercard Spending Pulse API
 * (`apisguru-apis-mastercard.com-spendingpulse-1.0-swagger`).
 *
 * Only Web Standards are used: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/gasweekly", operationId: "getGasWeekly" },
  { method: "GET", path: "/parameters", operationId: "getParameters" },
  { method: "GET", path: "/spendingpulse", operationId: "getSpendingPulse" },
  { method: "GET", path: "/subscription", operationId: "getSubscription" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Paging parameters shared by every Spending Pulse resource. */
export interface PageParams {
  /** Starting record number to return. */
  CurrentRow?: string;
  /** Restricts the number of records returned below the server maximum. */
  Offset?: string;
}

/** Parameters accepted by `GET /spendingpulse`. */
export interface SpendingPulseParams extends PageParams {
  ProductLine?: string;
  PublicationCoveragePeriod?: string;
  Country?: string;
  ReportType?: string;
  Period?: string;
  Sector?: string;
  Ecomm?: string;
}

/** A single gasoline weekly record returned by `GET /gasweekly`. */
export interface GasWeeklyRecord {
  readonly AveragePricePerGalRegularGasoline?: string;
  readonly Country?: string;
  readonly PADDCode?: string;
  readonly PADDMillionsofBarrelsSold?: string;
  readonly PADDPercentChangeInBarrelsFromPriorWeek?: string;
  readonly PADDPercentChangeinBarrelsfrom52WeeksAgo?: string;
  readonly Period?: string;
  readonly ProductLine?: string;
  readonly PublicationCoveragePeriod?: string;
  readonly ReportType?: string;
  readonly Sector?: string;
  readonly Segment?: string;
  readonly SubSector?: string;
  readonly TotalBarrelsChangeFromPriorWeek?: string;
  readonly TotalMillionsOfBarrels4WeekAverage?: string;
  readonly TotalMillionsOfBarrelsDailyAverage?: string;
  readonly TotalMillionsOfBarrelsSold?: string;
  readonly TotalPercentChangeInBarrelsFrom52WeeksAgo?: string;
  readonly TotalPercentChangeInBarrelsFromPriorWeek?: string;
  readonly TotalPercentChangeInThe4WeekAverageFrom52WeeksAgo?: string;
  readonly WeekEndDate?: string;
}

/** Envelope returned by `GET /gasweekly`. */
export interface GasWeeklyListResponse {
  readonly GasWeeklyList?: {
    readonly Count?: string;
    readonly Message?: string;
    readonly GasWeeklyArray?: { readonly GasWeeklyRecord?: readonly GasWeeklyRecord[] };
  };
}

/** A single available/subscribed report descriptor from `GET /parameters`. */
export interface Parameter {
  readonly Country?: string;
  readonly Ecomm?: string;
  readonly Period?: string;
  readonly ProductLine?: string;
  readonly PublicationCoveragePeriod?: string;
  readonly ReportType?: string;
  readonly Sector?: string;
}

/** Envelope returned by `GET /parameters`. */
export interface ParameterListResponse {
  readonly ParameterList?: {
    readonly Count?: string;
    readonly Message?: string;
    readonly ParameterArray?: { readonly Parameter?: readonly Parameter[] };
  };
}

/** A single Spending Pulse data record from `GET /spendingpulse`. */
export interface SpendingPulseRecord {
  readonly Country?: string;
  readonly CurrencyOfForSalesValue?: string;
  readonly Ecomm?: string;
  readonly ImpliedDeflatorMonthOverMonthChange?: string;
  readonly ImpliedDeflatorYearOverYearChange?: string;
  readonly NonGregorianReportingPeriod?: string;
  readonly Period?: string;
  readonly PeriodEndDate?: string;
  readonly PeriodStartDate?: string;
  readonly PriceAdjustmentFlag?: string;
  readonly PriceIndex3MonthMovingAverageChange?: string;
  readonly PriceIndexMonthOverMonthChange?: string;
  readonly PriceIndexValue?: string;
  readonly PriceIndexYearOverYearChange?: string;
  readonly ProductLine?: string;
  readonly PublicationCoveragePeriod?: string;
  readonly ReportType?: string;
  readonly ReportingCalender?: string;
  readonly Sales3MonthMovingAverageChange?: string;
  readonly SalesMonthOverMonthChange?: string;
  readonly SalesValueIndex?: string;
  readonly SalesYearOverYearChange?: string;
  readonly SalesYearToDateChange?: string;
  readonly SameStoreSalesIndex3MonthMovingAverageChange?: string;
  readonly SameStoreSalesIndexYearOverYearChange?: string;
  readonly SeasonalAdjustmentFlag?: string;
  readonly Sector?: string;
  readonly Segment?: string;
  readonly SubGeographyValue?: string;
  readonly SubSector?: string;
  readonly TransactionIndex3MonthMovingAverageChange?: string;
  readonly TransactionIndexMonthOverMonthChange?: string;
  readonly TransactionIndexValue?: string;
  readonly TransactionIndexYearOverYearChange?: string;
}

/** Envelope returned by `GET /spendingpulse`. */
export interface SpendingPulseListResponse {
  readonly SpendingPulseList?: {
    readonly Count?: string;
    readonly Message?: string;
    readonly SpendingPulseArray?: {
      readonly SpendingPulseRecord?: readonly SpendingPulseRecord[];
    };
  };
}

/** A single subscription descriptor from `GET /subscription`. */
export interface Subscription {
  readonly Country?: string;
  readonly Ecomm?: string;
  readonly Period?: string;
  readonly ReportType?: string;
  readonly Sector?: string;
}

/** Envelope returned by `GET /subscription`. */
export interface SubscriptionListResponse {
  readonly SubscriptionList?: {
    readonly Count?: string;
    readonly Message?: string;
    readonly SubscriptionArray?: { readonly Subscription?: readonly Subscription[] };
  };
}

/** One error entry of the Mastercard error schema. */
export interface ApiErrorDetail {
  readonly Description?: string;
  readonly ReasonCode?: string;
  readonly Recoverable?: boolean;
  readonly Source?: string;
}

/** Payload of the OpenAPI `default` error response. */
export interface ErrorSchema {
  readonly Errors?: { readonly Error?: readonly ApiErrorDetail[] };
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the OpenAPI server URL. */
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

const DEFAULT_BASE_URL = "https://api.mastercard.com/spendingpulse/v1/spulse.svc";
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

function pageQuery(params: PageParams): Record<string, QueryValue> {
  return { CurrentRow: params.CurrentRow, Offset: params.Offset };
}

/**
 * Typed client for the Mastercard Spending Pulse API.
 *
 * @example
 * const client = new OrchidClient();
 * const subscriptions = await client.getSubscription({ Offset: "25" });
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

  /** `GET /gasweekly` — weekly gasoline demand report. */
  async getGasWeekly(
    params: PageParams = {},
    options: RequestOptions = {}
  ): Promise<GasWeeklyListResponse> {
    return this.request<GasWeeklyListResponse>("GET", "/gasweekly", pageQuery(params), options);
  }

  /** `GET /parameters` — available and subscribed report descriptors. */
  async getParameters(
    params: PageParams = {},
    options: RequestOptions = {}
  ): Promise<ParameterListResponse> {
    return this.request<ParameterListResponse>("GET", "/parameters", pageQuery(params), options);
  }

  /** `GET /spendingpulse` — Spending Pulse reports except the gasoline weekly one. */
  async getSpendingPulse(
    params: SpendingPulseParams = {},
    options: RequestOptions = {}
  ): Promise<SpendingPulseListResponse> {
    const { CurrentRow, Offset, ProductLine, PublicationCoveragePeriod, Country, ReportType, Period, Sector, Ecomm } =
      params;
    return this.request<SpendingPulseListResponse>(
      "GET",
      "/spendingpulse",
      {
        CurrentRow,
        Offset,
        ProductLine,
        PublicationCoveragePeriod,
        Country,
        ReportType,
        Period,
        Sector,
        Ecomm,
      },
      options
    );
  }

  /** `GET /subscription` — reports the caller is subscribed to. */
  async getSubscription(
    params: PageParams = {},
    options: RequestOptions = {}
  ): Promise<SubscriptionListResponse> {
    return this.request<SubscriptionListResponse>("GET", "/subscription", pageQuery(params), options);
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
