/**
 * Zero-dependency TypeScript SDK for the WMATA Rail Station Information API
 * (`apisguru-apis-wmata.com-rail-station-1.0-swagger`).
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
  { method: "GET", path: "/Lines", operationId: "5476364f031f5909e4fe3314" },
  { method: "GET", path: "/Path", operationId: "5476364f031f5909e4fe3316" },
  { method: "GET", path: "/SrcStationToDstStationInfo", operationId: "5476364f031f5909e4fe331b" },
  { method: "GET", path: "/StationEntrances", operationId: "5476364f031f5909e4fe3317" },
  { method: "GET", path: "/StationInfo", operationId: "5476364f031f5909e4fe3318" },
  { method: "GET", path: "/StationParking", operationId: "5476364f031f5909e4fe3315" },
  { method: "GET", path: "/StationTimes", operationId: "5476364f031f5909e4fe331a" },
  { method: "GET", path: "/Stations", operationId: "5476364f031f5909e4fe3319" },
  { method: "GET", path: "/json/jLines", operationId: "5476364f031f5909e4fe330c" },
  { method: "GET", path: "/json/jPath", operationId: "5476364f031f5909e4fe330e" },
  { method: "GET", path: "/json/jSrcStationToDstStationInfo", operationId: "5476364f031f5909e4fe3313" },
  { method: "GET", path: "/json/jStationEntrances", operationId: "5476364f031f5909e4fe330f" },
  { method: "GET", path: "/json/jStationInfo", operationId: "5476364f031f5909e4fe3310" },
  { method: "GET", path: "/json/jStationParking", operationId: "5476364f031f5909e4fe330d" },
  { method: "GET", path: "/json/jStationTimes", operationId: "5476364f031f5909e4fe3312" },
  { method: "GET", path: "/json/jStations", operationId: "5476364f031f5909e4fe3311" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Two-letter WMATA line code. */
export type LineCode = "RD" | "YL" | "GR" | "BL" | "OR" | "SV";

/** A rail line descriptor returned by the line endpoints. */
export interface Line {
  readonly DisplayName?: string;
  readonly EndStationCode?: string;
  readonly InternalDestination1?: string;
  readonly InternalDestination2?: string;
  readonly LineCode?: string;
  readonly StartStationCode?: string;
}

/** One ordered station on a path between two stations. */
export interface MetroPathItem {
  readonly DistanceToPrev?: number;
  readonly LineCode?: string;
  readonly SeqNum?: number;
  readonly StationCode?: string;
  readonly StationName?: string;
}

/** Rail fare structure. */
export interface RailFare {
  readonly OffPeakTime?: number;
  readonly PeakTime?: number;
  readonly SeniorDisabled?: number;
}

/** Station-to-station distance, fare and travel time. */
export interface StationToStationInfo {
  readonly CompositeMiles?: number;
  readonly DestinationStation?: string;
  readonly RailFare?: RailFare;
  readonly RailTime?: number;
  readonly SourceStation?: string;
}

/** A station entrance location. */
export interface StationEntrance {
  readonly Description?: string;
  readonly ID?: string;
  readonly Lat?: number;
  readonly Lon?: number;
  readonly Name?: string;
  readonly StationCode1?: string;
  readonly StationCode2?: string;
}

/** Postal address of a station. */
export interface StationAddress {
  readonly City?: string;
  readonly State?: string;
  readonly Street?: string;
  readonly Zip?: string;
}

/** Station location and line information. */
export interface Station {
  readonly Address?: StationAddress;
  readonly Code?: string;
  readonly Lat?: number;
  readonly LineCode1?: string;
  readonly LineCode2?: string | null;
  readonly LineCode3?: string | null;
  readonly LineCode4?: string | null;
  readonly Lon?: number;
  readonly Name?: string;
  readonly StationTogether1?: string;
  readonly StationTogether2?: string;
}

/** All-day parking availability and pricing. */
export interface AllDayParking {
  readonly TotalCount?: number;
  readonly RiderCost?: number | null;
  readonly NonRiderCost?: number | null;
  readonly SaturdayRiderCost?: number;
  readonly SaturdayNonRiderCost?: number;
}

/** Short-term (metered) parking availability. */
export interface ShortTermParking {
  readonly TotalCount?: number;
  readonly Notes?: string | null;
}

/** Parking information for a station. */
export interface StationParking {
  readonly Code?: string;
  readonly Notes?: string | null;
  readonly AllDayParking?: AllDayParking;
  readonly ShortTermParking?: ShortTermParking;
}

