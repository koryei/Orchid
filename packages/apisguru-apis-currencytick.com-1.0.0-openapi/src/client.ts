/**
 * Zero-dependency TypeScript SDK for the Currencytick exchange-rate API.
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export interface HealthStatus {
  status?: string;
}

export interface ExchangeRate {
  amount?: string;
  date?: string;
  from?: string;
  rate?: number;
  to?: string;
}

export interface HealthcheckParams {
  signal?: AbortSignal;
}

export interface HistoricalRateParams {
  apikey: string;
  base: string;
  target: string;
  date: string;
}

export interface LiveRateParams {
  apikey: string;
  base: string;
  target: string;
  amount?: number;
}

export interface SupportedCurrenciesParams {
  apikey: string;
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
  { method: "GET", path: "/healthcheck", operationId: "healthcheck" },
  { method: "GET", path: "/historical", operationId: "historicalExchangeRate" },
  { method: "GET", path: "/live", operationId: "liveCurrencyExchangeRate" },
  { method: "GET", path: "/supported_currencies", operationId: "listOfSupportedCurrencies" },
];

const DEFAULT_BASE_URL = "https://api.currencytick.com";

type QueryValue = string | number | undefined;

function parseBaseUrl(baseUrl: string): URL {
  const url = new URL(baseUrl);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  return url;
}

function buildUrl(baseUrl: string, path: string, query: Record<string, QueryValue>): string {
  const base = parseBaseUrl(baseUrl);
  const basePath = base.pathname.replace(/\/+$/, "");
  const rel = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${base.origin}${basePath}${rel}`);
  if (url.origin !== base.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === "") continue;
    url.searchParams.set(key, String(value));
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
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class CurrencytickClient {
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

  private async requestText(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    signal?: AbortSignal
  ): Promise<string> {
    const url = buildUrl(this.baseUrl, path, query);
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.headers)) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      if (signal) {
        if (signal.aborted) controller.abort();
        else signal.addEventListener("abort", onAbort, { once: true });
      }
      try {
        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
        const text = await response.text();
        if (response.ok) {
          return text;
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
        throw new ApiError(`HTTP ${response.status}`, response.status, text);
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
        if (signal) signal.removeEventListener("abort", onAbort);
      }
    }
    throw lastError;
  }

  private async requestJson<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    signal?: AbortSignal
  ): Promise<T> {
    const text = await this.requestText(method, path, query, signal);
    if (text.trim().length === 0) {
      throw new ApiError("Empty response body", 200, text);
    }
    try {
      return JSON.parse(text) as T;
    } catch {
      throw new ApiError("Malformed JSON response", 200, text);
    }
  }

  /** Check that the service is up (GET /healthcheck). */
  async healthcheck(params: HealthcheckParams = {}): Promise<HealthStatus> {
    return this.requestJson<HealthStatus>("GET", "/healthcheck", {}, params.signal);
  }

  /** Get the exchange rate on a specific date (GET /historical). */
  async historicalExchangeRate(params: HistoricalRateParams): Promise<ExchangeRate> {
    if (!params.apikey) throw new Error("apikey is required");
    return this.requestJson<ExchangeRate>("GET", "/historical", {
      apikey: params.apikey,
      base: params.base,
      target: params.target,
      date: params.date,
    });
  }

  /** Get the live exchange rate between two currencies (GET /live). */
  async liveCurrencyExchangeRate(params: LiveRateParams): Promise<ExchangeRate> {
    if (!params.apikey) throw new Error("apikey is required");
    return this.requestJson<ExchangeRate>("GET", "/live", {
      apikey: params.apikey,
      base: params.base,
      target: params.target,
      amount: params.amount,
    });
  }

  /** Get the raw supported-currency payload (GET /supported_currencies, text/plain). */
  async supportedCurrenciesRaw(params: SupportedCurrenciesParams): Promise<string> {
    if (!params.apikey) throw new Error("apikey is required");
    return this.requestText("GET", "/supported_currencies", { apikey: params.apikey });
  }

  /** Get the list of supported currencies (GET /supported_currencies). */
  async listOfSupportedCurrencies(params: SupportedCurrenciesParams): Promise<string[]> {
    const raw = await this.supportedCurrenciesRaw(params);
    return parseCurrencyList(raw);
  }
}

export function parseCurrencyList(raw: string): string[] {
  const trimmed = raw.trim();
  if (trimmed.length === 0) return [];
  try {
    const parsed: unknown = JSON.parse(trimmed);
    if (Array.isArray(parsed)) {
      return parsed.filter((item): item is string => typeof item === "string");
    }
    if (parsed && typeof parsed === "object" && "list" in parsed) {
      const list = (parsed as { list?: unknown }).list;
      if (Array.isArray(list)) {
        return list.filter((item): item is string => typeof item === "string");
      }
    }
    return [];
  } catch {
    return trimmed
      .replace(/[{}\[\]":]/g, " ")
      .split(/[,\s]+/)
      .map((item) => item.trim())
      .filter((item) => item.length > 0 && item !== "list");
  }
}

export function createClient(options: ClientOptions = {}): CurrencytickClient {
  return new CurrencytickClient(options);
}
