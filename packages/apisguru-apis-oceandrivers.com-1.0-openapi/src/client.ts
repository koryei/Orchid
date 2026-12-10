/**
 * Zero-dependency TypeScript SDK for the ODWeather API
 * (`apisguru-apis-oceandrivers.com-1.0-openapi`).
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
  { method: "GET", path: "/v1.0/compareStation/{stationName}/", operationId: "compareStation" },
  { method: "GET", path: "/v1.0/getAemetStation/{stationName}/{period}/", operationId: "getAemetStation" },
  { method: "GET", path: "/v1.0/getEasyWind/{easywindId}/", operationId: "getEasywind" },
  { method: "GET", path: "/v1.0/getEventStations/{eventId}/", operationId: "getEventStations" },
  {
    method: "GET",
    path: "/v1.0/getForecastPoints/{yatchclubid}/language/{language}",
    operationId: "getForecastPoints",
  },
  {
    method: "GET",
    path: "/v1.0/getForecastTimeSeries/{latitude}/{longitude}/",
    operationId: "getForecastTimeSeries",
  },
  {
    method: "GET",
    path: "/v1.0/getForecastTimeSeriesWrf/{latitude}/{longitude}/",
    operationId: "getForecastTimeSeriesWrf",
  },
  {
    method: "GET",
    path: "/v1.0/getSocibWeatherStation/{stationName}/{period}/",
    operationId: "getSocibWeatherStation",
  },
  { method: "GET", path: "/v1.0/getWeatherDisplay/{stationName}/", operationId: "getWeatherDisplay" },
  { method: "GET", path: "/v1.0/getWebCams/", operationId: "getWebCams" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Arbitrary JSON payload returned by an ODWeather operation. */
export type WeatherPayload = unknown;

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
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

/** Parameters for `compareStation`. */
export interface CompareStationParams {
  /** Weather station to compare, e.g. `cnarenal` or `boyaenderrocat`. */
  stationName: string;
}

/** Parameters for `getAemetStation`. */
export interface AemetStationParams {
  /** Aemet station name, e.g. `aeropuertopalma`. */
  stationName: string;
  /** Period of time: `lastdata` or `lastday`. */
  period: string;
}

/** Parameters for `getEasywind`. */
export interface EasywindParams {
  /** Easywind station identifier, e.g. `EW013`. */
  easywindId: string;
  /** Period of time: `latestdata`, `latesthour` or `latestday`. */
  period: string;
}

/** Parameters for `getEventStations`. */
export interface EventStationsParams {
  /** Event identifier, e.g. `trofeoprincesasofia`. */
  eventId: string;
}

/** Parameters for `getForecastPoints`. */
export interface ForecastPointsParams {
  /** Yatch club identifier, e.g. `cnarenal`. */
  yatchclubid: string;
  /** Language code of the response labels. */
  language: string;
}

/** Parameters shared by the forecast time-series operations. */
export interface ForecastTimeSeriesParams {
  /** Latitude of the forecast point. */
  latitude: number;
  /** Longitude of the forecast point. */
  longitude: number;
  /** Initial date of the forecast, ISO string `YYYY-MM-DDTHH:mm:SS.SZ`. */
  inittime?: string;
  /** End date of the forecast, ISO string `YYYY-MM-DDTHH:mm:SS.SZ`. */
  endtime?: string;
  /** Number of days added to the initial forecast date. */
  days?: number;
  /** Number of hours added to the initial forecast date. */
  hours?: number;
  /** Comma separated weather parameters, e.g. `temperature,rain,wind_u`. */
  weather: string;
  /** Comma separated wave parameters: `height,direction,period`. */
  wave?: string;
  /** Direct file identifier to extract. */
  entryid?: string;
}

/** Parameters for `getSocibWeatherStation`. */
export interface SocibStationParams {
  /** Socib station name, e.g. `boyaenderrocat`. */
  stationName: string;
  /** Period of time: `lastdata`, `lasthour` or `lastday`. */
  period: string;
}

