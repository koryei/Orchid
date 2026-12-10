/**
 * Zero-dependency TypeScript SDK for the EcoWetter historical weather API.
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Station metadata returned alongside a resolved address. */
export interface WeatherStation {
  readonly id?: string;
  readonly name?: string;
  readonly latitude?: number;
  readonly longitude?: number;
  readonly distance?: number;
  readonly contribution?: number;
  readonly quality?: number;
  readonly useCount?: number;
}

/** Hourly observation or forecast bucket. */
export interface WeatherHour {
  readonly datetime?: string;
  readonly datetimeEpoch?: number;
  readonly timestamp?: number;
  readonly tempC?: number;
  readonly feelslike?: number;
  readonly humidity?: number;
  readonly dew?: number;
  readonly pressure?: number;
  readonly winddir?: number;
  readonly windspeed?: number;
  readonly windgust?: number;
  readonly visibility?: number;
  readonly cloudcover?: number;
  readonly solarradiation?: number;
  readonly solarenergy?: number;
  readonly uvindex?: number;
  readonly conditions?: string;
  readonly icon?: string;
  readonly source?: string;
  readonly stations?: readonly string[];
  readonly precipprob?: number;
  readonly precipitation?: number;
  readonly preciptype?: readonly string[];
  readonly snow?: number;
  readonly snowdepth?: number;
  readonly severerisk?: number;
}

/** Long-term climate normals for a day: [min, mean, max] triples. */
export interface WeatherNormal {
  readonly cloudcover?: readonly (number | null)[];
  readonly feelslike?: readonly (number | null)[];
  readonly humidity?: readonly (number | null)[];
  readonly precip?: readonly (number | null)[];
  readonly snowdepth?: readonly (number | null)[];
  readonly tempmax?: readonly (number | null)[];
  readonly tempmin?: readonly (number | null)[];
  readonly winddir?: readonly (number | null)[];
  readonly windgust?: readonly (number | null)[];
  readonly windspeed?: readonly (number | null)[];
}

/** A single day of historical weather. */
export interface WeatherDay {
  readonly date?: string;
  readonly datetime?: string;
  readonly datetimeEpoch?: number;
  readonly timestamp?: number;
  readonly description?: string;
  readonly conditions?: string;
  readonly icon?: string;
  readonly source?: string;
  readonly stations?: readonly string[];
  readonly tempC?: number;
  readonly tempmaxC?: number;
  readonly tempminC?: number;
  readonly feelslike?: number;
  readonly feelslikemax?: number;
  readonly feelslikemin?: number;
  readonly humidity?: number;
  readonly dew?: number;
  readonly pressure?: number;
  readonly precip?: number;
  readonly precipitation?: number;
  readonly precipcover?: number;
  readonly precipprob?: number;
  readonly preciptype?: readonly string[];
  readonly snow?: number;
  readonly snowdepth?: number;
  readonly winddir?: number;
  readonly windspeed?: number;
  readonly windgust?: number;
  readonly cloudcover?: number;
  readonly solarradiation?: number;
  readonly solarenergy?: number;
  readonly uvindex?: number;
  readonly visibility?: number;
  readonly severerisk?: number;
  readonly sunrise?: string;
  readonly sunriseEpoch?: number;
  readonly sunset?: string;
  readonly sunsetEpoch?: number;
  readonly moonphase?: number;
  readonly normal?: WeatherNormal;
  readonly hours?: readonly WeatherHour[];
}

/** Response body of GET /public/history. */
export interface WeatherHistory {
  readonly address?: string;
  readonly resolvedAddress?: string;
  readonly description?: string;
  readonly latitude?: number;
  readonly longitude?: number;
  readonly timezone?: string;
  readonly tzoffset?: number;
  readonly stations?: Readonly<Record<string, WeatherStation>>;
  readonly days?: readonly WeatherDay[];
}

export interface HistoryParams {
  /** Free-text place search, for example "Berlin, Reichstag". */
  q?: string;
  /** Start date (inclusive) in YYYY-MM-DD format. */
  from?: string;
  /** End date (inclusive) in YYYY-MM-DD format. */
  to?: string;
  /** Alternative location selector: latitude. */
  lat?: number;
  /** Alternative location selector: longitude. */
  lon?: number;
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
  /** Optional bearer token appended to the Authorization header. */
  apiKey?: string;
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
  { method: "GET", path: "/public/history", operationId: "getPublicHistory" },
];

const DEFAULT_BASE_URL = "https://api.ecowetter.de";
/** The documented maximum query window is 366 days. */
export const MAX_RANGE_DAYS = 366;

function assertSafeBaseUrl(baseUrl: string): URL {
  const url = new URL(baseUrl);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  return url;
}

function buildUrl(baseUrl: string, path: string, query: Record<string, string | undefined>): string {
  const base = assertSafeBaseUrl(baseUrl);
  const basePath = base.pathname.replace(/\/+$/, "");
  const rel = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${base.origin}${basePath}${rel}`);
  if (url.origin !== base.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null && value !== "") {
      url.searchParams.set(key, value);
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

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

function assertDate(value: string, field: string): void {
  if (!DATE_PATTERN.test(value)) {
    throw new Error(`${field} must use YYYY-MM-DD format`);
  }
  const parsed = Date.parse(`${value}T00:00:00Z`);
  if (Number.isNaN(parsed)) {
    throw new Error(`${field} is not a valid calendar date`);
  }
}

function assertRange(from: string | undefined, to: string | undefined): void {
  if (from && to) {
    const start = Date.parse(`${from}T00:00:00Z`);
    const end = Date.parse(`${to}T00:00:00Z`);
    if (end < start) {
      throw new Error("to must not be earlier than from");
    }
    const days = (end - start) / 86_400_000;
    if (days > MAX_RANGE_DAYS) {
      throw new Error(`requested range of ${days} days exceeds the ${MAX_RANGE_DAYS} day maximum`);
    }
  }
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class EcowetterClient {
  private readonly baseUrl: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly apiKey: string | undefined;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.apiKey = options.apiKey;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  private async request<T>(method: string, path: string, query: Record<string, string | undefined>): Promise<T> {
    const url = buildUrl(this.baseUrl, path, query);
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.headers)) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      if (this.apiKey) {
        headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.apiKey)}`);
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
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

  /**
   * Historical weather for a place or coordinate pair (GET /public/history).
   * The maximum query window is 366 days.
   */
  async getHistory(params: HistoryParams = {}): Promise<WeatherHistory> {
    if (params.from) assertDate(params.from, "from");
    if (params.to) assertDate(params.to, "to");
    assertRange(params.from, params.to);
    if ((params.lat === undefined) !== (params.lon === undefined)) {
      throw new Error("lat and lon must be supplied together");
    }
    return this.request<WeatherHistory>("GET", "/public/history", {
      q: params.q,
      from: params.from,
      to: params.to,
      lat: params.lat === undefined ? undefined : String(params.lat),
      lon: params.lon === undefined ? undefined : String(params.lon),
    });
  }
}

export function createClient(options: ClientOptions = {}): EcowetterClient {
  return new EcowetterClient(options);
}