/** First/last train entry. */
export interface TrainTime {
  readonly Time?: string;
  readonly DestinationStation?: string;
}

/** Opening time and first/last trains for one day of the week. */
export interface DaySchedule {
  readonly OpeningTime?: string;
  readonly FirstTrains?: readonly TrainTime[];
  readonly LastTrains?: readonly TrainTime[];
}

/** Station timing information for every day of the week. */
export interface StationTime {
  readonly Code?: string;
  readonly StationName?: string;
  readonly Monday?: DaySchedule;
  readonly Tuesday?: DaySchedule;
  readonly Wednesday?: DaySchedule;
  readonly Thursday?: DaySchedule;
  readonly Friday?: DaySchedule;
  readonly Saturday?: DaySchedule;
  readonly Sunday?: DaySchedule;
}

/** Envelope returned by `GET /json/jLines`. */
export interface LinesResponse {
  readonly Lines?: readonly Line[];
}

/** Envelope returned by `GET /json/jPath`. */
export interface PathResponse {
  readonly Path?: readonly MetroPathItem[];
}

/** Envelope returned by `GET /json/jSrcStationToDstStationInfo`. */
export interface StationToStationInfoResponse {
  readonly StationToStationInfos?: readonly StationToStationInfo[];
}

/** Envelope returned by `GET /json/jStationEntrances`. */
export interface StationEntrancesResponse {
  readonly Entrances?: readonly StationEntrance[];
}

/** Envelope returned by `GET /json/jStationParking`. */
export interface StationParkingResponse {
  readonly StationsParking?: readonly StationParking[];
}

/** Envelope returned by `GET /json/jStationTimes`. */
export interface StationTimesResponse {
  readonly StationTimes?: readonly StationTime[];
}

/** Envelope returned by `GET /json/jStations`. */
export interface StationsResponse {
  readonly Stations?: readonly Station[];
}

/** Origin/destination station pair for the path and fare endpoints. */
export interface StationPairParams {
  FromStationCode?: string;
  ToStationCode?: string;
}

/** Origin/destination station pair where both codes are mandatory. */
export interface RequiredStationPairParams {
  FromStationCode: string;
  ToStationCode: string;
}

/** Optional station code filter. */
export interface StationCodeParams {
  StationCode?: string;
}

/** Mandatory station code. */
export interface RequiredStationCodeParams {
  StationCode: string;
}

/** Optional line code filter. */
export interface LineCodeParams {
  LineCode?: LineCode;
}

