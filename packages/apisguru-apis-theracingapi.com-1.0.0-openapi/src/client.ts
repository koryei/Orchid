/**
 * Zero-dependency TypeScript SDK for The Racing API
 * (`apisguru-apis-theracingapi.com-1.0.0-openapi`).
 *
 * Only Web Standards are used at runtime: `fetch`, `URL`, `Headers` and
 * `AbortController`. Authentication is HTTP Basic, as described by the
 * OpenAPI document's `HTTPBasic` security scheme.
 */

import { assertSafeHeader, assertSameOrigin, encodePathSegment, isForbiddenKey, redactSecrets } from "./security";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document (51 GET operations). */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/v1/courses", operationId: "list_courses_v1_courses_get" },
  { method: "GET", path: "/v1/courses/regions", operationId: "list_regions_v1_courses_regions_get" },
  { method: "GET", path: "/v1/dams/search", operationId: "search_dams_v1_dams_search_get" },
  {
    method: "GET",
    path: "/v1/dams/{dam_id}/analysis/classes",
    operationId: "dam_class_analysis_v1_dams__dam_id__analysis_classes_get",
  },
  {
    method: "GET",
    path: "/v1/dams/{dam_id}/analysis/distances",
    operationId: "dam_distance_analysis_v1_dams__dam_id__analysis_distances_get",
  },
  { method: "GET", path: "/v1/dams/{dam_id}/results", operationId: "dam_results_v1_dams__dam_id__results_get" },
  { method: "GET", path: "/v1/damsires/search", operationId: "search_damsires_v1_damsires_search_get" },
  {
    method: "GET",
    path: "/v1/damsires/{damsire_id}/analysis/classes",
    operationId: "damsire_class_analysis_v1_damsires__damsire_id__analysis_classes_get",
  },
  {
    method: "GET",
    path: "/v1/damsires/{damsire_id}/analysis/distances",
    operationId: "damsire_distance_analysis_v1_damsires__damsire_id__analysis_distances_get",
  },
  {
    method: "GET",
    path: "/v1/damsires/{damsire_id}/results",
    operationId: "damsire_results_v1_damsires__damsire_id__results_get",
  },
  { method: "GET", path: "/v1/horses/search", operationId: "search_horses_v1_horses_search_get" },
  {
    method: "GET",
    path: "/v1/horses/{horse_id}/analysis/distance-times",
    operationId: "horse_distance_time_analysis_v1_horses__horse_id__analysis_distance_times_get",
  },
  {
    method: "GET",
    path: "/v1/horses/{horse_id}/results",
    operationId: "horse_results_v1_horses__horse_id__results_get",
  },
  { method: "GET", path: "/v1/jockeys/search", operationId: "search_jockeys_v1_jockeys_search_get" },
  {
    method: "GET",
    path: "/v1/jockeys/{jockey_id}/analysis/courses",
    operationId: "jockey_course_analysis_v1_jockeys__jockey_id__analysis_courses_get",
  },
  {
    method: "GET",
    path: "/v1/jockeys/{jockey_id}/analysis/distances",
    operationId: "jockey_distance_analysis_v1_jockeys__jockey_id__analysis_distances_get",
  },
  {
    method: "GET",
    path: "/v1/jockeys/{jockey_id}/analysis/owners",
    operationId: "jockey_owner_analysis_v1_jockeys__jockey_id__analysis_owners_get",
  },
  {
    method: "GET",
    path: "/v1/jockeys/{jockey_id}/analysis/trainers",
    operationId: "jockey_trainer_analysis_v1_jockeys__jockey_id__analysis_trainers_get",
  },
  {
    method: "GET",
    path: "/v1/jockeys/{jockey_id}/results",
    operationId: "jockey_results_v1_jockeys__jockey_id__results_get",
  },
  { method: "GET", path: "/v1/north-america/meets", operationId: "list_meets_v1_north_america_meets_get" },
  {
    method: "GET",
    path: "/v1/north-america/meets/{meet_id}/entries",
    operationId: "meet_entries_v1_north_america_meets__meet_id__entries_get",
  },
  {
    method: "GET",
    path: "/v1/north-america/meets/{meet_id}/results",
    operationId: "meet_results_v1_north_america_meets__meet_id__results_get",
  },
  { method: "GET", path: "/v1/owners/search", operationId: "search_owners_v1_owners_search_get" },
  {
    method: "GET",
    path: "/v1/owners/{owner_id}/analysis/courses",
    operationId: "owner_course_analysis_v1_owners__owner_id__analysis_courses_get",
  },
  {
    method: "GET",
    path: "/v1/owners/{owner_id}/analysis/distances",
    operationId: "owner_distance_analysis_v1_owners__owner_id__analysis_distances_get",
  },
  {
    method: "GET",
    path: "/v1/owners/{owner_id}/analysis/jockeys",
    operationId: "owner_jockey_analysis_v1_owners__owner_id__analysis_jockeys_get",
  },
  {
    method: "GET",
    path: "/v1/owners/{owner_id}/analysis/trainers",
    operationId: "owner_trainer_analysis_v1_owners__owner_id__analysis_trainers_get",
  },
  {
    method: "GET",
    path: "/v1/owners/{owner_id}/results",
    operationId: "owner_results_v1_owners__owner_id__results_get",
  },
  { method: "GET", path: "/v1/racecards/basic", operationId: "list_racecards_basic_v1_racecards_basic_get" },
  {
    method: "GET",
    path: "/v1/racecards/big-races",
    operationId: "list_racecards_big_races_v1_racecards_big_races_get",
  },
  { method: "GET", path: "/v1/racecards/free", operationId: "list_racecards_free_v1_racecards_free_get" },
  { method: "GET", path: "/v1/racecards/pro", operationId: "list_racecards_pro_v1_racecards_pro_get" },
  {
    method: "GET",
    path: "/v1/racecards/standard",
    operationId: "list_racecards_standard_v1_racecards_standard_get",
  },
  {
    method: "GET",
    path: "/v1/racecards/summaries",
    operationId: "list_racecard_summaries_v1_racecards_summaries_get",
  },
  {
    method: "GET",
    path: "/v1/racecards/{horse_id}/results",
    operationId: "list_racecard_horse_results_v1_racecards__horse_id__results_get",
  },
  {
    method: "GET",
    path: "/v1/racecards/{race_id}/pro",
    operationId: "race_pro_v1_racecards__race_id__pro_get",
  },
  {
    method: "GET",
    path: "/v1/racecards/{race_id}/standard",
    operationId: "race_standard_v1_racecards__race_id__standard_get",
  },
  { method: "GET", path: "/v1/results", operationId: "list_results_v1_results_get" },
  { method: "GET", path: "/v1/results/today", operationId: "list_todays_results_v1_results_today_get" },
  { method: "GET", path: "/v1/results/{race_id}", operationId: "result_v1_results__race_id__get" },
  { method: "GET", path: "/v1/sires/search", operationId: "search_sires_v1_sires_search_get" },
  {
    method: "GET",
    path: "/v1/sires/{sire_id}/analysis/classes",
    operationId: "sire_class_analysis_v1_sires__sire_id__analysis_classes_get",
  },
  {
    method: "GET",
    path: "/v1/sires/{sire_id}/analysis/distances",
    operationId: "sire_distance_analysis_v1_sires__sire_id__analysis_distances_get",
  },
  {
    method: "GET",
    path: "/v1/sires/{sire_id}/results",
    operationId: "sire_results_v1_sires__sire_id__results_get",
  },
  { method: "GET", path: "/v1/trainers/search", operationId: "search_trainers_v1_trainers_search_get" },
  {
    method: "GET",
    path: "/v1/trainers/{trainer_id}/analysis/courses",
    operationId: "trainer_course_analysis_v1_trainers__trainer_id__analysis_courses_get",
  },
  {
    method: "GET",
    path: "/v1/trainers/{trainer_id}/analysis/distances",
    operationId: "trainer_distance_analysis_v1_trainers__trainer_id__analysis_distances_get",
  },
  {
    method: "GET",
    path: "/v1/trainers/{trainer_id}/analysis/horse-age",
    operationId: "trainer_horse_age_analysis_v1_trainers__trainer_id__analysis_horse_age_get",
  },
  {
    method: "GET",
    path: "/v1/trainers/{trainer_id}/analysis/jockeys",
    operationId: "trainer_jockey_analysis_v1_trainers__trainer_id__analysis_jockeys_get",
  },
  {
    method: "GET",
    path: "/v1/trainers/{trainer_id}/analysis/owners",
    operationId: "trainer_owner_analysis_v1_trainers__trainer_id__analysis_owners_get",
  },
  {
    method: "GET",
    path: "/v1/trainers/{trainer_id}/results",
    operationId: "trainer_results_v1_trainers__trainer_id__results_get",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Scalar accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Query-string bag: scalars and repeated (array) parameters. */
export type QueryRecord = Record<string, QueryValue | readonly string[]>;

/** Arbitrary JSON value decoded from a response body. */
export type Json = string | number | boolean | null | Json[] | { [key: string]: Json };

/** A course entry returned by `GET /v1/courses`. */
export interface Course {
  readonly id: string;
  readonly course: string;
  readonly region_code: string;
  readonly region: string;
}

/** Paginated course listing. */
export interface CoursesPage {
  readonly courses: readonly Course[];
  readonly total: number;
}

/** A racing region (`GET /v1/courses/regions`). */
export interface Region {
  readonly region: string;
  readonly region_code: string;
}

/** Generic name-search envelope used by every `/search` endpoint. */
export interface SearchResults<T> {
  readonly search_results: readonly T[];
}

/** A dam search hit. */
export interface Dam {
  readonly id: string;
  readonly dam?: string;
}

/** A damsire search hit. */
export interface Damsire {
  readonly id: string;
  readonly damsire?: string;
}

/** A horse search hit. */
export interface Horse {
  readonly id: string;
  readonly horse?: string;
  readonly sire?: string;
  readonly sire_id?: string;
  readonly dam?: string;
  readonly dam_id?: string;
  readonly damsire?: string;
  readonly damsire_id?: string;
}

/** A jockey search hit. */
export interface Jockey {
  readonly id: string;
  readonly jockey?: string;
}

/** A trainer search hit. */
export interface Trainer {
  readonly id: string;
  readonly trainer?: string;
}

/** An owner search hit. */
export interface Owner {
  readonly id: string;
  readonly owner?: string;
}

/** A sire search hit. */
export interface Sire {
  readonly id: string;
  readonly sire?: string;
}

/** Aggregated analysis payload shared by every `/analysis/*` endpoint. */
export interface AnalysisResponse {
  readonly id: string;
  readonly query: readonly (readonly Json[])[];
  readonly [key: string]: unknown;
}

/** Paginated results envelope. */
export interface ResultsPage {
  readonly total: number;
  readonly limit: number;
  readonly skip: number;
  readonly query: readonly (readonly Json[])[];
  readonly results?: readonly Json[];
}

/** Racecard envelope returned by the racecard listing endpoints. */
export interface RacecardsResponse {
  readonly query: readonly (readonly Json[])[];
  readonly racecards: readonly Json[];
}

/** One racecard summary row. */
export interface RacecardSummary {
  readonly date: string;
  readonly region: string;
  readonly course_id: string;
  readonly course: string;
  readonly race_id: string;
  readonly race_name: string;
  readonly race_class: string;
  readonly off_time: string;
  readonly big_race?: boolean;
}

/** Racecard summaries envelope. */
export interface RacecardsSummaryResponse {
  readonly query: readonly (readonly Json[])[];
  readonly racecard_summaries: readonly RacecardSummary[];
}

/** A single race result (`GET /v1/results/{race_id}`). */
export interface RaceResult {
  readonly race_id: string;
  readonly date: string;
  readonly region: string;
  readonly course: string;
  readonly course_id: string;
  readonly off: string;
  readonly race_name: string;
  readonly type: string;
  readonly going: string;
  readonly runners: readonly Json[];
  readonly [key: string]: unknown;
}

/** Meets envelope for North American racing. */
export interface MeetsResponse {
  readonly limit: number;
  readonly skip: number;
  readonly query: readonly (readonly Json[])[];
  readonly meets?: readonly Json[];
}

/** Credentials resolved by a refresh callback. */
export interface Credentials {
  readonly username: string;
  readonly password: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the OpenAPI server `https://api.theracingapi.com/`. */
  baseUrl?: string;
  /** HTTP Basic username (The Racing API "Username" key). */
  username?: string;
  /** HTTP Basic password (The Racing API "Password" key). */
  password?: string;
  /**
   * Optional credential refresh hook (OAuth-style). Concurrent requests share a
   * single in-flight refresh, so a token race can never fire it twice.
   */
  refreshCredentials?: () => Promise<Credentials | null>;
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
  readonly signal?: AbortSignal;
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

/** Date-range filter shared by result and analysis queries. */
export interface DateRangeQuery {
  readonly start_date?: string;
  readonly end_date?: string;
}

/** Race filter shared by every `/analysis/*` endpoint. */
export interface AnalysisQuery extends DateRangeQuery {
  readonly region?: readonly string[];
  readonly course?: readonly string[];
  readonly type?: readonly string[];
  readonly going?: readonly string[];
  readonly race_class?: readonly string[];
  readonly min_distance_y?: number;
  readonly max_distance_y?: number;
  readonly age_band?: readonly string[];
  readonly sex_restriction?: readonly string[];
}

/** Pagination parameters. */
export interface PageQuery {
  readonly limit?: number;
  readonly skip?: number;
}

/** Analysis plus pagination, used by the results endpoints. */
export interface ResultsQuery extends AnalysisQuery, PageQuery {}

/** Racecard listing filter (day-based endpoints). */
export interface RacecardQuery {
  readonly day?: string;
  readonly region_codes?: readonly string[];
  readonly course_ids?: readonly string[];
}

/** Racecard listing filter (date-based endpoints). */
export interface RacecardDateQuery {
  readonly date?: string;
  readonly region_codes?: readonly string[];
  readonly course_ids?: readonly string[];
}

/** Big-races filter. */
export interface BigRacesQuery extends DateRangeQuery {
  readonly region_codes?: readonly string[];
  readonly course_ids?: readonly string[];
}

/** Courses listing filter. */
export interface CoursesQuery {
  readonly region_codes?: readonly string[];
}

/** Name search filter. */
export interface NameQuery {
  readonly name: string;
}

/** Today's results filter. */
export interface TodayResultsQuery extends PageQuery {
  readonly region?: readonly string[];
}

/** North American meets filter. */
export interface MeetsQuery extends DateRangeQuery, PageQuery {}

const DEFAULT_BASE_URL = "https://api.theracingapi.com/";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function basicAuth(username: string, password: string): string {
  const bytes = new TextEncoder().encode(`${username}:${password}`);
  let binary = "";
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return `Basic ${btoa(binary)}`;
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
    return JSON.parse(text) as unknown;
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

function appendParam(url: URL, key: string, value: QueryValue | readonly string[]): void {
  if (isForbiddenKey(key)) {
    return;
  }
  if (value === undefined || value === null || value === "") {
    return;
  }
  if (typeof value === "string") {
    url.searchParams.append(key, value);
    return;
  }
  if (typeof value === "object") {
    for (const item of value) {
      url.searchParams.append(key, item);
    }
    return;
  }
  url.searchParams.set(key, String(value));
}

/** Normalize a typed query object into a {@link QueryRecord} without losing keys. */
function toQueryRecord(query: object): QueryRecord {
  const record: QueryRecord = {};
  for (const key of Object.keys(query)) {
    if (isForbiddenKey(key)) {
      continue;
    }
    const value: unknown = (query as Record<string, unknown>)[key];
    if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
      record[key] = value;
    } else if (Array.isArray(value)) {
      record[key] = value.filter((item): item is string => typeof item === "string");
    }
  }
  return record;
}

/**
 * Typed client for The Racing API.
 *
 * @example
 * const client = new OrchidClient({ username, password });
 * const page = await client.listCourses();
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly origin: string;
  private readonly username: string | undefined;
  private readonly password: string | undefined;
  private readonly refreshCredentials: (() => Promise<Credentials | null>) | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;
  private authInFlight: Promise<string | null> | null = null;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.origin = new URL(this.baseUrl).origin;
    if (options.username !== undefined) {
      assertSafeHeader("Authorization", options.username);
    }
    if (options.password !== undefined) {
      assertSafeHeader("Authorization", options.password);
    }
    this.username = options.username;
    this.password = options.password;
    this.refreshCredentials = options.refreshCredentials;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** The only origin this client is permitted to contact (SSRF lock). */
  get allowedOrigin(): string {
    return this.origin;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query: QueryRecord = {}): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    assertSameOrigin(url, this.origin);
    for (const [key, value] of Object.entries(query)) {
      appendParam(url, key, value);
    }
    return url;
  }

  /** `GET /v1/courses` — list courses (FREE PLAN). */
  listCourses(query: CoursesQuery = {}, options: RequestOptions = {}): Promise<CoursesPage> {
    return this.request<CoursesPage>("GET", "/v1/courses", {}, query, options);
  }

  /** `GET /v1/courses/regions` — list regions (FREE PLAN). */
  listRegions(options: RequestOptions = {}): Promise<readonly Region[]> {
    return this.request<readonly Region[]>("GET", "/v1/courses/regions", {}, {}, options);
  }

  /** `GET /v1/dams/search` — search dams by name (STANDARD PLAN). */
  searchDams(query: NameQuery, options: RequestOptions = {}): Promise<SearchResults<Dam>> {
    return this.request<SearchResults<Dam>>("GET", "/v1/dams/search", {}, query, options);
  }

  /** `GET /v1/dams/{dam_id}/analysis/classes` — offspring class statistics for a dam. */
  damClassAnalysis(damId: string, query: AnalysisQuery = {}, options: RequestOptions = {}): Promise<AnalysisResponse> {
    return this.request<AnalysisResponse>(
      "GET",
      "/v1/dams/{dam_id}/analysis/classes",
      { dam_id: damId },
      query,
      options
    );
  }

  /** `GET /v1/dams/{dam_id}/analysis/distances` — offspring distance statistics for a dam. */
  damDistanceAnalysis(
    damId: string,
    query: AnalysisQuery = {},
    options: RequestOptions = {}
  ): Promise<AnalysisResponse> {
    return this.request<AnalysisResponse>(
      "GET",
      "/v1/dams/{dam_id}/analysis/distances",
      { dam_id: damId },
      query,
      options
    );
  }

  /** `GET /v1/dams/{dam_id}/results` — historic results for dam offspring (PRO PLAN). */
  damResults(damId: string, query: ResultsQuery = {}, options: RequestOptions = {}): Promise<ResultsPage> {
    return this.request<ResultsPage>("GET", "/v1/dams/{dam_id}/results", { dam_id: damId }, query, options);
  }

  /** `GET /v1/damsires/search` — search damsires by name (STANDARD PLAN). */
  searchDamsires(query: NameQuery, options: RequestOptions = {}): Promise<SearchResults<Damsire>> {
    return this.request<SearchResults<Damsire>>("GET", "/v1/damsires/search", {}, query, options);
  }

  /** `GET /v1/damsires/{damsire_id}/analysis/classes` — grandoffspring class statistics. */
  damsireClassAnalysis(
    damsireId: string,
    query: AnalysisQuery = {},
    options: RequestOptions = {}
  ): Promise<AnalysisResponse> {
    return this.request<AnalysisResponse>(
      "GET",
      "/v1/damsires/{damsire_id}/analysis/classes",
      { damsire_id: damsireId },
      query,
      options
    );
  }

  /** `GET /v1/damsires/{damsire_id}/analysis/distances` — grandoffspring distance statistics. */
  damsireDistanceAnalysis(
    damsireId: string,
    query: AnalysisQuery = {},
    options: RequestOptions = {}
  ): Promise<AnalysisResponse> {
    return this.request<AnalysisResponse>(
      "GET",
      "/v1/damsires/{damsire_id}/analysis/distances",
      { damsire_id: damsireId },
      query,
      options
    );
  }

  /** `GET /v1/damsires/{damsire_id}/results` — grandoffspring results (PRO PLAN). */
  damsireResults(
    damsireId: string,
    query: ResultsQuery = {},
    options: RequestOptions = {}
  ): Promise<ResultsPage> {
    return this.request<ResultsPage>(
      "GET",
      "/v1/damsires/{damsire_id}/results",
      { damsire_id: damsireId },
      query,
      options
    );
  }

  /** `GET /v1/horses/search` — search horses by name (STANDARD PLAN). */
  searchHorses(query: NameQuery, options: RequestOptions = {}): Promise<SearchResults<Horse>> {
    return this.request<SearchResults<Horse>>("GET", "/v1/horses/search", {}, query, options);
  }

  /** `GET /v1/horses/{horse_id}/analysis/distance-times` — distance statistics with times and going. */
  horseDistanceTimeAnalysis(
    horseId: string,
    query: AnalysisQuery = {},
    options: RequestOptions = {}
  ): Promise<AnalysisResponse> {
    return this.request<AnalysisResponse>(
      "GET",
      "/v1/horses/{horse_id}/analysis/distance-times",
      { horse_id: horseId },
      query,
      options
    );
  }

  /** `GET /v1/horses/{horse_id}/results` — full historic results for a horse (PRO PLAN). */
  horseResults(horseId: string, query: ResultsQuery = {}, options: RequestOptions = {}): Promise<ResultsPage> {
    return this.request<ResultsPage>("GET", "/v1/horses/{horse_id}/results", { horse_id: horseId }, query, options);
  }

  /** `GET /v1/jockeys/search` — search jockeys by name (STANDARD PLAN). */
  searchJockeys(query: NameQuery, options: RequestOptions = {}): Promise<SearchResults<Jockey>> {
    return this.request<SearchResults<Jockey>>("GET", "/v1/jockeys/search", {}, query, options);
  }

  /** `GET /v1/jockeys/{jockey_id}/analysis/courses` — course statistics for a jockey. */
  jockeyCourseAnalysis(
    jockeyId: string,
    query: AnalysisQuery = {},
    options: RequestOptions = {}
  ): Promise<AnalysisResponse> {
    return this.request<AnalysisResponse>(
      "GET",
      "/v1/jockeys/{jockey_id}/analysis/courses",
      { jockey_id: jockeyId },
      query,
      options
    );
  }

  /** `GET /v1/jockeys/{jockey_id}/analysis/distances` — distance statistics for a jockey. */
  jockeyDistanceAnalysis(
    jockeyId: string,
    query: AnalysisQuery = {},
    options: RequestOptions = {}
  ): Promise<AnalysisResponse> {
    return this.request<AnalysisResponse>(
      "GET",
      "/v1/jockeys/{jockey_id}/analysis/distances",
      { jockey_id: jockeyId },
      query,
      options
    );
  }

  /** `GET /v1/jockeys/{jockey_id}/analysis/owners` — owner statistics for a jockey. */
  jockeyOwnerAnalysis(
    jockeyId: string,
    query: AnalysisQuery = {},
    options: RequestOptions = {}
  ): Promise<AnalysisResponse> {
    return this.request<AnalysisResponse>(
      "GET",
      "/v1/jockeys/{jockey_id}/analysis/owners",
      { jockey_id: jockeyId },
      query,
      options
    );
  }

  /** `GET /v1/jockeys/{jockey_id}/analysis/trainers` — trainer statistics for a jockey. */
  jockeyTrainerAnalysis(
    jockeyId: string,
    query: AnalysisQuery = {},
    options: RequestOptions = {}
  ): Promise<AnalysisResponse> {
    return this.request<AnalysisResponse>(
      "GET",
      "/v1/jockeys/{jockey_id}/analysis/trainers",
      { jockey_id: jockeyId },
      query,
      options
    );
  }

  /** `GET /v1/jockeys/{jockey_id}/results` — full historic results for a jockey (PRO PLAN). */
  jockeyResults(jockeyId: string, query: ResultsQuery = {}, options: RequestOptions = {}): Promise<ResultsPage> {
    return this.request<ResultsPage>("GET", "/v1/jockeys/{jockey_id}/results", { jockey_id: jockeyId }, query, options);
  }

  /** `GET /v1/north-america/meets` — North American race meets (STANDARD PLAN). */
  listMeets(query: MeetsQuery = {}, options: RequestOptions = {}): Promise<MeetsResponse> {
    return this.request<MeetsResponse>("GET", "/v1/north-america/meets", {}, query, options);
  }

  /** `GET /v1/north-america/meets/{meet_id}/entries` — entries for a meet. */
  meetEntries(meetId: string, options: RequestOptions = {}): Promise<Json> {
    return this.request<Json>("GET", "/v1/north-america/meets/{meet_id}/entries", { meet_id: meetId }, {}, options);
  }

  /** `GET /v1/north-america/meets/{meet_id}/results` — results for a meet. */
  meetResults(meetId: string, options: RequestOptions = {}): Promise<Json> {
    return this.request<Json>("GET", "/v1/north-america/meets/{meet_id}/results", { meet_id: meetId }, {}, options);
  }

  /** `GET /v1/owners/search` — search owners by name (STANDARD PLAN). */
  searchOwners(query: NameQuery, options: RequestOptions = {}): Promise<SearchResults<Owner>> {
    return this.request<SearchResults<Owner>>("GET", "/v1/owners/search", {}, query, options);
  }

  /** `GET /v1/owners/{owner_id}/analysis/courses` — course statistics for an owner. */
  ownerCourseAnalysis(
    ownerId: string,
    query: AnalysisQuery = {},
    options: RequestOptions = {}
  ): Promise<AnalysisResponse> {
    return this.request<AnalysisResponse>(
      "GET",
      "/v1/owners/{owner_id}/analysis/courses",
      { owner_id: ownerId },
      query,
      options
    );
  }

  /** `GET /v1/owners/{owner_id}/analysis/distances` — distance statistics for an owner. */
  ownerDistanceAnalysis(
    ownerId: string,
    query: AnalysisQuery = {},
    options: RequestOptions = {}
  ): Promise<AnalysisResponse> {
    return this.request<AnalysisResponse>(
      "GET",
      "/v1/owners/{owner_id}/analysis/distances",
      { owner_id: ownerId },
      query,
      options
    );
  }

  /** `GET /v1/owners/{owner_id}/analysis/jockeys` — jockey statistics for an owner. */
  ownerJockeyAnalysis(
    ownerId: string,
    query: AnalysisQuery = {},
    options: RequestOptions = {}
  ): Promise<AnalysisResponse> {
    return this.request<AnalysisResponse>(
      "GET",
      "/v1/owners/{owner_id}/analysis/jockeys",
      { owner_id: ownerId },
      query,
      options
    );
  }

  /** `GET /v1/owners/{owner_id}/analysis/trainers` — trainer statistics for an owner. */
  ownerTrainerAnalysis(
    ownerId: string,
    query: AnalysisQuery = {},
    options: RequestOptions = {}
  ): Promise<AnalysisResponse> {
    return this.request<AnalysisResponse>(
      "GET",
      "/v1/owners/{owner_id}/analysis/trainers",
      { owner_id: ownerId },
      query,
      options
    );
  }

  /** `GET /v1/owners/{owner_id}/results` — full historic results for an owner (PRO PLAN). */
  ownerResults(ownerId: string, query: ResultsQuery = {}, options: RequestOptions = {}): Promise<ResultsPage> {
    return this.request<ResultsPage>("GET", "/v1/owners/{owner_id}/results", { owner_id: ownerId }, query, options);
  }

  /** `GET /v1/racecards/basic` — today/tomorrow advanced racecards (BASIC PLAN). */
  listRacecardsBasic(query: RacecardQuery = {}, options: RequestOptions = {}): Promise<RacecardsResponse> {
    return this.request<RacecardsResponse>("GET", "/v1/racecards/basic", {}, query, options);
  }

  /** `GET /v1/racecards/big-races` — future big-race racecards (STANDARD PLAN). */
  listRacecardsBigRaces(query: BigRacesQuery = {}, options: RequestOptions = {}): Promise<RacecardsResponse> {
    return this.request<RacecardsResponse>("GET", "/v1/racecards/big-races", {}, query, options);
  }

  /** `GET /v1/racecards/free` — today/tomorrow basic racecards (FREE PLAN). */
  listRacecardsFree(query: RacecardQuery = {}, options: RequestOptions = {}): Promise<RacecardsResponse> {
    return this.request<RacecardsResponse>("GET", "/v1/racecards/free", {}, query, options);
  }

  /** `GET /v1/racecards/pro` — past and future advanced racecards (PRO PLAN). */
  listRacecardsPro(query: RacecardDateQuery = {}, options: RequestOptions = {}): Promise<RacecardsResponse> {
    return this.request<RacecardsResponse>("GET", "/v1/racecards/pro", {}, query, options);
  }

  /** `GET /v1/racecards/standard` — today/tomorrow advanced racecards (STANDARD PLAN). */
  listRacecardsStandard(query: RacecardQuery = {}, options: RequestOptions = {}): Promise<RacecardsResponse> {
    return this.request<RacecardsResponse>("GET", "/v1/racecards/standard", {}, query, options);
  }

  /** `GET /v1/racecards/summaries` — racecard summaries for a date (BASIC PLAN). */
  listRacecardSummaries(
    query: RacecardDateQuery = {},
    options: RequestOptions = {}
  ): Promise<RacecardsSummaryResponse> {
    return this.request<RacecardsSummaryResponse>("GET", "/v1/racecards/summaries", {}, query, options);
  }

  /** `GET /v1/racecards/{horse_id}/results` — historic results for a racecard horse (BASIC PLAN). */
  racecardHorseResults(
    horseId: string,
    query: ResultsQuery = {},
    options: RequestOptions = {}
  ): Promise<ResultsPage> {
    return this.request<ResultsPage>(
      "GET",
      "/v1/racecards/{horse_id}/results",
      { horse_id: horseId },
      query,
      options
    );
  }

  /** `GET /v1/racecards/{race_id}/pro` — any past or future race (PRO PLAN). */
  racePro(raceId: string, options: RequestOptions = {}): Promise<Json> {
    return this.request<Json>("GET", "/v1/racecards/{race_id}/pro", { race_id: raceId }, {}, options);
  }

  /** `GET /v1/racecards/{race_id}/standard` — a today/tomorrow or big race (STANDARD PLAN). */
  raceStandard(raceId: string, options: RequestOptions = {}): Promise<Json> {
    return this.request<Json>("GET", "/v1/racecards/{race_id}/standard", { race_id: raceId }, {}, options);
  }

  /** `GET /v1/results` — all historic results (STANDARD PLAN). */
  listResults(query: ResultsQuery = {}, options: RequestOptions = {}): Promise<ResultsPage> {
    return this.request<ResultsPage>("GET", "/v1/results", {}, query, options);
  }

  /** `GET /v1/results/today` — today's results (BASIC PLAN). */
  listTodaysResults(query: TodayResultsQuery = {}, options: RequestOptions = {}): Promise<ResultsPage> {
    return this.request<ResultsPage>("GET", "/v1/results/today", {}, query, options);
  }

  /** `GET /v1/results/{race_id}` — a single result by race id (STANDARD PLAN). */
  getResult(raceId: string, options: RequestOptions = {}): Promise<RaceResult> {
    return this.request<RaceResult>("GET", "/v1/results/{race_id}", { race_id: raceId }, {}, options);
  }

  /** `GET /v1/sires/search` — search sires by name (STANDARD PLAN). */
  searchSires(query: NameQuery, options: RequestOptions = {}): Promise<SearchResults<Sire>> {
    return this.request<SearchResults<Sire>>("GET", "/v1/sires/search", {}, query, options);
  }

  /** `GET /v1/sires/{sire_id}/analysis/classes` — offspring class statistics for a sire. */
  sireClassAnalysis(
    sireId: string,
    query: AnalysisQuery = {},
    options: RequestOptions = {}
  ): Promise<AnalysisResponse> {
    return this.request<AnalysisResponse>(
      "GET",
      "/v1/sires/{sire_id}/analysis/classes",
      { sire_id: sireId },
      query,
      options
    );
  }

  /** `GET /v1/sires/{sire_id}/analysis/distances` — offspring distance statistics for a sire. */
  sireDistanceAnalysis(
    sireId: string,
    query: AnalysisQuery = {},
    options: RequestOptions = {}
  ): Promise<AnalysisResponse> {
    return this.request<AnalysisResponse>(
      "GET",
      "/v1/sires/{sire_id}/analysis/distances",
      { sire_id: sireId },
      query,
      options
    );
  }

  /** `GET /v1/sires/{sire_id}/results` — offspring results for a sire (PRO PLAN). */
  sireResults(sireId: string, query: ResultsQuery = {}, options: RequestOptions = {}): Promise<ResultsPage> {
    return this.request<ResultsPage>("GET", "/v1/sires/{sire_id}/results", { sire_id: sireId }, query, options);
  }

  /** `GET /v1/trainers/search` — search trainers by name (STANDARD PLAN). */
  searchTrainers(query: NameQuery, options: RequestOptions = {}): Promise<SearchResults<Trainer>> {
    return this.request<SearchResults<Trainer>>("GET", "/v1/trainers/search", {}, query, options);
  }

  /** `GET /v1/trainers/{trainer_id}/analysis/courses` — course statistics for a trainer. */
  trainerCourseAnalysis(
    trainerId: string,
    query: AnalysisQuery = {},
    options: RequestOptions = {}
  ): Promise<AnalysisResponse> {
    return this.request<AnalysisResponse>(
      "GET",
      "/v1/trainers/{trainer_id}/analysis/courses",
      { trainer_id: trainerId },
      query,
      options
    );
  }

  /** `GET /v1/trainers/{trainer_id}/analysis/distances` — distance statistics for a trainer. */
  trainerDistanceAnalysis(
    trainerId: string,
    query: AnalysisQuery = {},
    options: RequestOptions = {}
  ): Promise<AnalysisResponse> {
    return this.request<AnalysisResponse>(
      "GET",
      "/v1/trainers/{trainer_id}/analysis/distances",
      { trainer_id: trainerId },
      query,
      options
    );
  }

  /** `GET /v1/trainers/{trainer_id}/analysis/horse-age` — horse age statistics for a trainer. */
  trainerHorseAgeAnalysis(
    trainerId: string,
    query: AnalysisQuery = {},
    options: RequestOptions = {}
  ): Promise<AnalysisResponse> {
    return this.request<AnalysisResponse>(
      "GET",
      "/v1/trainers/{trainer_id}/analysis/horse-age",
      { trainer_id: trainerId },
      query,
      options
    );
  }

  /** `GET /v1/trainers/{trainer_id}/analysis/jockeys` — jockey statistics for a trainer. */
  trainerJockeyAnalysis(
    trainerId: string,
    query: AnalysisQuery = {},
    options: RequestOptions = {}
  ): Promise<AnalysisResponse> {
    return this.request<AnalysisResponse>(
      "GET",
      "/v1/trainers/{trainer_id}/analysis/jockeys",
      { trainer_id: trainerId },
      query,
      options
    );
  }

  /** `GET /v1/trainers/{trainer_id}/analysis/owners` — owner statistics for a trainer. */
  trainerOwnerAnalysis(
    trainerId: string,
    query: AnalysisQuery = {},
    options: RequestOptions = {}
  ): Promise<AnalysisResponse> {
    return this.request<AnalysisResponse>(
      "GET",
      "/v1/trainers/{trainer_id}/analysis/owners",
      { trainer_id: trainerId },
      query,
      options
    );
  }

  /** `GET /v1/trainers/{trainer_id}/results` — full historic results for a trainer (PRO PLAN). */
  trainerResults(
    trainerId: string,
    query: ResultsQuery = {},
    options: RequestOptions = {}
  ): Promise<ResultsPage> {
    return this.request<ResultsPage>(
      "GET",
      "/v1/trainers/{trainer_id}/results",
      { trainer_id: trainerId },
      query,
      options
    );
  }

  private resolvePath(template: string, params: Record<string, string>): string {
    const resolved = template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = params[key];
      if (value === undefined) {
        throw new Error(`Missing path parameter: ${key}`);
      }
      return encodePathSegment(value);
    });
    for (const segment of resolved.split("/")) {
      if (segment === ".." || segment === ".") {
        throw new Error("Path traversal detected");
      }
    }
    return resolved;
  }

  /** Redact configured credentials from any text that may surface in an error. */
  private redact(text: string): string {
    const secrets: string[] = [];
    if (this.password !== undefined) {
      secrets.push(this.password);
    }
    if (this.username !== undefined) {
      secrets.push(this.username);
    }
    return redactSecrets(text, secrets);
  }

  private async deriveAuthorization(): Promise<string | null> {
    if (this.refreshCredentials !== undefined) {
      const fresh = await this.refreshCredentials();
      if (fresh === null) {
        return null;
      }
      assertSafeHeader("Authorization", fresh.username);
      assertSafeHeader("Authorization", fresh.password);
      return basicAuth(fresh.username, fresh.password);
    }
    const username = this.username;
    const password = this.password;
    if (username === undefined || password === undefined) {
      return null;
    }
    return basicAuth(username, password);
  }

  /** Single-flight credential resolution: concurrent calls share one derivation. */
  private async resolveAuthorization(): Promise<string | null> {
    if (this.authInFlight === null) {
      const inFlight = this.deriveAuthorization();
      this.authInFlight = inFlight;
      try {
        return await inFlight;
      } finally {
        if (this.authInFlight === inFlight) {
          this.authInFlight = null;
        }
      }
    }
    return this.authInFlight;
  }

  private async request<T>(
    method: string,
    template: string,
    pathParams: Record<string, string>,
    query: object,
    options: RequestOptions
  ): Promise<T> {
    const path = this.resolvePath(template, pathParams);
    const record = toQueryRecord(query);
    const filtered: QueryRecord = {};
    for (const [key, value] of Object.entries(record)) {
      if (key in pathParams || isForbiddenKey(key)) {
        continue;
      }
      filtered[key] = value;
    }
    const url = this.buildUrl(path, filtered);
    const authorization = await this.resolveAuthorization();
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          const headerName = assertSafeHeader(key, key);
          headers.set(headerName, assertSafeHeader(key, value));
        }
        if (authorization !== null) {
          headers.set("Authorization", authorization);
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
        throw new ApiError(this.redact(`HTTP ${response.status} for ${method} ${path}`), response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = error;
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        if (error instanceof Error) {
          throw new Error(this.redact(error.message));
        }
        throw error;
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw new Error(this.redact(lastError.message));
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
