/**
 * Zero-dependency TypeScript SDK for the SchoolDigger API V1
 * (`apisguru-apis-schooldigger.com-v1-swagger`).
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
  { method: "GET", path: "/v1/districts", operationId: "Districts_GetAllDistricts" },
  { method: "GET", path: "/v1/districts/{id}", operationId: "Districts_GetDistrict" },
  { method: "GET", path: "/v1/rankings/districts/{st}", operationId: "Rankings_GetRank_District" },
  { method: "GET", path: "/v1/rankings/schools/{st}", operationId: "Rankings_GetRank" },
  { method: "GET", path: "/v1/schools", operationId: "Schools_GetAllSchools" },
  { method: "GET", path: "/v1/schools/{id}", operationId: "Schools_GetSchool10" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Credentials accepted by every SchoolDigger operation. */
export interface CredentialParams {
  /** Your API app id (query parameter `appID`). */
  appID?: string;
  /** Your API app key (query parameter `appKey`). */
  appKey?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Default app id sent as the `appID` query parameter. */
  appID?: string;
  /** Default app key sent as the `appKey` query parameter. */
  appKey?: string;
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

/** Geographic point used by location records. */
export interface APILatLong {
  latitude?: number;
  longitude?: number;
}

/** Postal address of a school or district. */
export interface APILocation {
  city?: string;
  cityURL?: string;
  html?: string;
  latLong?: APILatLong;
  state?: string;
  stateFull?: string;
  street?: string;
  zip?: string;
  zip4?: string;
  zipURL?: string;
}

/** County of a school or district. */
export interface APICounty {
  countyName?: string;
  countyURL?: string;
}

/** Encoded polyline point list. */
export interface APIPolyline {
  numberEncodedPoints?: number;
  polylineOverlayEncodedPoints?: string;
}

/** Attendance boundary of a school or district. */
export interface APIBoundary {
  hasBoundary?: boolean;
  polylineCollection?: APIPolyline[];
}

/** Yearly rank history of a district. */
export interface APILEARankHistory {
  rank?: number;
  rankOf?: number;
  rankScore?: number;
  rankStars?: number;
  rankStatewidePercentage?: number;
  year?: number;
}

/** Yearly staffing and enrollment metrics of a district. */
export interface APILEAYearlyDetail {
  numberOfAids?: number;
  numberOfCoordsSupervisors?: number;
  numberOfEnglishLanguageLearnerStudents?: number;
  numberOfGuidanceElem?: number;
  numberOfGuidanceSecondary?: number;
  numberOfGuidanceTotal?: number;
  numberOfLEAAdministrators?: number;
  numberOfLEASupportStaff?: number;
  numberOfLibrarians?: number;
  numberOfLibraryStaff?: number;
  numberOfOtherSupportStaff?: number;
  numberOfSchoolAdminSupportStaff?: number;
  numberOfSchoolAdministrators?: number;
  numberOfSpecialEdStudents?: number;
  numberOfStudentSupportStaff?: number;
  numberOfStudents?: number;
  numberOfTeachers?: number;
  numberOfTeachersElementary?: number;
  numberOfTeachersK?: number;
  numberOfTeachersPK?: number;
  numberOfTeachersSecondary?: number;
  year?: number;
}

/** Test score block for schools, districts or states. */
export interface APITestScore {
  meanScaledScore?: number;
  numTier1?: number;
  numTier2?: number;
  numTier3?: number;
  numTier4?: number;
  numTier5?: number;
  numberMetStandard?: number;
  percentMetStandard?: number;
  percentTier1?: number;
  percentTier2?: number;
  percentTier3?: number;
  percentTier4?: number;
  percentTier5?: number;
  studentsEligible?: number;
  studentsTested?: number;
}

/** One subject/grade test score wrapper. */
export interface APITestScoreWrapper {
  districtTestScore?: APITestScore;
  grade?: string;
  schoolTestScore?: APITestScore;
  stateTestScore?: APITestScore;
  subject?: string;
  test?: string;
  tier1?: string;
  tier2?: string;
  tier3?: string;
  tier4?: string;
  tier5?: string;
  year?: number;
}

/** Yearly rank history of a school. */
export interface APIRankHistory {
  averageStandardScore?: number;
  rank?: number;
  rankLevel?: string;
  rankOf?: number;
  rankStars?: number;
  rankStatewidePercentage?: number;
  year?: number;
}

/** Yearly demographic metrics of a school. */
export interface APIYearlyDemographics {
  numberOfStudents?: number;
  numberofAfricanAmericanStudents?: number;
  numberofAsianStudents?: number;
  numberofHispanicStudents?: number;
  numberofIndianStudents?: number;
  numberofPacificIslanderStudents?: number;
  numberofTwoOrMoreRaceStudents?: number;
  numberofUnspecifiedRaceStudents?: number;
  numberofWhiteStudents?: number;
  percentFreeDiscLunch?: number;
  percentofAfricanAmericanStudents?: number;
  percentofAsianStudents?: number;
  percentofHispanicStudents?: number;
  percentofIndianStudents?: number;
  percentofPacificIslanderStudents?: number;
  percentofTwoOrMoreRaceStudents?: number;
  percentofUnspecifiedRaceStudents?: number;
  percentofWhiteStudents?: number;
  pupilTeacherRatio?: number;
  teachersFulltime?: number;
  year?: number;
}

/** Compact district reference embedded in school records. */
export interface APIDistrictSum {
  districtID?: string;
  districtName?: string;
  rankURL?: string;
  url?: string;
}

/** Summary district record returned by list endpoints. */
export interface APIDistrict1Summary {
  address?: APILocation;
  county?: APICounty;
  distance?: number;
  districtID?: string;
  districtName?: string;
  districtYearlyDetails?: APILEAYearlyDetail[];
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
  rankHistory?: APILEARankHistory[];
  url?: string;
}

/** Full district record returned by `GET /v1/districts/{id}`. */
export interface APIDistrict {
  address?: APILocation;
  boundary?: APIBoundary;
  county?: APICounty;
  districtID?: string;
  districtName?: string;
  districtYearlyDetails?: APILEAYearlyDetail[];
  highGrade?: string;
  isWithinBoundary?: boolean;
  lowGrade?: string;
  numberAlternativeSchools?: number;
  numberHighSchools?: number;
  numberMiddleSchools?: number;
  numberPrimarySchools?: number;
  numberTotalSchools?: number;
  phone?: string;
  rankHistory?: APILEARankHistory[];
  testScores?: APITestScoreWrapper[];
  url?: string;
}

/** Response of `GET /v1/districts`. */
export interface APIDistrictList {
  districtList?: APIDistrict1Summary[];
  numberOfDistricts?: number;
  numberOfPages?: number;
}

/** Response of `GET /v1/rankings/districts/{st}`. */
export interface APIDistrictListRank {
  districtList?: APIDistrict1Summary[];
  numberOfDistricts?: number;
  numberOfPages?: number;
  rankCompareYear?: number;
  rankYear?: number;
  rankYearCompare?: number;
  rankYearsAvailable?: number[];
}

/** Summary school record returned by list endpoints. */
export interface APISchool1Summary {
  address?: APILocation;
  county?: APICounty;
  distance?: number;
  district?: APIDistrictSum;
  hasBoundary?: boolean;
  highGrade?: string;
  isCharterSchool?: string;
  isMagnetSchool?: string;
  isPrivate?: boolean;
  isTitleISchool?: string;
  isTitleISchoolwideSchool?: string;
  isVirtualSchool?: string;
  locationIsWithinBoundary?: boolean;
  lowGrade?: string;
  phone?: string;
  privateCoed?: string;
  privateDays?: number;
  privateHasLibrary?: boolean;
  privateHours?: number;
  privateOrientation?: string;
  rankHistory?: APIRankHistory[];
  rankMovement?: number;
  schoolLevel?: string;
  schoolName?: string;
  schoolYearlyDetails?: APIYearlyDemographics[];
  schoolid?: string;
  url?: string;
  urlCompare?: string;
}

/** Response of `GET /v1/schools`. */
export interface APISchoolList {
  numberOfPages?: number;
  numberOfSchools?: number;
  schoolList?: APISchool1Summary[];
}

/** Response of `GET /v1/rankings/schools/{st}`. */
export interface APISchoolListRank {
  numberOfPages?: number;
  numberOfSchools?: number;
  rankYear?: number;
  rankYearCompare?: number;
  rankYearsAvailable?: number[];
  schoolList?: APISchool1Summary[];
}

/** Full school record returned by `GET /v1/schools/{id}`. */
export interface APISchool10Full {
  address?: APILocation;
  boundary?: APIBoundary;
  county?: APICounty;
  district?: APIDistrictSum;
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
  privateCoed?: string;
  privateDays?: number;
  privateHasLibrary?: boolean;
  privateHours?: number;
  privateOrientation?: string;
  rankHistory?: APIRankHistory[];
  rankMovement?: number;
  schoolLevel?: string;
  schoolName?: string;
  schoolYearlyDetails?: APIYearlyDemographics[];
  schoolid?: string;
  testScores?: APITestScoreWrapper[];
  url?: string;
  urlCompare?: string;
}

/** Parameters shared by the paginated list endpoints. */
export interface PagingParams {
  /** Page number to retrieve (default 1). */
  page?: number;
  /** Number of records per page (50 max, default 10). */
  perPage?: number;
}

/** Parameters of `GET /v1/districts`. */
export interface DistrictsGetAllDistrictsParams extends CredentialParams, PagingParams {
  /** Two character state code, required (e.g. `CA`). */
  st: string;
  /** Search term matching district name or city. */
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
  /** `districtname`, `distance`, `rank`, or `-` prefixed for descending. */
  sortBy?: string;
  includeUnrankedDistrictsInRankSort?: boolean;
}

/** Parameters of `GET /v1/districts/{id}`. */
export interface DistrictsGetDistrictParams extends CredentialParams {
  /** The 7 digit district id (e.g. `0642150`). */
  id: string;
}

/** Parameters of `GET /v1/rankings/districts/{st}`. */
export interface RankingsGetRankDistrictParams extends CredentialParams, PagingParams {
  /** Two character state code (e.g. `CA`). */
  st: string;
  /** Ranking year (omit for the most recent year). */
  year?: number;
}

/** Parameters of `GET /v1/rankings/schools/{st}`. */
export interface RankingsGetRankParams extends CredentialParams, PagingParams {
  /** Two character state code (e.g. `CA`). */
  st: string;
  /** Ranking year (omit for the most recent year). */
  year?: number;
  /** `Elementary`, `Middle` or `High`. */
  level?: string;
}

/** Parameters of `GET /v1/schools`. */
export interface SchoolsGetAllSchoolsParams extends CredentialParams, PagingParams {
  /** Two character state code, required (e.g. `CA`). */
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
  boundaryAddress?: string;
  distanceMiles?: number;
  isInBoundaryOnly?: boolean;
  boxLatitudeNW?: number;
  boxLongitudeNW?: number;
  boxLatitudeSE?: number;
  boxLongitudeSE?: number;
  sortBy?: string;
  includeUnrankedSchoolsInRankSort?: boolean;
}

/** Parameters of `GET /v1/schools/{id}`. */
export interface SchoolsGetSchool10Params extends CredentialParams {
  /** The 12 digit school id (e.g. `064215006903`). */
  id: string;
}

const DEFAULT_BASE_URL = "https://api.schooldigger.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const PATH_PARAM = /\{([A-Za-z0-9_]+)\}/g;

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

function toQueryValue(value: unknown): QueryValue {
  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
    return value;
  }
  return undefined;
}

