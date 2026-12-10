/**
 * Zero-dependency TypeScript SDK for the IP2Location IP geolocation web service.
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export type Ip2LocationPackage =
  | "WS1"
  | "WS2"
  | "WS3"
  | "WS4"
  | "WS5"
  | "WS6"
  | "WS7"
  | "WS8"
  | "WS9"
  | "WS10"
  | "WS11"
  | "WS12"
  | "WS13"
  | "WS14"
  | "WS15"
  | "WS16"
  | "WS17"
  | "WS18"
  | "WS19"
  | "WS20"
  | "WS21"
  | "WS22"
  | "WS23"
  | "WS24"
  | "WS25";

export type Ip2LocationAddon =
  | "continent"
  | "country"
  | "region"
  | "city"
  | "geotargeting"
  | "country_groupings"
  | "time_zone_info";

export type Ip2LocationFormat = "json" | "xml";

export type Ip2LocationLanguage =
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

export interface TranslationGroup {
  name?: string;
  code?: string;
  hemisphere?: string;
  translations?: string;
}

export interface CountryGroup {
  name?: string;
  alpha3_code?: string;
  numeric_code?: string;
  demonym?: string;
  flag?: string;
  capital?: string;
  total_area?: string;
  population?: string;
  currency?: string;
  language?: string;
  idd_code?: string;
  tld?: string;
  translations?: string;
}

export interface RegionGroup {
  name?: string;
  code?: string;
  translations?: string;
}

export interface CityGroup {
  name?: string;
  translations?: string;
}

export interface GeotargetingGroup {
  metro?: string;
}

export interface CountryGroupingsGroup {
  acronym?: string;
  name?: string;
}

export interface TimeZoneInfoGroup {
  olson?: string;
  current_time?: string;
  gmt_offset?: string;
  is_dst?: string;
  sunrise?: string;
  sunset?: string;
}

export interface IpLocation {
  country_code?: string;
  country_name?: string;
  region_name?: string;
  city_name?: string;
  latitude?: string;
  longitude?: string;
  zip_code?: string;
  time_zone?: string;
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
  elevation?: string;
  usage_type?: string;
  address_type?: string;
  category?: string;
  category_name?: string;
  continent?: TranslationGroup;
  country?: CountryGroup;
  region?: RegionGroup;
  city?: CityGroup;
  geotargeting?: GeotargetingGroup;
  country_groupings?: CountryGroupingsGroup;
  time_zone_info?: TimeZoneInfoGroup;
}

export interface LookupParams {
  key: string;
  ip: string;
  package?: Ip2LocationPackage;
  addon?: readonly Ip2LocationAddon[];
  format?: Ip2LocationFormat;
  lang?: Ip2LocationLanguage;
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
  { method: "GET", path: "/", operationId: "getIpLocation" },
];

const DEFAULT_BASE_URL = "https://api.ip2location.com/v2";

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
    if (value !== undefined && value !== "") {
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

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function asRecord(value: unknown): Record<string, unknown> | null {
  if (typeof value === "object" && value !== null && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }
  return null;
}

function nested<T>(source: Record<string, unknown>, key: string): T | undefined {
  const value = source[key];
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (trimmed.startsWith("{")) {
      try {
        return JSON.parse(trimmed) as T;
      } catch {
        return undefined;
      }
    }
    return undefined;
  }
  const record = asRecord(value);
  return record === null ? undefined : (record as T);
}

function toLocation(payload: unknown): IpLocation {
  const record = asRecord(payload);
  if (record === null) {
    return {};
  }
  const location: IpLocation = {
    country_code: typeof record.country_code === "string" ? record.country_code : undefined,
    country_name: typeof record.country_name === "string" ? record.country_name : undefined,
    region_name: typeof record.region_name === "string" ? record.region_name : undefined,
    city_name: typeof record.city_name === "string" ? record.city_name : undefined,
    latitude: typeof record.latitude === "string" ? record.latitude : undefined,
    longitude: typeof record.longitude === "string" ? record.longitude : undefined,
    zip_code: typeof record.zip_code === "string" ? record.zip_code : undefined,
    time_zone: typeof record.time_zone === "string" ? record.time_zone : undefined,
    isp: typeof record.isp === "string" ? record.isp : undefined,
    domain: typeof record.domain === "string" ? record.domain : undefined,
    net_speed: typeof record.net_speed === "string" ? record.net_speed : undefined,
    idd_code: typeof record.idd_code === "string" ? record.idd_code : undefined,
    area_code: typeof record.area_code === "string" ? record.area_code : undefined,
    weather_station_code:
      typeof record.weather_station_code === "string" ? record.weather_station_code : undefined,
    weather_station_name:
      typeof record.weather_station_name === "string" ? record.weather_station_name : undefined,
    mcc: typeof record.mcc === "string" ? record.mcc : undefined,
    mnc: typeof record.mnc === "string" ? record.mnc : undefined,
    mobile_brand: typeof record.mobile_brand === "string" ? record.mobile_brand : undefined,
    elevation: typeof record.elevation === "string" ? record.elevation : undefined,
    usage_type: typeof record.usage_type === "string" ? record.usage_type : undefined,
    address_type: typeof record.address_type === "string" ? record.address_type : undefined,
    category: typeof record.category === "string" ? record.category : undefined,
    category_name: typeof record.category_name === "string" ? record.category_name : undefined,
    continent: nested<TranslationGroup>(record, "continent"),
    country: nested<CountryGroup>(record, "country"),
    region: nested<RegionGroup>(record, "region"),
    city: nested<CityGroup>(record, "city"),
    geotargeting: nested<GeotargetingGroup>(record, "geotargeting"),
    country_groupings: nested<CountryGroupingsGroup>(record, "country_groupings"),
    time_zone_info: nested<TimeZoneInfoGroup>(record, "time_zone_info"),
  };
  return location;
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

  private async request(path: string, query: Record<string, string | undefined>): Promise<IpLocation> {
    const url = buildUrl(this.baseUrl, path, query);
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      headers.set("Accept", "application/json");
      for (const [key, value] of Object.entries(this.headers)) {
        headers.set(key, sanitizeHeaderValue(value));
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
          return toLocation(parsed);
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

  /** Reverse geolocate an IP address (GET /). */
  async lookup(params: LookupParams): Promise<IpLocation> {
    if (!params.key) {
      throw new Error("key is required");
    }
    if (!params.ip) {
      throw new Error("ip is required");
    }
    return this.request("/", {
      key: params.key,
      ip: params.ip,
      package: params.package,
      addon: params.addon && params.addon.length > 0 ? params.addon.join(",") : undefined,
      format: params.format,
      lang: params.lang,
    });
  }
}

export function createClient(options: ClientOptions = {}): Ip2LocationClient {
  return new Ip2LocationClient(options);
}
