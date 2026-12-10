/**
 * Zero-dependency TypeScript SDK for the SchoolDigger API v2.0
 * (`apisguru-apis-schooldigger.com-v2.0-swagger`).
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
  { method: "GET", path: "/v2.0/autocomplete/schools", operationId: "Autocomplete_GetSchools" },
  { method: "GET", path: "/v2.0/districts", operationId: "Districts_GetAllDistricts2" },
  { method: "GET", path: "/v2.0/districts/{id}", operationId: "Districts_GetDistrict2" },
  { method: "GET", path: "/v2.0/rankings/districts/{st}", operationId: "Rankings_GetRank_District" },
  { method: "GET", path: "/v2.0/rankings/schools/{st}", operationId: "Rankings_GetSchoolRank2" },
  { method: "GET", path: "/v2.0/schools", operationId: "Schools_GetAllSchools20" },
  { method: "GET", path: "/v2.0/schools/{id}", operationId: "Schools_GetSchool20" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** API credentials: `appID` and `appKey` are required by every operation. */
export interface AuthParams {
  appId?: string;
  appKey?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions extends AuthParams {
  /** API root, defaults to the server declared by the OpenAPI document. */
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

/** Error thrown for non-2xx responses, invalid input or malformed payloads. */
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

/** Coordinates of a school or district. */
export interface LatLong {
  latitude?: number;
  longitude?: number;
}

/** Postal address block shared by schools and districts. */
export interface Location {
  city?: string;
  cityURL?: string;
  html?: string;
  latLong?: LatLong;
  state?: string;
  stateFull?: string;
  street?: string;
  zip?: string;
  zip4?: string;
  zipURL?: string;
}

/** County information for a school or district. */
export interface County {
  countyName?: string;
  countyURL?: string;
}

/** Compact district reference embedded in school records. */
export interface DistrictSum {
  districtID?: string;
  districtName?: string;
  rankURL?: string;
  url?: string;
}

/** One year of SchoolDigger rank history. */
export interface RankHistory {
  averageStandardScore?: number;
  rank?: number;
  rankLevel?: string;
  rankOf?: number;
  rankStars?: number;
  rankStatewidePercentage?: number;
  year?: number;
}

/** One year of district level staffing and enrollment metrics. */
export interface LeaYearlyDetail {
  year?: number;
  numberOfStudents?: number;
  numberOfTeachers?: number;
  numberOfEnglishLanguageLearnerStudents?: number;
  numberOfSpecialEdStudents?: number;
  numberOfGuidanceTotal?: number;
}

/** Test score block for a school, district or state. */
export interface TestScore {
  meanScaledScore?: number;
  numberMetStandard?: number;
  percentMetStandard?: number;
  studentsEligible?: number;
  studentsTested?: number;
}

/** Test score wrapper grouping school, district and state results. */
export interface TestScoreWrapper {
  districtTestScore?: TestScore;
  grade?: string;
  schoolTestScore?: TestScore;
  stateTestScore?: TestScore;
  subject?: string;
  test?: string;
  year?: number;
}

/** One year of school demographics. */
export interface YearlyDemographics {
  year?: number;
  numberOfStudents?: number;
  percentFreeDiscLunch?: number;
  pupilTeacherRatio?: number;
  teachersFulltime?: number;
}

/** A visitor review of a school. */
export interface SchoolReview {
  comment?: string;
  numberOfStars?: number;
  submitDate?: string;
  submittedBy?: string;
}

/** Per-student finance figures for one fiscal year. */
export interface SchoolFinance {
  year?: number;
  spendingPerStudent?: number;
  spendingPerStudentFederal?: number;
  spendingPerStudentStateLocal?: number;
}

/** One encoded polyline of an attendance boundary. */
export interface Polyline {
  numberEncodedPoints?: number;
  polylineOverlayEncodedPoints?: string;
}

/** Attendance boundary of a school or district. */
export interface Boundary {
  hasBoundary?: boolean;
  polylineCollection?: Polyline[];
  polylines?: string;
}

/** Autocomplete school hit. */
export interface SchoolAC {
  city?: string;
  hasBoundary?: boolean;
  highGrade?: string;
  latitude?: number;
  longitude?: number;
  lowGrade?: string;
  rank?: number;
  rankOf?: number;
  rankStars?: number;
  schoolLevel?: string;
  schoolName?: string;
  schoolid?: string;
  state?: string;
  zip?: string;
}

/** Response of `GET /v2.0/autocomplete/schools`. */
export interface AutocompleteSchoolResult {
  schoolMatches?: SchoolAC[];
}

/** Summary district record returned by list and ranking calls. */
export interface DistrictSummary {
  address?: Location;
  county?: County;
  distance?: number;
  districtID?: string;
  districtName?: string;
  districtYearlyDetails?: LeaYearlyDetail[];
  hasBoundary?: boolean;
  highGrade?: string;
  isWithinBoundary?: boolean;
  locationIsWithinBoundary?: boolean;
  lowGrade?: string;
  numberAlternativeSchools?: number;
  numberHighSchools?: number;
  numberMiddleSchools?: number;
  numberPrimarySchools?: number;
  numberTotalSchools?: number;
  phone?: string;
  rankHistory?: RankHistory[];
  url?: string;
}

/** Full district record returned by `GET /v2.0/districts/{id}`. */
export interface DistrictFull {
  address?: Location;
  boundary?: Boundary;
  county?: County;
  districtID?: string;
  districtName?: string;
  districtYearlyDetails?: LeaYearlyDetail[];
  highGrade?: string;
  isWithinBoundary?: boolean;
  lowGrade?: string;
  numberAlternativeSchools?: number;
  numberHighSchools?: number;
  numberMiddleSchools?: number;
  numberPrimarySchools?: number;
  numberTotalSchools?: number;
  phone?: string;
  rankHistory?: RankHistory[];
  testScores?: TestScoreWrapper[];
  url?: string;
}

/** Response of `GET /v2.0/districts`. */
export interface DistrictList {
  districtList?: DistrictSummary[];
  numberOfDistricts?: number;
  numberOfPages?: number;
}

/** Response of `GET /v2.0/rankings/districts/{st}`. */
export interface DistrictRankList extends DistrictList {
  rankCompareYear?: number;
  rankYear?: number;
  rankYearCompare?: number;
  rankYearsAvailable?: number[];
}

/** Summary school record returned by list and ranking calls. */
export interface SchoolSummary {
  address?: Location;
  county?: County;
  distance?: number;
  district?: DistrictSum;
  hasBoundary?: boolean;
  highGrade?: string;
  isCharterSchool?: string;
  isMagnetSchool?: string;
  isPrivate?: boolean;
  isTitleISchool?: string;
  isTitleISchoolwideSchool?: string;
  isVirtualSchool?: string;
  locale?: string;
  locationIsWithinBoundary?: boolean;
  lowGrade?: string;
  phone?: string;
  rankHistory?: RankHistory[];
  rankMovement?: number;
  schoolLevel?: string;
  schoolName?: string;
  schoolYearlyDetails?: YearlyDemographics[];
  schoolid?: string;
  url?: string;
  urlCompare?: string;
}

/** Full school record returned by `GET /v2.0/schools/{id}`. */
export interface SchoolFull {
  address?: Location;
  county?: County;
  district?: DistrictSum;
  finance?: SchoolFinance[];
  highGrade?: string;
  isCharterSchool?: string;
  isMagnetSchool?: string;
  isPrivate?: boolean;
  isTitleISchool?: string;
  isTitleISchoolwideSchool?: string;
  isVirtualSchool?: string;
  locale?: string;
  lowGrade?: string;
  phone?: string;
  rankHistory?: RankHistory[];
  rankMovement?: number;
  reviews?: SchoolReview[];
  schoolLevel?: string;
  schoolName?: string;
  schoolYearlyDetails?: YearlyDemographics[];
  schoolid?: string;
  testScores?: TestScoreWrapper[];
  url?: string;
  urlCompareSchoolDigger?: string;
  urlSchoolDigger?: string;
}

/** Response of `GET /v2.0/schools`. */
export interface SchoolList {
  numberOfPages?: number;
  numberOfSchools?: number;
  schoolList?: SchoolSummary[];
}

/** Response of `GET /v2.0/rankings/schools/{st}`. */
export interface SchoolRankList extends SchoolList {
  rankYear?: number;
  rankYearCompare?: number;
  rankYearsAvailable?: number[];
}

/** Parameters of `GET /v2.0/autocomplete/schools`. */
export interface AutocompleteSchoolsParams extends AuthParams {
  q?: string;
  qSearchCityStateName?: boolean;
  st?: string;
  level?: string;
  boxLatitudeNW?: number;
  boxLongitudeNW?: number;
  boxLatitudeSE?: number;
  boxLongitudeSE?: number;
  returnCount?: number;
}

/** Parameters of `GET /v2.0/districts`. */
export interface ListDistrictsParams extends AuthParams {
  st: string;
  q?: string;
  city?: string;
  zip?: string;
  nearLatitude?: number;
  nearLongitude?: number;
  boundaryAddress?: string;
  distanceMiles?: number;
  isInBoundaryOnly?: boolean;
  boxLatitudeNW?: number;
  boxLongitudeNW?: number;
  boxLatitudeSE?: number;
  boxLongitudeSE?: number;
  page?: number;
  perPage?: number;
  sortBy?: string;
  includeUnrankedDistrictsInRankSort?: boolean;
}

/** Parameters of `GET /v2.0/rankings/districts/{st}`. */
export interface RankDistrictsParams extends AuthParams {
  year?: number;
  page?: number;
  perPage?: number;
}

/** Parameters of `GET /v2.0/rankings/schools/{st}`. */
export interface RankSchoolsParams extends AuthParams {
  year?: number;
  level?: string;
  page?: number;
  perPage?: number;
}

/** Parameters of `GET /v2.0/schools`. */
export interface ListSchoolsParams extends AuthParams {
  st: string;
  q?: string;
  qSearchSchoolNameOnly?: boolean;
  districtID?: string;
  level?: string;
  city?: string;
  zip?: string;
  isMagnet?: boolean;
  isCharter?: boolean;
  isVirtual?: boolean;
  isTitleI?: boolean;
  isTitleISchoolwide?: boolean;
  nearLatitude?: number;
  nearLongitude?: number;
  nearAddress?: string;
  distanceMiles?: number;
  boundaryLatitude?: number;
  boundaryLongitude?: number;
  boundaryAddress?: string;
  isInBoundaryOnly?: boolean;
  boxLatitudeNW?: number;
  boxLongitudeNW?: number;
  boxLatitudeSE?: number;
  boxLongitudeSE?: number;
  page?: number;
  perPage?: number;
  sortBy?: string;
  includeUnrankedSchoolsInRankSort?: boolean;
}

const DEFAULT_BASE_URL = "https://api.schooldigger.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new ApiError("Invalid CRLF sequence in header value", 400, value);
  }
  return value;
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

function fillPath(template: string, values: Record<string, string>): string {
  return template.replace(/\{([^{}]+)\}/g, (_match, name: string) => {
    const value = values[name];
    if (value === undefined || value === "") {
      throw new ApiError(`Missing path parameter: ${name}`, 400, null);
    }
    return encodeURIComponent(value);
  });
}

/**
 * Typed client for the SchoolDigger API v2.0.
 *
 * @example
 * const client = new OrchidClient({ appId: process.env.APP_ID, appKey: process.env.APP_KEY });
 * const schools = await client.listSchools({ st: "CA", q: "Lincoln" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly appId: string | undefined;
  private readonly appKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.appId = options.appId;
    this.appKey = options.appKey;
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
      throw new ApiError(`Unsupported protocol: ${url.protocol}`, 400, null);
    }
    const origin = new URL(base).origin;
    if (url.origin !== origin) {
      throw new ApiError("URL origin mismatch (SSRF blocked)", 400, null);
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /v2.0/autocomplete/schools` — quick school autocomplete list. */
  async autocompleteSchools(
    params: AutocompleteSchoolsParams = {},
    options: RequestOptions = {}
  ): Promise<AutocompleteSchoolResult> {
    const { appId, appKey, ...query } = params;
    return this.request<AutocompleteSchoolResult>(
      "GET",
      "/v2.0/autocomplete/schools",
      { ...query, ...this.auth(appId, appKey) },
      options
    );
  }