/**
 * Typed client for the SchoolDigger API V1.
 *
 * @example
 * const client = new OrchidClient({ appID: "id", appKey: "key" });
 * const districts = await client.districtsGetAllDistricts({ st: "CA" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly appID: string | undefined;
  private readonly appKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.appID = options.appID;
    this.appKey = options.appKey;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(
    path: string,
    pathParams: Record<string, string> = {},
    query?: Record<string, QueryValue>
  ): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const filled = path.replace(PATH_PARAM, (_match, name: string) => {
      const value = pathParams[name];
      if (value === undefined || value.length === 0) {
        throw new Error(`Missing path parameter: ${name}`);
      }
      return encodeURIComponent(value);
    });
    const relative = filled.startsWith("/") ? filled : `/${filled}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /v1/districts` — search the district database. */
  async districtsGetAllDistricts(
    params: DistrictsGetAllDistrictsParams,
    options: RequestOptions = {}
  ): Promise<APIDistrictList> {
    const { st, appID, appKey, ...rest } = params;
    return this.request<APIDistrictList>(
      "GET",
      "/v1/districts",
      {},
      this.withCredentials({ st, ...rest }, appID, appKey),
      options
    );
  }

  /** `GET /v1/districts/{id}` — detailed record for one district. */
  async districtsGetDistrict(
    params: DistrictsGetDistrictParams,
    options: RequestOptions = {}
  ): Promise<APIDistrict> {
    const { id, appID, appKey } = params;
    return this.request<APIDistrict>(
      "GET",
      "/v1/districts/{id}",
      { id },
      this.withCredentials({}, appID, appKey),
      options
    );
  }

  /** `GET /v1/rankings/districts/{st}` — district ranking list for a state. */
  async rankingsGetRankDistrict(
    params: RankingsGetRankDistrictParams,
    options: RequestOptions = {}
  ): Promise<APIDistrictListRank> {
    const { st, appID, appKey, ...rest } = params;
    return this.request<APIDistrictListRank>(
      "GET",
      "/v1/rankings/districts/{st}",
      { st },
      this.withCredentials(rest, appID, appKey),
      options
    );
  }

  /** `GET /v1/rankings/schools/{st}` — school ranking list for a state and level. */
  async rankingsGetRank(
    params: RankingsGetRankParams,
    options: RequestOptions = {}
  ): Promise<APISchoolListRank> {
    const { st, appID, appKey, ...rest } = params;
    return this.request<APISchoolListRank>(
      "GET",
      "/v1/rankings/schools/{st}",
      { st },
      this.withCredentials(rest, appID, appKey),
      options
    );
  }

  /** `GET /v1/schools` — search the school database. */
  async schoolsGetAllSchools(
    params: SchoolsGetAllSchoolsParams,
    options: RequestOptions = {}
  ): Promise<APISchoolList> {
    const { st, appID, appKey, ...rest } = params;
    return this.request<APISchoolList>(
      "GET",
      "/v1/schools",
      {},
      this.withCredentials({ st, ...rest }, appID, appKey),
      options
    );
  }

  /** `GET /v1/schools/{id}` — detailed record for one school. */
  async schoolsGetSchool10(
    params: SchoolsGetSchool10Params,
    options: RequestOptions = {}
  ): Promise<APISchool10Full> {
    const { id, appID, appKey } = params;
    return this.request<APISchool10Full>(
      "GET",
      "/v1/schools/{id}",
      { id },
      this.withCredentials({}, appID, appKey),
      options
    );
  }

  private withCredentials(
    query: Record<string, unknown>,
    appID: string | undefined,
    appKey: string | undefined
  ): Record<string, QueryValue> {
    const resolvedId = appID ?? this.appID;
    const resolvedKey = appKey ?? this.appKey;
    if (resolvedId === undefined || resolvedKey === undefined) {
      throw new Error("Missing credentials: pass appID and appKey to the client or the call");
    }
    const out: Record<string, QueryValue> = {};
    for (const [key, value] of Object.entries(query)) {
      out[key] = toQueryValue(value);
    }
    out.appID = resolvedId;
    out.appKey = resolvedKey;
    return out;
  }

  private async request<T>(
    method: string,
    path: string,
    pathParams: Record<string, string>,
    query: Record<string, QueryValue>,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, pathParams, query);

    for (let attempt = 0; ; attempt += 1) {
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
