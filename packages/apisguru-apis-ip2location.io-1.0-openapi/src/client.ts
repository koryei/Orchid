/**
 * Zero-dependency TypeScript SDK for the IP2Location.io IP Geolocation API.
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export interface TranslationInfo {
  lang?: string | null;
  value?: string | null;
}

export interface ContinentInfo {
  name?: string;
  code?: string;
  hemisphere?: string[];
  translation?: TranslationInfo;
}

export interface CountryLanguageInfo {
  code?: string;
  name?: string;
}

export interface CountryCurrencyInfo {
  code?: string;
  name?: string;
  symbol?: string;
}

export interface CountryInfo {
  name?: string;
  alpha3_code?: string;
  numeric_code?: number | null;
  demonym?: string;
  flag?: string;
  capital?: string;
  total_area?: number | null;
  population?: number | null;
  currency?: CountryCurrencyInfo;
  language?: CountryLanguageInfo;
  tld?: string;
  translation?: TranslationInfo;
}

export interface RegionInfo {
  name?: string;
  code?: string;
  translation?: TranslationInfo;
}

export interface CityInfo {
  name?: string;
  translation?: TranslationInfo;
}

export interface TimeZoneInfo {
  olson?: string;
  current_time?: string;
  gmt_offset?: number | null;
  is_dst?: boolean;
  sunrise?: string;
  sunset?: string;
}

export interface GeotargetingInfo {
  metro?: string;
}

export interface ProxyInfo {
  last_seen?: number | null;
  proxy_type?: string;
  threat?: string;
  provider?: string;
}

export interface IpLookup {
  ip?: string;
  country_code?: string;
  country_name?: string;
  region_name?: string;
  city_name?: string;
  latitude?: number | null;
  longitude?: number | null;
  zip_code?: string;
  time_zone?: string;
  asn?: string;
  as?: string;
  isp?: string;
  domain?: string;
  net_speed?: string;
  idd_code?: string;
  area_code?: string;
  weather_station_code?: string;
  weather_station_name?: string;
  mcc?: string;
  mnc?: string;
  mobile_brand?: string;
  elevation?: number | null;
  usage_type?: string;
  address_type?: string;
  continent?: ContinentInfo;
  district?: string;
  country?: CountryInfo;
  region?: RegionInfo;
  city?: CityInfo;
  time_zone_info?: TimeZoneInfo;
  geotargeting?: GeotargetingInfo;
  ads_category?: string;
  ads_category_name?: string;
  is_proxy?: boolean;
  proxy?: ProxyInfo;
}

export type ResponseFormat = "json" | "xml";

export type TranslationLanguage =
  | "ar"
  | "cs"
  | "da"
  | "de"
  | "en"
  | "es"
  | "et"
  | "fi"
  | "fr"
  | "ga"
  | "it"
  | "ja"
  | "ko"
  | "ms"
  | "nl"
  | "pt"
  | "ru"
  | "sv"
  | "tr"
  | "vi"
  | "zh-cn"
  | "zh-tw";

export interface IpLookupParams {
  key: string;
  ip: string;
  format?: ResponseFormat;
  lang?: TranslationLanguage;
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
  { method: "GET", path: "/", operationId: "getIpLookup" },
];

const DEFAULT_BASE_URL = "https://api.ip2location.io";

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
  for (const [name, value] of Object.entries(query)) {
    if (value !== undefined && value !== null && value !== "") {
      url.searchParams.set(name, value);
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

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class Ip2LocationClient {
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

  private async request<T>(method: string, path: string, query: Record<string, string | undefined>): Promise<T> {
    const url = buildUrl(this.baseUrl, path, query);
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      for (const [name, value] of Object.entries(this.headers)) {
        headers.set(name, sanitizeHeaderValue(value));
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

  /** Geolocate an IP address (GET /). */
  async getIpLookup(params: IpLookupParams): Promise<IpLookup> {
    if (!params.key) {
      throw new Error("key is required");
    }
    if (!params.ip) {
      throw new Error("ip is required");
    }
    return this.request<IpLookup>("GET", "/", {
      key: params.key,
      ip: params.ip,
      format: params.format,
      lang: params.lang,
    });
  }
}

export function createClient(options: ClientOptions = {}): Ip2LocationClient {
  return new Ip2LocationClient(options);
}
