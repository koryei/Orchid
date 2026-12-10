/**
 * Zero-dependency TypeScript SDK for the Telematics SDK API
 * (`apisguru-apis-telematicssdk.com-1.0.0-openapi`).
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
  { method: "GET", path: "/mobilesdk/stage/track/get_track/v1", operationId: "tripsTripDetails" },
  { method: "GET", path: "/statistics/v1/Scorings/consolidated", operationId: "/v1/scorings/consolidated" },
  {
    method: "GET",
    path: "/statistics/v1/Scorings/consolidated/daily",
    operationId: "/v1/scorings/consolidated/daily",
  },
  {
    method: "GET",
    path: "/statistics/v1/Scorings/individual/",
    operationId: "userSafeScoringAccumulatedValueV1/scorings/individual",
  },
  {
    method: "GET",
    path: "/statistics/v1/Scorings/individual/daily",
    operationId: "userSafeScoringDailyValue/v1/scorings/individual/daily",
  },
  { method: "GET", path: "/statistics/v1/Statistics/consolidated", operationId: "/v1/statistics/consolidated" },
  {
    method: "GET",
    path: "/statistics/v1/Statistics/consolidated/daily",
    operationId: "/v1/statistics/consolidated/daily",
  },
  {
    method: "GET",
    path: "/statistics/v1/Statistics/individual/",
    operationId: "userStatisticsAccumulatedValue/v1/statistics/individual",
  },
  {
    method: "GET",
    path: "/statistics/v1/Statistics/individual/daily/",
    operationId: "userStatisticeDailyValueV1/statistics/individual/daily",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** GPS point recorded along a trip track. */
export interface TrackPoint {
  readonly AlertType?: string;
  readonly AlertValue?: number;
  readonly Cornering?: boolean;
  readonly Course?: number;
  readonly Height?: number;
  readonly Id?: number;
  readonly Lateral?: number;
  readonly Latitude?: number;
  readonly Longitude?: number;
  readonly MidSpeed?: number;
  readonly Number?: number;
  readonly PhoneUsage?: boolean;
  readonly PointDate?: string;
  readonly Speed?: number;
  readonly SpeedLimit?: number;
  readonly SpeedType?: string;
  readonly TotalMeters?: number;
  readonly Yaw?: number;
}

/** Address parts resolved for the start or finish of a trip. */
export interface AddressParts {
  readonly City?: string;
  readonly CountryCode?: string;
  readonly District?: string;
  readonly House?: string;
  readonly PostalCode?: string;
  readonly Street?: string;
}

/** Detailed trip record returned by `get_track`. */
export interface Track {
  readonly AccelerationCount?: number;
  readonly AddressEnd?: string;
  readonly AddressFinishParts?: AddressParts;
  readonly AddressStart?: string;
  readonly AddressStartParts?: AddressParts;
  readonly BeaconId?: number;
  readonly CityFinish?: string;
  readonly CityStart?: string;
  readonly DecelerationCount?: number;
  readonly Distance?: number;
  readonly DrivingTips?: string;
  readonly Duration?: number;
  readonly EcoScore?: number;
  readonly EcoScoreBrakes?: number;
  readonly EcoScoreDepreciation?: number;
  readonly EcoScoreFuel?: number;
  readonly EcoScoreTyres?: number;
  readonly EndDate?: string;
  readonly HighOverSpeedMileage?: number;
  readonly MidOverSpeedMileage?: number;
  readonly OriginChanged?: boolean;
  readonly PhoneUsage?: number;
  readonly Points?: readonly TrackPoint[];
  readonly Rating?: number;
  readonly Rating100?: number;
  readonly RatingAcceleration?: number;
  readonly RatingAcceleration100?: number;
  readonly RatingBraking?: number;
  readonly RatingBraking100?: number;
  readonly RatingCornering?: number;
  readonly RatingCornering100?: number;
  readonly RatingPhoneDistraction100?: number;
  readonly RatingPhoneUsage?: number;
  readonly RatingSpeeding?: number;
  readonly RatingSpeeding100?: number;
  readonly RatingTimeOfDay?: number;
  readonly ShareType?: string;
  readonly StartDate?: string;
  readonly Status?: string;
  readonly TrackOriginCode?: string;
}

/** Envelope shared by every Telematics SDK response. */
export interface ResultEnvelope<T> {
  readonly Result?: T;
  readonly Code?: number;
  readonly Status?: number;
  readonly Title?: string;
  readonly Errors?: readonly unknown[];
}

