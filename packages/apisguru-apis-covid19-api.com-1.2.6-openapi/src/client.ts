/**
 * Zero-dependency TypeScript SDK for the COVID-19 data API.
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export type ResponseFormat = "json" | "xml";

export type DateFormat = "YYYY-MM-DD" | "YYYY-DD-MM" | "DD-MM-YYYY" | "MM-DD-YYYY";

export interface CountryStats {
  country?: string;
  confirmed?: number;
  deaths?: number;
  recovered?: number;
  critical?: number;
  latitude?: number;
  longitude?: number;
  lastChange?: string;
  lastUpdate?: string;
}

export interface CountryHelp {
  name?: string;
  "alpha-2-code"?: string;
  "alpha-3-code"?: string;
  latitude?: number;
  longitude?: number;
}

export interface ProvinceStats {
  active?: number;
  confirmed?: number;
  deaths?: number;
  recovered?: number;
}

export interface DailyReport {
  country?: string;
  date?: string;
  latitude?: number;
  longitude?: number;
  province?: ProvinceStats[];
}

export interface TotalsStats {
  confirmed?: number;
  deaths?: number;
  recovered?: number;
  critical?: number;
  lastChange?: string;
  lastUpdate?: string;
}

export interface DailyTotals {
  date?: string;
  active?: number;
  confirmed?: number;
  deaths?: number;
  recovered?: number;
  critical?: number;
}

export interface FormatOptions {
  format?: ResponseFormat;
}

export interface DateOptions extends FormatOptions {
  dateFormat?: DateFormat;
}

export interface CountryByNameParams extends FormatOptions {
  name: string;
}

export interface CountryByCodeParams extends FormatOptions {
  code: string;
}

export interface DailyReportAllParams extends DateOptions {
  date: string;
}

export interface DailyReportByCodeParams extends DateOptions {
  code: string;
  date: string;
}

export interface DailyReportByNameParams extends DateOptions {
  name: string;
  date: string;
}

export interface DailyTotalsParams extends DateOptions {
  date?: string;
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
  { method: "GET", path: "/country", operationId: "getLatestCountryDataByName" },
  { method: "GET", path: "/country/all", operationId: "getLatestAllCountries" },
  { method: "GET", path: "/country/code", operationId: "getLatestCountryDataByCode" },
  { method: "GET", path: "/help/countries", operationId: "getListOfCountries" },
  { method: "GET", path: "/report/country/all", operationId: "getDailyReportAllCountries" },
  { method: "GET", path: "/report/country/code", operationId: "getDailyReportByCountryCode" },
  { method: "GET", path: "/report/country/name", operationId: "getDailyReportByCountryName" },
  { method: "GET", path: "/report/totals", operationId: "getDailyReportTotals" },
  { method: "GET", path: "/totals", operationId: "getLatestTotals" },
];

const DEFAULT_BASE_URL = "https://covid19-api.com";

type Query = Record<string, string | undefined>;

function buildUrl(baseUrl: string, path: string, query: Query): string {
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
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== "") {
      url.searchParams.set(key, value);
    }
  }
  return url.toString();
}

function safeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function formatQuery(options: FormatOptions): Query {
  return { format: options.format };
}

function dateQuery(options: DateOptions): Query {
  return { "date-format": options.dateFormat, format: options.format };
}

export class Covid19Client {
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

  private async request<T>(path: string, query: Query): Promise<T> {
    const url = buildUrl(this.baseUrl, path, query);
    for (let attempt = 0; ; attempt++) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.headers)) {
        headers.set(key, safeHeaderValue(value));
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const response = await this.fetchFn(url, { method: "GET", headers, signal: controller.signal });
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
        if (!retryable || attempt >= this.maxRetries) {
          throw new ApiError(`HTTP ${response.status}`, response.status, parsed);
        }
        const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
        await sleep(retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : this.baseDelayMs * (attempt + 1));
      } catch (error) {
        if (error instanceof ApiError) {
          if (error.status < 500 && error.status !== 429) throw error;
          if (attempt >= this.maxRetries) throw error;
        } else if (attempt >= this.maxRetries) {
          throw error;
        }
        await sleep(this.baseDelayMs * (attempt + 1));
      } finally {
        clearTimeout(timer);
      }
    }
  }

  /** Latest data for one country by name (GET /country). */
  getLatestCountryDataByName(params: CountryByNameParams): Promise<CountryStats[]> {
    return this.request<CountryStats[]>("/country", { name: params.name, ...formatQuery(params) });
  }

  /** Latest data for every country (GET /country/all). */
  getLatestAllCountries(options: FormatOptions = {}): Promise<CountryStats[]> {
    return this.request<CountryStats[]>("/country/all", formatQuery(options));
  }

  /** Latest data for one country by ISO 3166-1 code (GET /country/code). */
  getLatestCountryDataByCode(params: CountryByCodeParams): Promise<CountryStats[]> {
    return this.request<CountryStats[]>("/country/code", { code: params.code, ...formatQuery(params) });
  }

  /** Country names, alpha-2/alpha-3 codes and coordinates (GET /help/countries). */
  getListOfCountries(options: FormatOptions = {}): Promise<CountryHelp[]> {
    return this.request<CountryHelp[]>("/help/countries", formatQuery(options));
  }

  /** Daily report for all countries on a date (GET /report/country/all). */
  getDailyReportAllCountries(params: DailyReportAllParams): Promise<DailyReport[]> {
    return this.request<DailyReport[]>("/report/country/all", { date: params.date, ...dateQuery(params) });
  }

  /** Daily report for one country code on a date (GET /report/country/code). */
  getDailyReportByCountryCode(params: DailyReportByCodeParams): Promise<DailyReport[]> {
    return this.request<DailyReport[]>("/report/country/code", {
      code: params.code,
      date: params.date,
      ...dateQuery(params),
    });
  }

  /** Daily report for one country name on a date (GET /report/country/name). */
  getDailyReportByCountryName(params: DailyReportByNameParams): Promise<DailyReport[]> {
    return this.request<DailyReport[]>("/report/country/name", {
      name: params.name,
      date: params.date,
      ...dateQuery(params),
    });
  }

  /** Daily report totals for the whole world (GET /report/totals). */
  getDailyReportTotals(params: DailyTotalsParams = {}): Promise<DailyTotals[]> {
    return this.request<DailyTotals[]>("/report/totals", { date: params.date, ...dateQuery(params) });
  }

  /** Latest totals for the whole world (GET /totals). */
  getLatestTotals(options: FormatOptions = {}): Promise<TotalsStats[]> {
    return this.request<TotalsStats[]>("/totals", formatQuery(options));
  }
}

export function createClient(options: ClientOptions = {}): Covid19Client {
  return new Covid19Client(options);
}