/** Latitude/longitude/radius search window for station entrances. */
export interface EntranceSearchParams {
  Lat?: number;
  Lon?: number;
  Radius?: number;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Optional API key sent as the `api_key` query parameter. */
  apiKey?: string;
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

const DEFAULT_BASE_URL = "https://api.wmata.com/Rail.svc";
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

function parseBody(text: string, ok: boolean, expectJson: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  if (!expectJson) {
    return text;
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
 * Typed client for the WMATA Rail Station Information API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.WMATA_API_KEY });
 * const stations = await client.getJsonStations();
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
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
    if (this.apiKey !== undefined && this.apiKey.length > 0 && !url.searchParams.has("api_key")) {
      url.searchParams.set("api_key", this.apiKey);
    }
    return url;
  }

  /** `GET /Lines` — XML rail line information. */
  async getLines(options: RequestOptions = {}): Promise<string> {
    return this.request("GET", "/Lines", {}, options, false);
  }

  /** `GET /Path` — XML ordered stations between two stations on the same line. */
  async getPath(params: RequiredStationPairParams, options: RequestOptions = {}): Promise<string> {
    return this.request(
      "GET",
      "/Path",
      { FromStationCode: params.FromStationCode, ToStationCode: params.ToStationCode },
      options,
      false
    );
  }

  /** `GET /SrcStationToDstStationInfo` — XML distance, fare and travel time. */
  async getSrcStationToDstStationInfo(
    params: StationPairParams = {},
    options: RequestOptions = {}
  ): Promise<string> {
    return this.request(
      "GET",
      "/SrcStationToDstStationInfo",
      { FromStationCode: params.FromStationCode, ToStationCode: params.ToStationCode },
      options,
      false
    );
  }

  /** `GET /StationEntrances` — XML nearby station entrances. */
  async getStationEntrances(
    params: EntranceSearchParams = {},
    options: RequestOptions = {}
  ): Promise<string> {
    return this.request(
      "GET",
      "/StationEntrances",
      { Lat: params.Lat, Lon: params.Lon, Radius: params.Radius },
      options,
      false
    );
  }

  /** `GET /StationInfo` — XML station location and address information. */
  async getStationInfo(params: RequiredStationCodeParams, options: RequestOptions = {}): Promise<string> {
    return this.request("GET", "/StationInfo", { StationCode: params.StationCode }, options, false);
  }

  /** `GET /StationParking` — XML parking information. */
  async getStationParking(params: StationCodeParams = {}, options: RequestOptions = {}): Promise<string> {
    return this.request("GET", "/StationParking", { StationCode: params.StationCode }, options, false);
  }

  /** `GET /StationTimes` — XML opening and first/last train times. */
  async getStationTimes(params: StationCodeParams = {}, options: RequestOptions = {}): Promise<string> {
    return this.request("GET", "/StationTimes", { StationCode: params.StationCode }, options, false);
  }

  /** `GET /Stations` — XML station list, optionally filtered by line. */
  async getStations(params: LineCodeParams = {}, options: RequestOptions = {}): Promise<string> {
    return this.request("GET", "/Stations", { LineCode: params.LineCode }, options, false);
  }

  /** `GET /json/jLines` — JSON rail line information. */
  async getJsonLines(options: RequestOptions = {}): Promise<LinesResponse> {
    return this.request<LinesResponse>("GET", "/json/jLines", {}, options, true);
  }

  /** `GET /json/jPath` — JSON ordered stations between two stations on the same line. */
  async getJsonPath(params: RequiredStationPairParams, options: RequestOptions = {}): Promise<PathResponse> {
    return this.request<PathResponse>(
      "GET",
      "/json/jPath",
      { FromStationCode: params.FromStationCode, ToStationCode: params.ToStationCode },
      options,
      true
    );
  }

  /** `GET /json/jSrcStationToDstStationInfo` — JSON distance, fare and travel time. */
  async getJsonSrcStationToDstStationInfo(
    params: StationPairParams = {},
    options: RequestOptions = {}
  ): Promise<StationToStationInfoResponse> {
    return this.request<StationToStationInfoResponse>(
      "GET",
      "/json/jSrcStationToDstStationInfo",
      { FromStationCode: params.FromStationCode, ToStationCode: params.ToStationCode },
      options,
      true
    );
  }

  /** `GET /json/jStationEntrances` — JSON nearby station entrances. */
  async getJsonStationEntrances(
    params: EntranceSearchParams = {},
    options: RequestOptions = {}
  ): Promise<StationEntrancesResponse> {
    return this.request<StationEntrancesResponse>(
      "GET",
      "/json/jStationEntrances",
      { Lat: params.Lat, Lon: params.Lon, Radius: params.Radius },
      options,
      true
    );
  }

  /** `GET /json/jStationInfo` — JSON station location and address information. */
  async getJsonStationInfo(
    params: RequiredStationCodeParams,
    options: RequestOptions = {}
  ): Promise<Station> {
    return this.request<Station>("GET", "/json/jStationInfo", { StationCode: params.StationCode }, options, true);
  }

  /** `GET /json/jStationParking` — JSON parking information. */
  async getJsonStationParking(
    params: StationCodeParams = {},
    options: RequestOptions = {}
  ): Promise<StationParkingResponse> {
    return this.request<StationParkingResponse>(
      "GET",
      "/json/jStationParking",
      { StationCode: params.StationCode },
      options,
      true
    );
  }

  /** `GET /json/jStationTimes` — JSON opening and first/last train times. */
  async getJsonStationTimes(
    params: StationCodeParams = {},
    options: RequestOptions = {}
  ): Promise<StationTimesResponse> {
    return this.request<StationTimesResponse>(
      "GET",
      "/json/jStationTimes",
      { StationCode: params.StationCode },
      options,
      true
    );
  }

  /** `GET /json/jStations` — JSON station list, optionally filtered by line. */
  async getJsonStations(params: LineCodeParams = {}, options: RequestOptions = {}): Promise<StationsResponse> {
    return this.request<StationsResponse>("GET", "/json/jStations", { LineCode: params.LineCode }, options, true);
  }

  private async request<T = string>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions,
    expectJson: boolean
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
        headers.set("Accept", expectJson ? "application/json" : "application/xml");

        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
        const text = await response.text();
        const parsed = parseBody(text, response.ok, expectJson);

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
