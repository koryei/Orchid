/**
 * Zero-dependency TypeScript SDK for the Visual Crossing Weather API (v4.6).
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export interface ClientOptions {
  baseUrl?: string;
  apiKey?: string;
  fetch?: typeof globalThis.fetch;
  headers?: Record<string, string>;
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

export interface TimelineQuery {
  contentType?: string;
  unitGroup?: string;
  include?: string;
  lang?: string;
  key?: string;
}

export interface TimelineParams extends TimelineQuery {
  location: string;
}

export interface TimelineDateParams extends TimelineParams {
  startdate: string;
}

export interface TimelineRangeParams extends TimelineDateParams {
  enddate: string;
}

export interface ForecastParams {
  key?: string;
  locations?: string;
  aggregateHours?: string;
  contentType?: string;
  unitGroup?: string;
  sendAsDatasource?: boolean;
  allowAsynch?: boolean;
  shortColumnNames?: boolean;
}

export interface HistoryParams {
  key?: string;
  locations?: string;
  aggregateHours?: string;
  contentType?: string;
  unitGroup?: string;
  startDateTime?: string;
  endDateTime?: string;
  maxDistance?: string;
  maxStations?: string;
  includeNormals?: boolean;
  allowAsynch?: boolean;
  collectStationContributions?: boolean;
  shortColumnNames?: boolean;
}

export interface WeatherHour {
  datetime?: string;
  datetimeEpoch?: number;
  temp?: number;
  feelslike?: number;
  humidity?: number;
  dew?: number;
  precip?: number;
  precipprob?: number;
  snow?: number;
  winddir?: number;
  windspeed?: number;
  windgust?: number;
  cloudcover?: number;
  visibility?: number;
  conditions?: string;
  icon?: string;
}

export interface WeatherDay {
  datetime?: string;
  datetimeEpoch?: number;
  tempmax?: number;
  tempmin?: number;
  temp?: number;
  feelslikemax?: number;
  feelslikemin?: number;
  humidity?: number;
  precip?: number;
  precipprob?: number;
  conditions?: string;
  description?: string;
  icon?: string;
  sunrise?: string;
  sunset?: string;
  hours?: WeatherHour[];
}

export interface WeatherCurrentConditions extends WeatherHour {
  sunrise?: string;
  sunset?: string;
}

export interface WeatherAlert {
  event?: string;
  headline?: string;
  description?: string;
  severity?: string;
  onset?: string;
  ends?: string;
}

export interface WeatherStation {
  id?: string;
  name?: string;
  latitude?: number;
  longitude?: number;
  distance?: number;
  contributions?: number;
}

export interface WeatherTimelineResponse {
  queryCost?: number;
  latitude?: number;
  longitude?: number;
  resolvedAddress?: string;
  address?: string;
  timezone?: string;
  tzoffset?: number;
  description?: string;
  days?: WeatherDay[];
  alerts?: WeatherAlert[];
  currentConditions?: WeatherCurrentConditions;
  stations?: Record<string, WeatherStation>;
}

export interface WeatherDataRecord {
  [field: string]: unknown;
}

export interface WeatherDataResponse {
  columns?: Record<string, string>;
  remainingCost?: number;
  queryCost?: number;
  messages?: unknown[];
  location?: Record<string, unknown>;
  data?: WeatherDataRecord[];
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
  {
    method: "GET",
    path: "/VisualCrossingWebServices/rest/services/timeline/{location}",
    operationId: "getTimelineWeather",
  },
  {
    method: "GET",
    path: "/VisualCrossingWebServices/rest/services/timeline/{location}/{startdate}",
    operationId: "getTimelineWeatherForDate",
  },
  {
    method: "GET",
    path: "/VisualCrossingWebServices/rest/services/timeline/{location}/{startdate}/{enddate}",
    operationId: "getTimelineWeatherForRange",
  },
  {
    method: "GET",
    path: "/VisualCrossingWebServices/rest/services/weatherdata/forecast",
    operationId: "getWeatherForecast",
  },
  {
    method: "GET",
    path: "/VisualCrossingWebServices/rest/services/weatherdata/history",
    operationId: "getWeatherHistory",
  },
];

const DEFAULT_BASE_URL = "https://weather.visualcrossing.com";

type QueryValue = string | number | boolean | undefined;

function pathSegment(value: string): string {
  if (!value) {
    throw new Error("Path parameter must not be empty");
  }
  if (/[\\/]/.test(value) || value === "." || value === "..") {
    throw new Error("Invalid path segment");
  }
  return encodeURIComponent(value);
}

function buildUrl(baseUrl: string, path: string, query: Record<string, QueryValue>): string {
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
  for (const [name, value] of Object.entries(query)) {
    if (value === undefined || value === null || value === "") continue;
    url.searchParams.set(name, String(value));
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

export class WeatherClient {
  private readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  private async request<T>(path: string, query: Record<string, QueryValue>): Promise<T> {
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

  private requireKey(key: string | undefined): string {
    const resolved = key ?? this.apiKey;
    if (!resolved) {
      throw new Error("key is required");
    }
    return resolved;
  }

  private timelineQuery(params: TimelineQuery): Record<string, QueryValue> {
    return {
      contentType: params.contentType,
      unitGroup: params.unitGroup,
      include: params.include,
      lang: params.lang,
      key: this.requireKey(params.key),
    };
  }

  /** Historical and forecast weather for a location (GET timeline/{location}). */
  async getTimeline(params: TimelineParams): Promise<WeatherTimelineResponse> {
    const path = `/VisualCrossingWebServices/rest/services/timeline/${pathSegment(params.location)}`;
    return this.request<WeatherTimelineResponse>(path, this.timelineQuery(params));
  }

  /** Historical and forecast weather for a location on one date (GET timeline/{location}/{startdate}). */
  async getTimelineForDate(params: TimelineDateParams): Promise<WeatherTimelineResponse> {
    const path = `/VisualCrossingWebServices/rest/services/timeline/${pathSegment(params.location)}/${pathSegment(params.startdate)}`;
    return this.request<WeatherTimelineResponse>(path, this.timelineQuery(params));
  }

  /** Historical and forecast weather across a date range (GET timeline/{location}/{startdate}/{enddate}). */
  async getTimelineForRange(params: TimelineRangeParams): Promise<WeatherTimelineResponse> {
    const path = `/VisualCrossingWebServices/rest/services/timeline/${pathSegment(params.location)}/${pathSegment(params.startdate)}/${pathSegment(params.enddate)}`;
    return this.request<WeatherTimelineResponse>(path, this.timelineQuery(params));
  }

  /** Weather forecast up to 15 days ahead (GET weatherdata/forecast). */
  async getForecast(params: ForecastParams = {}): Promise<WeatherDataResponse> {
    return this.request<WeatherDataResponse>("/VisualCrossingWebServices/rest/services/weatherdata/forecast", {
      sendAsDatasource: params.sendAsDatasource,
      allowAsynch: params.allowAsynch,
      shortColumnNames: params.shortColumnNames,
      locations: params.locations,
      aggregateHours: params.aggregateHours,
      contentType: params.contentType,
      unitGroup: params.unitGroup,
      key: params.key ?? this.apiKey,
    });
  }

  /** Hourly or daily historical weather records (GET weatherdata/history). */
  async getHistory(params: HistoryParams = {}): Promise<WeatherDataResponse> {
    return this.request<WeatherDataResponse>("/VisualCrossingWebServices/rest/services/weatherdata/history", {
      maxDistance: params.maxDistance,
      shortColumnNames: params.shortColumnNames,
      endDateTime: params.endDateTime,
      aggregateHours: params.aggregateHours,
      collectStationContributions: params.collectStationContributions,
      startDateTime: params.startDateTime,
      maxStations: params.maxStations,
      allowAsynch: params.allowAsynch,
      locations: params.locations,
      includeNormals: params.includeNormals,
      contentType: params.contentType,
      unitGroup: params.unitGroup,
      key: params.key ?? this.apiKey,
    });
  }
}

export function createClient(options: ClientOptions = {}): WeatherClient {
  return new WeatherClient(options);
}