/** `Result` payload of `get_track`: the track wrapped in a status code. */
export interface TrackResult {
  readonly Code?: number;
  readonly Track?: Track;
}

/** Response of `get_track`. */
export type TrackResponse = ResultEnvelope<TrackResult>;

/** Aggregate driving scores for a user. */
export interface ScoreAccumulated {
  readonly AccelerationScore?: number;
  readonly AppId?: string;
  readonly BrakingScore?: number;
  readonly CompanyId?: string;
  readonly CorneringScore?: number;
  readonly DeviceToken?: string;
  readonly DistractedScore?: number;
  readonly InstanceId?: string;
  readonly OverallScore?: number;
  readonly SpeedingScore?: number;
}

/** One day of driving scores. */
export interface ScoreDaily extends ScoreAccumulated {
  readonly ReportDate?: string;
}

/** One day of safe-scoring values. */
export interface ScoringDaily {
  readonly AccelerationScore?: number;
  readonly AppId?: string;
  readonly BrakingScore?: number;
  readonly CalcDate?: string;
  readonly CompanyId?: string;
  readonly CorneringScore?: number;
  readonly DeviceToken?: string;
  readonly DistractedScore?: number;
  readonly InstanceId?: string;
  readonly OverallScore?: number;
  readonly SpeedingScore?: number;
}

/** Aggregate statistics for a user. */
export interface StatisticsAccumulated {
  readonly AccelerationCount?: number;
  readonly AppId?: string;
  readonly AverageSpeedKmh?: number;
  readonly AverageSpeedMileh?: number;
  readonly BreakingCount?: number;
  readonly CompanyId?: string;
  readonly CorneringCount?: number;
  readonly DayDrivingTime?: number;
  readonly DeviceToken?: string;
  readonly DriverTripsCount?: number;
  readonly DrivingTime?: number;
  readonly InstanceId?: string;
  readonly MaxSpeedKmh?: number;
  readonly MaxSpeedMileh?: number;
  readonly MileageKm?: number;
  readonly MileageMile?: number;
  readonly NightDrivingTime?: number;
  readonly OtherTripsCount?: number;
  readonly PhoneUsageDistanceKm?: number;
  readonly PhoneUsageDistanceMile?: number;
  readonly PhoneUsageDurationMin?: number;
  readonly PhoneUsageOverSpeedDistanceKm?: number;
  readonly PhoneUsageOverSpeedDistanceMile?: number;
  readonly PhoneUsageOverSpeedDurationMin?: number;
  readonly RushHoursDrivingTime?: number;
  readonly TotalSpeedingKm?: number;
  readonly TotalSpeedingMile?: number;
  readonly TripsCount?: number;
}

/** One day of user statistics. */
export interface StatisticsDaily extends StatisticsAccumulated {
  readonly ReportDate?: string;
}

/** Parameters accepted by {@link OrchidClient.tripsTripDetails}. */
export interface TrackParams {
  /** Token identifying the trip track. */
  trackToken?: string;
}

/** Parameters accepted by the consolidated statistics/scoring endpoints. */
export interface ConsolidatedParams {
  DeviceToken?: string;
  StartDate?: string;
  EndDate?: string;
  Tag?: string;
  InstanceId?: string;
  AppId?: string;
  CompanyId?: string;
}

/** Parameters accepted by the individual statistics/scoring endpoints. */
export interface IndividualParams {
  startDate?: string;
  endDate?: string;
  Tag?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Bearer credentials sent as the `Authorization` header. */
  accessToken?: string;
  /** Telematics instance id sent as the `InstanceId` header. */
  instanceId?: string;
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

const DEFAULT_BASE_URL = "https://api.telematicssdk.com";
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

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

/**
 * Typed client for the Telematics SDK API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: jwt });
 * const stats = await client.userStatisticsAccumulatedValue({ startDate: "2021-01-01", endDate: "2021-01-30" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly instanceId: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
    this.instanceId = options.instanceId;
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

  /** `GET /mobilesdk/stage/track/get_track/v1` — trip details for one track token. */
  async tripsTripDetails(params: TrackParams = {}, options: RequestOptions = {}): Promise<TrackResponse> {
    return this.request<TrackResponse>(
      "GET",
      "/mobilesdk/stage/track/get_track/v1",
      { trackToken: params.trackToken },
      options
    );
  }