  /** `GET /v2.0/districts` — search districts by any combination of criteria. */
  async listDistricts(params: ListDistrictsParams, options: RequestOptions = {}): Promise<DistrictList> {
    const { appId, appKey, ...query } = params;
    return this.request<DistrictList>("GET", "/v2.0/districts", { ...query, ...this.auth(appId, appKey) }, options);
  }

  /** `GET /v2.0/districts/{id}` — detailed record for one district. */
  async getDistrict(id: string, params: AuthParams = {}, options: RequestOptions = {}): Promise<DistrictFull> {
    return this.request<DistrictFull>(
      "GET",
      fillPath("/v2.0/districts/{id}", { id }),
      this.auth(params.appId, params.appKey),
      options
    );
  }

  /** `GET /v2.0/rankings/districts/{st}` — district ranking list for a state. */
  async rankDistricts(
    st: string,
    params: RankDistrictsParams = {},
    options: RequestOptions = {}
  ): Promise<DistrictRankList> {
    const { appId, appKey, ...query } = params;
    return this.request<DistrictRankList>(
      "GET",
      fillPath("/v2.0/rankings/districts/{st}", { st }),
      { ...query, ...this.auth(appId, appKey) },
      options
    );
  }

  /** `GET /v2.0/rankings/schools/{st}` — school ranking list for a state. */
  async rankSchools(
    st: string,
    params: RankSchoolsParams = {},
    options: RequestOptions = {}
  ): Promise<SchoolRankList> {
    const { appId, appKey, ...query } = params;
    return this.request<SchoolRankList>(
      "GET",
      fillPath("/v2.0/rankings/schools/{st}", { st }),
      { ...query, ...this.auth(appId, appKey) },
      options
    );
  }

  /** `GET /v2.0/schools` — search schools by any combination of criteria. */
  async listSchools(params: ListSchoolsParams, options: RequestOptions = {}): Promise<SchoolList> {
    const { appId, appKey, ...query } = params;
    return this.request<SchoolList>("GET", "/v2.0/schools", { ...query, ...this.auth(appId, appKey) }, options);
  }

  /** `GET /v2.0/schools/{id}` — detailed record for one school. */
  async getSchool(id: string, params: AuthParams = {}, options: RequestOptions = {}): Promise<SchoolFull> {
    return this.request<SchoolFull>(
      "GET",
      fillPath("/v2.0/schools/{id}", { id }),
      this.auth(params.appId, params.appKey),
      options
    );
  }

  private auth(appId: string | undefined, appKey: string | undefined): Record<string, QueryValue> {
    const resolvedId = appId ?? this.appId;
    const resolvedKey = appKey ?? this.appKey;
    if (resolvedId === undefined || resolvedKey === undefined) {
      throw new ApiError("appID and appKey are required", 400, null);
    }
    return { appID: resolvedId, appKey: resolvedKey };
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
    throw new ApiError(`Request failed: ${method} ${path}`, 0, null);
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