/** Parameters for `getWeatherDisplay`. */
export interface WeatherDisplayParams {
  /** Station name, e.g. `cnarenal`. */
  stationName: string;
  /** Period of time: `latestdata`, `latesthour`, `latestday` or `dailylog`. */
  period: string;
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

const DEFAULT_BASE_URL = "https://api.oceandrivers.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeSegment(value: string | number): string {
  const text = String(value);
  if (text.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  return encodeURIComponent(text);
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

/**
 * Typed client for the ODWeather API.
 *
 * @example
 * const client = new OrchidClient();
 * const cams = await client.getWebCams();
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

  /** `GET /v1.0/compareStation/{stationName}/` */
  async compareStation(
    params: CompareStationParams,
    options: RequestOptions = {}
  ): Promise<WeatherPayload> {
    return this.request(
      "GET",
      `/v1.0/compareStation/${encodeSegment(params.stationName)}/`,
      {},
      options
    );
  }

  /** `GET /v1.0/getAemetStation/{stationName}/{period}/` */
  async getAemetStation(params: AemetStationParams, options: RequestOptions = {}): Promise<WeatherPayload> {
    return this.request(
      "GET",
      `/v1.0/getAemetStation/${encodeSegment(params.stationName)}/${encodeSegment(params.period)}/`,
      {},
      options
    );
  }

  /** `GET /v1.0/getEasyWind/{easywindId}/` */
  async getEasywind(params: EasywindParams, options: RequestOptions = {}): Promise<WeatherPayload> {
    return this.request(
      "GET",
      `/v1.0/getEasyWind/${encodeSegment(params.easywindId)}/`,
      { period: params.period },
      options
    );
  }

  /** `GET /v1.0/getEventStations/{eventId}/` */
  async getEventStations(
    params: EventStationsParams,
    options: RequestOptions = {}
  ): Promise<WeatherPayload> {
    return this.request("GET", `/v1.0/getEventStations/${encodeSegment(params.eventId)}/`, {}, options);
  }

  /** `GET /v1.0/getForecastPoints/{yatchclubid}/language/{language}` */
  async getForecastPoints(
    params: ForecastPointsParams,
    options: RequestOptions = {}
  ): Promise<WeatherPayload> {
    return this.request(
      "GET",
      `/v1.0/getForecastPoints/${encodeSegment(params.yatchclubid)}/language/${encodeSegment(params.language)}`,
      {},
      options
    );
  }

  /** `GET /v1.0/getForecastTimeSeries/{latitude}/{longitude}/` */
  async getForecastTimeSeries(
    params: ForecastTimeSeriesParams,
    options: RequestOptions = {}
  ): Promise<WeatherPayload> {
    return this.request(
      "GET",
      `/v1.0/getForecastTimeSeries/${encodeSegment(params.latitude)}/${encodeSegment(params.longitude)}/`,
      this.timeSeriesQuery(params),
      options
    );
  }

  /** `GET /v1.0/getForecastTimeSeriesWrf/{latitude}/{longitude}/` */
  async getForecastTimeSeriesWrf(
    params: ForecastTimeSeriesParams,
    options: RequestOptions = {}
  ): Promise<WeatherPayload> {
    return this.request(
      "GET",
      `/v1.0/getForecastTimeSeriesWrf/${encodeSegment(params.latitude)}/${encodeSegment(params.longitude)}/`,
      this.timeSeriesQuery(params),
      options
    );
  }

  /** `GET /v1.0/getSocibWeatherStation/{stationName}/{period}/` */
  async getSocibWeatherStation(
    params: SocibStationParams,
    options: RequestOptions = {}
  ): Promise<WeatherPayload> {
    return this.request(
      "GET",
      `/v1.0/getSocibWeatherStation/${encodeSegment(params.stationName)}/${encodeSegment(params.period)}/`,
      {},
      options
    );
  }

  /** `GET /v1.0/getWeatherDisplay/{stationName}/` */
  async getWeatherDisplay(
    params: WeatherDisplayParams,
    options: RequestOptions = {}
  ): Promise<WeatherPayload> {
    return this.request(
      "GET",
      `/v1.0/getWeatherDisplay/${encodeSegment(params.stationName)}/`,
      { period: params.period },
      options
    );
  }

  /** `GET /v1.0/getWebCams/` */
  async getWebCams(options: RequestOptions = {}): Promise<WeatherPayload> {
    return this.request("GET", "/v1.0/getWebCams/", {}, options);
  }

  private timeSeriesQuery(params: ForecastTimeSeriesParams): Record<string, QueryValue> {
    return {
      inittime: params.inittime,
      endtime: params.endtime,
      days: params.days,
      hours: params.hours,
      weather: params.weather,
      wave: params.wave,
      entryid: params.entryid,
    };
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