  /** `GET /statistics/v1/Scorings/consolidated` — consolidated safe scoring. */
  async scoringsConsolidated(params: ConsolidatedParams = {}, options: RequestOptions = {}): Promise<unknown> {
    return this.request<unknown>(
      "GET",
      "/statistics/v1/Scorings/consolidated",
      this.consolidatedQuery(params),
      options
    );
  }

  /** `GET /statistics/v1/Scorings/consolidated/daily` — daily consolidated safe scoring. */
  async scoringsConsolidatedDaily(
    params: ConsolidatedParams = {},
    options: RequestOptions = {}
  ): Promise<ResultEnvelope<readonly ScoreDaily[]>> {
    return this.request<ResultEnvelope<readonly ScoreDaily[]>>(
      "GET",
      "/statistics/v1/Scorings/consolidated/daily",
      this.consolidatedQuery(params),
      options
    );
  }

  /** `GET /statistics/v1/Scorings/individual/` — accumulated safe scoring for the user. */
  async userSafeScoringAccumulatedValue(
    params: IndividualParams = {},
    options: RequestOptions = {}
  ): Promise<ResultEnvelope<ScoreAccumulated>> {
    return this.request<ResultEnvelope<ScoreAccumulated>>(
      "GET",
      "/statistics/v1/Scorings/individual/",
      this.individualQuery(params),
      options
    );
  }

  /** `GET /statistics/v1/Scorings/individual/daily` — daily safe scoring for the user. */
  async userSafeScoringDailyValue(
    params: IndividualParams = {},
    options: RequestOptions = {}
  ): Promise<ResultEnvelope<readonly ScoringDaily[]>> {
    return this.request<ResultEnvelope<readonly ScoringDaily[]>>(
      "GET",
      "/statistics/v1/Scorings/individual/daily",
      this.individualQuery(params),
      options
    );
  }

  /** `GET /statistics/v1/Statistics/consolidated` — consolidated statistics. */
  async statisticsConsolidated(params: ConsolidatedParams = {}, options: RequestOptions = {}): Promise<unknown> {
    return this.request<unknown>(
      "GET",
      "/statistics/v1/Statistics/consolidated",
      this.consolidatedQuery(params),
      options
    );
  }

  /** `GET /statistics/v1/Statistics/consolidated/daily` — daily consolidated statistics. */
  async statisticsConsolidatedDaily(params: ConsolidatedParams = {}, options: RequestOptions = {}): Promise<unknown> {
    return this.request<unknown>(
      "GET",
      "/statistics/v1/Statistics/consolidated/daily",
      this.consolidatedQuery(params),
      options
    );
  }

  /** `GET /statistics/v1/Statistics/individual/` — accumulated user statistics. */
  async userStatisticsAccumulatedValue(
    params: IndividualParams = {},
    options: RequestOptions = {}
  ): Promise<ResultEnvelope<StatisticsAccumulated>> {
    return this.request<ResultEnvelope<StatisticsAccumulated>>(
      "GET",
      "/statistics/v1/Statistics/individual/",
      this.individualQuery(params),
      options
    );
  }

  /** `GET /statistics/v1/Statistics/individual/daily/` — daily user statistics. */
  async userStatisticeDailyValue(
    params: IndividualParams = {},
    options: RequestOptions = {}
  ): Promise<ResultEnvelope<readonly StatisticsDaily[]>> {
    return this.request<ResultEnvelope<readonly StatisticsDaily[]>>(
      "GET",
      "/statistics/v1/Statistics/individual/daily/",
      this.individualQuery(params),
      options
    );
  }

  private consolidatedQuery(params: ConsolidatedParams): Record<string, QueryValue> {
    return {
      DeviceToken: params.DeviceToken,
      StartDate: params.StartDate,
      EndDate: params.EndDate,
      Tag: params.Tag,
      InstanceId: params.InstanceId,
      AppId: params.AppId,
      CompanyId: params.CompanyId,
    };
  }

  private individualQuery(params: IndividualParams): Record<string, QueryValue> {
    return {
      startDate: params.startDate,
      endDate: params.endDate,
      Tag: params.Tag,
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
        if (this.instanceId !== undefined) {
          headers.set("InstanceId", sanitizeHeaderValue(this.instanceId));
        }
        if (this.accessToken !== undefined) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${this.accessToken}`));
        }
        headers.set("Accept", "application/json");

        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
        const text = await response.text();
        const parsed = parseBody(text);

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
