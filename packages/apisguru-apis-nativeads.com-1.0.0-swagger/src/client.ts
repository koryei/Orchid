/**
 * Zero-dependency TypeScript SDK for the Native Ads Publisher API.
 * Uses only Web Standards: fetch, URL, Headers, URLSearchParams, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export interface AuthResponse {
  success?: boolean;
  token?: string;
}

export interface ModelError {
  success?: boolean;
  errors?: string[];
}

export interface Totals {
  total_clicks?: string;
  total_cpc?: string;
  total_ctr?: string;
  total_earnings?: string;
  total_impressions?: string;
  total_net_ecpm?: string;
  total_rpm?: string;
}

export interface ReportsDailyItem {
  clicks?: string;
  cpc?: string;
  ctr?: string;
  date?: string;
  earnings?: string;
  impressions?: string;
  net_ecpm?: string;
  rpm?: string;
}

export interface ReportsDailyResponse {
  success?: boolean;
  total_count?: number;
  items?: ReportsDailyItem[];
  totals?: Totals;
}

export interface ReportsWebsiteItem {
  clicks?: string;
  cpc?: string;
  ctr?: string;
  date?: string;
  earnings?: string;
  impressions?: string;
  net_ecpm?: string;
  rpm?: string;
}

export interface ReportsWebsiteResponse {
  success?: boolean;
  total_count?: number;
  items?: ReportsWebsiteItem[];
  totals?: Totals;
}

export interface ReportsWidgetItem {
  /** widget name */
  campaign?: string;
  /** widget id */
  campaign_id?: string;
  clicks?: string;
  cpc?: string;
  ctr?: string;
  earnings?: string;
  impressions?: string;
  net_ecpm?: string;
  rpm?: string;
}

export interface ReportsWidgetResponse {
  success?: boolean;
  total_count?: number;
  items?: ReportsWidgetItem[];
  totals?: Totals;
}

export interface LoginParams {
  username: string;
  password: string;
}

export interface ReportParams {
  token: string;
  startDate: string;
  endDate: string;
  limit: number;
  page: number;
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
  { method: "POST", path: "/auth/default/login", operationId: "postAuthDefaultLogin" },
  { method: "GET", path: "/publisher/reports/daily", operationId: "getPublisherReportsDaily" },
  { method: "GET", path: "/publisher/reports/website", operationId: "getPublisherReportsWebsite" },
  { method: "GET", path: "/publisher/reports/widget", operationId: "getPublisherReportsWidget" },
];

const DEFAULT_BASE_URL = "https://api.nativeads.com";
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

function assertSafeBaseUrl(baseUrl: string): URL {
  const url = new URL(baseUrl);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  return url;
}

function buildUrl(baseUrl: string, path: string, query: Record<string, string | number | undefined>): string {
  const base = assertSafeBaseUrl(baseUrl);
  const basePath = base.pathname.replace(/\/+$/, "");
  const rel = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${base.origin}${basePath}${rel}`);
  if (url.origin !== base.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null && value !== "") {
      url.searchParams.set(key, String(value));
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

function assertDate(name: string, value: string): string {
  if (!DATE_PATTERN.test(value)) {
    throw new Error(`${name} must be formatted as YYYY-MM-DD`);
  }
  return value;
}

function assertPositiveInt(name: string, value: number): number {
  if (!Number.isInteger(value) || value < 1) {
    throw new Error(`${name} must be a positive integer`);
  }
  return value;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

interface RequestOptions {
  method: string;
  path: string;
  query?: Record<string, string | number | undefined>;
  form?: Record<string, string>;
}

export class NativeAdsClient {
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

  private async request<T>(options: RequestOptions): Promise<T> {
    const url = buildUrl(this.baseUrl, options.path, options.query ?? {});
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.headers)) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      let body: string | undefined;
      if (options.form) {
        const form = new URLSearchParams();
        for (const [key, value] of Object.entries(options.form)) {
          form.set(key, value);
        }
        body = form.toString();
        headers.set("Content-Type", "application/x-www-form-urlencoded");
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const response = await this.fetchFn(url, {
          method: options.method,
          headers,
          body,
          signal: controller.signal,
        });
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

  /** Returns Native Ads Publisher API token (POST /auth/default/login). */
  async login(params: LoginParams): Promise<AuthResponse> {
    if (!params.username) throw new Error("username is required");
    if (!params.password) throw new Error("password is required");
    return this.request<AuthResponse>({
      method: "POST",
      path: "/auth/default/login",
      form: { username: params.username, password: params.password },
    });
  }

  /** Returns publisher statistics split by date (GET /publisher/reports/daily). */
  async getDailyReport(params: ReportParams): Promise<ReportsDailyResponse> {
    return this.request<ReportsDailyResponse>({
      method: "GET",
      path: "/publisher/reports/daily",
      query: this.reportQuery(params),
    });
  }

  /** Returns publisher statistics split by website (GET /publisher/reports/website). */
  async getWebsiteReport(params: ReportParams): Promise<ReportsWebsiteResponse> {
    return this.request<ReportsWebsiteResponse>({
      method: "GET",
      path: "/publisher/reports/website",
      query: this.reportQuery(params),
    });
  }

  /** Returns publisher statistics split by widget (GET /publisher/reports/widget). */
  async getWidgetReport(params: ReportParams): Promise<ReportsWidgetResponse> {
    return this.request<ReportsWidgetResponse>({
      method: "GET",
      path: "/publisher/reports/widget",
      query: this.reportQuery(params),
    });
  }

  private reportQuery(params: ReportParams): Record<string, string | number> {
    if (!params.token) throw new Error("token is required");
    return {
      token: params.token,
      startDate: assertDate("startDate", params.startDate),
      endDate: assertDate("endDate", params.endDate),
      limit: assertPositiveInt("limit", params.limit),
      page: assertPositiveInt("page", params.page),
    };
  }
}

export function createClient(options: ClientOptions = {}): NativeAdsClient {
  return new NativeAdsClient(options);
}
