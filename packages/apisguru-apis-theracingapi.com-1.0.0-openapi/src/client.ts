/**
 * Zero-dependency TypeScript SDK for The Racing API
 * (`apisguru-apis-theracingapi.com-1.0.0-openapi`).
 *
 * Only Web Standards are used at runtime: `fetch`, `URL`, `Headers` and
 * `AbortController`. Authentication is HTTP Basic, as described by the
 * OpenAPI document's `HTTPBasic` security scheme.
 *
 * Bundle optimisation: the 51 operations live in one compact path table plus
 * their short operation names; each OpenAPI `operationId` is reconstructed
 * exactly (`<name>_<path>_get`) instead of being embedded as a long literal.
 */

import { assertSafeHeader, assertSameOrigin, encodePathSegment, isForbiddenKey, redactSecrets } from "./security";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const METHOD = "GET";

/** Every path defined in the OpenAPI document, in document order. */
const PATHS: readonly string[] = [
  "/v1/courses",
  "/v1/courses/regions",
  "/v1/dams/search",
  "/v1/dams/{dam_id}/analysis/classes",
  "/v1/dams/{dam_id}/analysis/distances",
  "/v1/dams/{dam_id}/results",
  "/v1/damsires/search",
  "/v1/damsires/{damsire_id}/analysis/classes",
  "/v1/damsires/{damsire_id}/analysis/distances",
  "/v1/damsires/{damsire_id}/results",
  "/v1/horses/search",
  "/v1/horses/{horse_id}/analysis/distance-times",
  "/v1/horses/{horse_id}/results",
  "/v1/jockeys/search",
  "/v1/jockeys/{jockey_id}/analysis/courses",
  "/v1/jockeys/{jockey_id}/analysis/distances",
  "/v1/jockeys/{jockey_id}/analysis/owners",
  "/v1/jockeys/{jockey_id}/analysis/trainers",
  "/v1/jockeys/{jockey_id}/results",
  "/v1/north-america/meets",
  "/v1/north-america/meets/{meet_id}/entries",
  "/v1/north-america/meets/{meet_id}/results",
  "/v1/owners/search",
  "/v1/owners/{owner_id}/analysis/courses",
  "/v1/owners/{owner_id}/analysis/distances",
  "/v1/owners/{owner_id}/analysis/jockeys",
  "/v1/owners/{owner_id}/analysis/trainers",
  "/v1/owners/{owner_id}/results",
  "/v1/racecards/basic",
  "/v1/racecards/big-races",
  "/v1/racecards/free",
  "/v1/racecards/pro",
  "/v1/racecards/standard",
  "/v1/racecards/summaries",
  "/v1/racecards/{horse_id}/results",
  "/v1/racecards/{race_id}/pro",
  "/v1/racecards/{race_id}/standard",
  "/v1/results",
  "/v1/results/today",
  "/v1/results/{race_id}",
  "/v1/sires/search",
  "/v1/sires/{sire_id}/analysis/classes",
  "/v1/sires/{sire_id}/analysis/distances",
  "/v1/sires/{sire_id}/results",
  "/v1/trainers/search",
  "/v1/trainers/{trainer_id}/analysis/courses",
  "/v1/trainers/{trainer_id}/analysis/distances",
  "/v1/trainers/{trainer_id}/analysis/horse-age",
  "/v1/trainers/{trainer_id}/analysis/jockeys",
  "/v1/trainers/{trainer_id}/analysis/owners",
  "/v1/trainers/{trainer_id}/results",
];

/** Short operation names, aligned index-for-index with {@link PATHS}. */
const NAMES: readonly string[] = [
  "list_courses",
  "list_regions",
  "search_dams",
  "dam_class_analysis",
  "dam_distance_analysis",
  "dam_results",
  "search_damsires",
  "damsire_class_analysis",
  "damsire_distance_analysis",
  "damsire_results",
  "search_horses",
  "horse_distance_time_analysis",
  "horse_results",
  "search_jockeys",
  "jockey_course_analysis",
  "jockey_distance_analysis",
  "jockey_owner_analysis",
  "jockey_trainer_analysis",
  "jockey_results",
  "list_meets",
  "meet_entries",
  "meet_results",
  "search_owners",
  "owner_course_analysis",
  "owner_distance_analysis",
  "owner_jockey_analysis",
  "owner_trainer_analysis",
  "owner_results",
  "list_racecards_basic",
  "list_racecards_big_races",
  "list_racecards_free",
  "list_racecards_pro",
  "list_racecards_standard",
  "list_racecard_summaries",
  "list_racecard_horse_results",
  "race_pro",
  "race_standard",
  "list_results",
  "list_todays_results",
  "result",
  "search_sires",
  "sire_class_analysis",
  "sire_distance_analysis",
  "sire_results",
  "search_trainers",
  "trainer_course_analysis",
  "trainer_distance_analysis",
  "trainer_horse_age_analysis",
  "trainer_jockey_analysis",
  "trainer_owner_analysis",
  "trainer_results",
];

/** Rebuild the OpenAPI `operationId`: `<name>_<path with separators>_get`. */
function operationIdOf(index: number): string {
  const path = PATHS[index] as string;
  return `${NAMES[index] as string}_${path.slice(1).replace(/[^a-z0-9]+/gi, "_")}_get`;
}

/** 100% of the operations defined in the OpenAPI document (51 GET operations). */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = PATHS.map((path, index) => ({
  method: METHOD,
  path,
  operationId: operationIdOf(index),
}));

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
const RETRYABLE_STATUS: readonly number[] = [429, 502, 503, 504];
const PATH_PARAM = /\{(\w+)\}/;

function basicAuth(username: string, password: string): string {
  const bytes = new TextEncoder().encode(`${username}:${password}`);
  return `Basic ${btoa(String.fromCharCode(...bytes))}`;
}

/** True when a signal was supplied and has already been aborted. */
function isAborted(signal: AbortSignal | undefined): boolean {
  return signal !== undefined && signal.aborted;
}

/** Abort-aware backoff sleep: a caller abort cancels the wait immediately. */
function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (isAborted(signal)) {
      reject(new Error("The operation was aborted"));
      return;
    }
    const onAbort = (): void => {
      clearTimeout(timer);
      reject(new Error("The operation was aborted"));
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

/**
 * Parse a JSON body. Empty payloads decode to `null` on success (an empty 204
 * still yields a JSON-serialisable value for MCP text content) and to
 * `undefined` on failure; truncated JSON is an error on success.
 */
function parseBody(text: string, ok: boolean, status: number): unknown {
  if (text.trim().length === 0) {
    return ok ? null : undefined;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", status, text);
    }
    return text;
  }
}

/** `Retry-After` in milliseconds: delta-seconds or an HTTP date (chaos: jitter/negative). */
export function retryAfterMs(value: string | null): number | null {
  if (value === null) {
    return null;
  }
  const trimmed = value.trim();
  if (trimmed.length === 0) {
    return null;
  }
  const seconds = Number(trimmed);
  if (Number.isFinite(seconds)) {
    return seconds > 0 ? seconds * 1000 : null;
  }
  const date = Date.parse(trimmed);
  if (Number.isNaN(date)) {
    return null;
  }
  const delta = date - Date.now();
  return delta > 0 ? delta : null;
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
    const url = new URL(`${base}${path.startsWith("/") ? path : `/${path}`}`);
    assertSameOrigin(url, this.origin);
    for (const [key, value] of Object.entries(query)) {
      if (isForbiddenKey(key) || value === undefined || value === null || value === "") {
        continue;
      }
      if (Array.isArray(value)) {
        for (const item of value) {
          url.searchParams.append(key, item);
        }
      } else if (typeof value === "string") {
        url.searchParams.append(key, value);
      } else {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /v1/courses` — list courses (FREE PLAN). */
  listCourses(query: CoursesQuery = {}, options: RequestOptions = {}): Promise<CoursesPage> {
    return this.send<CoursesPage>(0, {}, query, options);
  }

  /** `GET /v1/courses/regions` — list regions (FREE PLAN). */
  listRegions(options: RequestOptions = {}): Promise<readonly Region[]> {
    return this.send<readonly Region[]>(1, {}, {}, options);
  }

  /** `GET /v1/dams/search` — search dams by name (STANDARD PLAN). */
  searchDams(query: NameQuery, options: RequestOptions = {}): Promise<SearchResults<Dam>> {
    return this.send<SearchResults<Dam>>(2, {}, query, options);
  }

  /** `GET /v1/dams/{dam_id}/analysis/classes` — offspring class statistics for a dam. */
  damClassAnalysis(damId: string, query: AnalysisQuery = {}, options: RequestOptions = {}): Promise<AnalysisResponse> {
    return this.one<AnalysisResponse>(3, damId, query, options);
  }

  /** `GET /v1/dams/{dam_id}/analysis/distances` — offspring distance statistics for a dam. */
  damDistanceAnalysis(
    damId: string,
    query: AnalysisQuery = {},
    options: RequestOptions = {}
  ): Promise<AnalysisResponse> {
    return this.one<AnalysisResponse>(4, damId, query, options);
  }

  /** `GET /v1/dams/{dam_id}/results` — historic results for dam offspring (PRO PLAN). */
  damResults(damId: string, query: ResultsQuery = {}, options: RequestOptions = {}): Promise<ResultsPage> {
    return this.one<ResultsPage>(5, damId, query, options);
  }

  /** `GET /v1/damsires/search` — search damsires by name (STANDARD PLAN). */
  searchDamsires(query: NameQuery, options: RequestOptions = {}): Promise<SearchResults<Damsire>> {
    return this.send<SearchResults<Damsire>>(6, {}, query, options);
  }

  /** `GET /v1/damsires/{damsire_id}/analysis/classes` — grandoffspring class statistics. */
  damsireClassAnalysis(
    damsireId: string,
    query: AnalysisQuery = {},
    options: RequestOptions = {}
  ): Promise<AnalysisResponse> {
    return this.one<AnalysisResponse>(7, damsireId, query, options);
  }

  /** `GET /v1/damsires/{damsire_id}/analysis/distances` — grandoffspring distance statistics. */
  damsireDistanceAnalysis(
    damsireId: string,
    query: AnalysisQuery = {},
    options: RequestOptions = {}
  ): Promise<AnalysisResponse> {
    return this.one<AnalysisResponse>(8, damsireId, query, options);
  }

  /** `GET /v1/damsires/{damsire_id}/results` — grandoffspring results (PRO PLAN). */
  damsireResults(
    damsireId: string,
    query: ResultsQuery = {},
    options: RequestOptions = {}
  ): Promise<ResultsPage> {
    return this.one<ResultsPage>(9, damsireId, query, options);
  }

  /** `GET /v1/horses/search` — search horses by name (STANDARD PLAN). */
  searchHorses(query: NameQuery, options: RequestOptions = {}): Promise<SearchResults<Horse>> {
    return this.send<SearchResults<Horse>>(10, {}, query, options);
  }

  /** `GET /v1/horses/{horse_id}/analysis/distance-times` — distance statistics with times and going. */
  horseDistanceTimeAnalysis(
    horseId: string,
    query: AnalysisQuery = {},
    options: RequestOptions = {}
  ): Promise<AnalysisResponse> {
    return this.one<AnalysisResponse>(11, horseId, query, options);
  }

  /** `GET /v1/horses/{horse_id}/results` — full historic results for a horse (PRO PLAN). */
  horseResults(horseId: string, query: ResultsQuery = {}, options: RequestOptions = {}): Promise<ResultsPage> {
    return this.one<ResultsPage>(12, horseId, query, options);
  }

  /** `GET /v1/jockeys/search` — search jockeys by name (STANDARD PLAN). */
  searchJockeys(query: NameQuery, options: RequestOptions = {}): Promise<SearchResults<Jockey>> {
    return this.send<SearchResults<Jockey>>(13, {}, query, options);
  }

  /** `GET /v1/jockeys/{jockey_id}/analysis/courses` — course statistics for a jockey. */
  jockeyCourseAnalysis(
    jockeyId: string,
    query: AnalysisQuery = {},
    options: RequestOptions = {}
  ): Promise<AnalysisResponse> {
    return this.one<AnalysisResponse>(14, jockeyId, query, options);
  }

  /** `GET /v1/jockeys/{jockey_id}/analysis/distances` — distance statistics for a jockey. */
  jockeyDistanceAnalysis(
    jockeyId: string,
    query: AnalysisQuery = {},
    options: RequestOptions = {}
  ): Promise<AnalysisResponse> {
    return this.one<AnalysisResponse>(15, jockeyId, query, options);
  }

  /** `GET /v1/jockeys/{jockey_id}/analysis/owners` — owner statistics for a jockey. */
  jockeyOwnerAnalysis(
    jockeyId: string,
    query: AnalysisQuery = {},
    options: RequestOptions = {}
  ): Promise<AnalysisResponse> {
    return this.one<AnalysisResponse>(16, jockeyId, query, options);
  }

  /** `GET /v1/jockeys/{jockey_id}/analysis/trainers` — trainer statistics for a jockey. */
  jockeyTrainerAnalysis(
    jockeyId: string,
    query: AnalysisQuery = {},
    options: RequestOptions = {}
  ): Promise<AnalysisResponse> {
    return this.one<AnalysisResponse>(17, jockeyId, query, options);
  }

  /** `GET /v1/jockeys/{jockey_id}/results` — full historic results for a jockey (PRO PLAN). */
  jockeyResults(jockeyId: string, query: ResultsQuery = {}, options: RequestOptions = {}): Promise<ResultsPage> {
    return this.one<ResultsPage>(18, jockeyId, query, options);
  }

  /** `GET /v1/north-america/meets` — North American race meets (STANDARD PLAN). */
  listMeets(query: MeetsQuery = {}, options: RequestOptions = {}): Promise<MeetsResponse> {
    return this.send<MeetsResponse>(19, {}, query, options);
  }

  /** `GET /v1/north-america/meets/{meet_id}/entries` — entries for a meet. */
  meetEntries(meetId: string, options: RequestOptions = {}): Promise<Json> {
    return this.one<Json>(20, meetId, {}, options);
  }

  /** `GET /v1/north-america/meets/{meet_id}/results` — results for a meet. */
  meetResults(meetId: string, options: RequestOptions = {}): Promise<Json> {
    return this.one<Json>(21, meetId, {}, options);
  }

  /** `GET /v1/owners/search` — search owners by name (STANDARD PLAN). */
  searchOwners(query: NameQuery, options: RequestOptions = {}): Promise<SearchResults<Owner>> {
    return this.send<SearchResults<Owner>>(22, {}, query, options);
  }

  /** `GET /v1/owners/{owner_id}/analysis/courses` — course statistics for an owner. */
  ownerCourseAnalysis(
    ownerId: string,
    query: AnalysisQuery = {},
    options: RequestOptions = {}
  ): Promise<AnalysisResponse> {
    return this.one<AnalysisResponse>(23, ownerId, query, options);
  }

  /** `GET /v1/owners/{owner_id}/analysis/distances` — distance statistics for an owner. */
  ownerDistanceAnalysis(
    ownerId: string,
    query: AnalysisQuery = {},
    options: RequestOptions = {}
  ): Promise<AnalysisResponse> {
    return this.one<AnalysisResponse>(24, ownerId, query, options);
  }

  /** `GET /v1/owners/{owner_id}/analysis/jockeys` — jockey statistics for an owner. */
  ownerJockeyAnalysis(
    ownerId: string,
    query: AnalysisQuery = {},
    options: RequestOptions = {}
  ): Promise<AnalysisResponse> {
    return this.one<AnalysisResponse>(25, ownerId, query, options);
  }

  /** `GET /v1/owners/{owner_id}/analysis/trainers` — trainer statistics for an owner. */
  ownerTrainerAnalysis(
    ownerId: string,
    query: AnalysisQuery = {},
    options: RequestOptions = {}
  ): Promise<AnalysisResponse> {
    return this.one<AnalysisResponse>(26, ownerId, query, options);
  }

  /** `GET /v1/owners/{owner_id}/results` — full historic results for an owner (PRO PLAN). */
  ownerResults(ownerId: string, query: ResultsQuery = {}, options: RequestOptions = {}): Promise<ResultsPage> {
    return this.one<ResultsPage>(27, ownerId, query, options);
  }

  /** `GET /v1/racecards/basic` — today/tomorrow advanced racecards (BASIC PLAN). */
  listRacecardsBasic(query: RacecardQuery = {}, options: RequestOptions = {}): Promise<RacecardsResponse> {
    return this.send<RacecardsResponse>(28, {}, query, options);
  }

  /** `GET /v1/racecards/big-races` — future big-race racecards (STANDARD PLAN). */
  listRacecardsBigRaces(query: BigRacesQuery = {}, options: RequestOptions = {}): Promise<RacecardsResponse> {
    return this.send<RacecardsResponse>(29, {}, query, options);
  }

  /** `GET /v1/racecards/free` — today/tomorrow basic racecards (FREE PLAN). */
  listRacecardsFree(query: RacecardQuery = {}, options: RequestOptions = {}): Promise<RacecardsResponse> {
    return this.send<RacecardsResponse>(30, {}, query, options);
  }

  /** `GET /v1/racecards/pro` — past and future advanced racecards (PRO PLAN). */
  listRacecardsPro(query: RacecardDateQuery = {}, options: RequestOptions = {}): Promise<RacecardsResponse> {
    return this.send<RacecardsResponse>(31, {}, query, options);
  }

  /** `GET /v1/racecards/standard` — today/tomorrow advanced racecards (STANDARD PLAN). */
  listRacecardsStandard(query: RacecardQuery = {}, options: RequestOptions = {}): Promise<RacecardsResponse> {
    return this.send<RacecardsResponse>(32, {}, query, options);
  }

  /** `GET /v1/racecards/summaries` — racecard summaries for a date (BASIC PLAN). */
  listRacecardSummaries(
    query: RacecardDateQuery = {},
    options: RequestOptions = {}
  ): Promise<RacecardsSummaryResponse> {
    return this.send<RacecardsSummaryResponse>(33, {}, query, options);
  }

  /** `GET /v1/racecards/{horse_id}/results` — historic results for a racecard horse (BASIC PLAN). */
  racecardHorseResults(
    horseId: string,
    query: ResultsQuery = {},
    options: RequestOptions = {}
  ): Promise<ResultsPage> {
    return this.one<ResultsPage>(34, horseId, query, options);
  }

  /** `GET /v1/racecards/{race_id}/pro` — any past or future race (PRO PLAN). */
  racePro(raceId: string, options: RequestOptions = {}): Promise<Json> {
    return this.one<Json>(35, raceId, {}, options);
  }

  /** `GET /v1/racecards/{race_id}/standard` — a today/tomorrow or big race (STANDARD PLAN). */
  raceStandard(raceId: string, options: RequestOptions = {}): Promise<Json> {
    return this.one<Json>(36, raceId, {}, options);
  }

  /** `GET /v1/results` — all historic results (STANDARD PLAN). */
  listResults(query: ResultsQuery = {}, options: RequestOptions = {}): Promise<ResultsPage> {
    return this.send<ResultsPage>(37, {}, query, options);
  }

  /** `GET /v1/results/today` — today's results (BASIC PLAN). */
  listTodaysResults(query: TodayResultsQuery = {}, options: RequestOptions = {}): Promise<ResultsPage> {
    return this.send<ResultsPage>(38, {}, query, options);
  }

  /** `GET /v1/results/{race_id}` — a single result by race id (STANDARD PLAN). */
  getResult(raceId: string, options: RequestOptions = {}): Promise<RaceResult> {
    return this.one<RaceResult>(39, raceId, {}, options);
  }

  /** `GET /v1/sires/search` — search sires by name (STANDARD PLAN). */
  searchSires(query: NameQuery, options: RequestOptions = {}): Promise<SearchResults<Sire>> {
    return this.send<SearchResults<Sire>>(40, {}, query, options);
  }

  /** `GET /v1/sires/{sire_id}/analysis/classes` — offspring class statistics for a sire. */
  sireClassAnalysis(
    sireId: string,
    query: AnalysisQuery = {},
    options: RequestOptions = {}
  ): Promise<AnalysisResponse> {
    return this.one<AnalysisResponse>(41, sireId, query, options);
  }

  /** `GET /v1/sires/{sire_id}/analysis/distances` — offspring distance statistics for a sire. */
  sireDistanceAnalysis(
    sireId: string,
    query: AnalysisQuery = {},
    options: RequestOptions = {}
  ): Promise<AnalysisResponse> {
    return this.one<AnalysisResponse>(42, sireId, query, options);
  }

  /** `GET /v1/sires/{sire_id}/results` — offspring results for a sire (PRO PLAN). */
  sireResults(sireId: string, query: ResultsQuery = {}, options: RequestOptions = {}): Promise<ResultsPage> {
    return this.one<ResultsPage>(43, sireId, query, options);
  }

  /** `GET /v1/trainers/search` — search trainers by name (STANDARD PLAN). */
  searchTrainers(query: NameQuery, options: RequestOptions = {}): Promise<SearchResults<Trainer>> {
    return this.send<SearchResults<Trainer>>(44, {}, query, options);
  }

  /** `GET /v1/trainers/{trainer_id}/analysis/courses` — course statistics for a trainer. */
  trainerCourseAnalysis(
    trainerId: string,
    query: AnalysisQuery = {},
    options: RequestOptions = {}
  ): Promise<AnalysisResponse> {
    return this.one<AnalysisResponse>(45, trainerId, query, options);
  }

  /** `GET /v1/trainers/{trainer_id}/analysis/distances` — distance statistics for a trainer. */
  trainerDistanceAnalysis(
    trainerId: string,
    query: AnalysisQuery = {},
    options: RequestOptions = {}
  ): Promise<AnalysisResponse> {
    return this.one<AnalysisResponse>(46, trainerId, query, options);
  }

  /** `GET /v1/trainers/{trainer_id}/analysis/horse-age` — horse age statistics for a trainer. */
  trainerHorseAgeAnalysis(
    trainerId: string,
    query: AnalysisQuery = {},
    options: RequestOptions = {}
  ): Promise<AnalysisResponse> {
    return this.one<AnalysisResponse>(47, trainerId, query, options);
  }

  /** `GET /v1/trainers/{trainer_id}/analysis/jockeys` — jockey statistics for a trainer. */
  trainerJockeyAnalysis(
    trainerId: string,
    query: AnalysisQuery = {},
    options: RequestOptions = {}
  ): Promise<AnalysisResponse> {
    return this.one<AnalysisResponse>(48, trainerId, query, options);
  }

  /** `GET /v1/trainers/{trainer_id}/analysis/owners` — owner statistics for a trainer. */
  trainerOwnerAnalysis(
    trainerId: string,
    query: AnalysisQuery = {},
    options: RequestOptions = {}
  ): Promise<AnalysisResponse> {
    return this.one<AnalysisResponse>(49, trainerId, query, options);
  }

  /** `GET /v1/trainers/{trainer_id}/results` — full historic results for a trainer (PRO PLAN). */
  trainerResults(
    trainerId: string,
    query: ResultsQuery = {},
    options: RequestOptions = {}
  ): Promise<ResultsPage> {
    return this.one<ResultsPage>(50, trainerId, query, options);
  }

  /** Single path-parameter call: the parameter name comes from the template itself. */
  private one<T>(index: number, value: string, query: object, options: RequestOptions): Promise<T> {
    const param = PATH_PARAM.exec(PATHS[index] as string)?.[1];
    return this.send<T>(index, param === undefined ? {} : { [param]: value }, query, options);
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

  private async send<T>(
    index: number,
    pathParams: Record<string, string>,
    query: object,
    options: RequestOptions
  ): Promise<T> {
    const path = this.resolvePath(PATHS[index] as string, pathParams);
    const filtered: QueryRecord = {};
    for (const [key, value] of Object.entries(query)) {
      if (key in pathParams || isForbiddenKey(key)) {
        continue;
      }
      if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
        filtered[key] = value;
      } else if (Array.isArray(value)) {
        filtered[key] = value.filter((item): item is string => typeof item === "string");
      }
    }
    const url = this.buildUrl(path, filtered);
    const authorization = await this.resolveAuthorization();

    for (let attempt = 0; ; attempt += 1) {
      if (isAborted(options.signal)) {
        throw new Error("The operation was aborted");
      }
      const controller = new AbortController();
      let timedOut = false;
      const timer = setTimeout(() => {
        timedOut = true;
        controller.abort();
      }, this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(assertSafeHeader(key, key), assertSafeHeader(key, value));
        }
        if (authorization !== null) {
          headers.set("Authorization", authorization);
        }
        headers.set("Accept", "application/json");

        const response = await this.fetchFn(url, { method: METHOD, headers, signal: controller.signal });
        const parsed = parseBody(await response.text(), response.ok, response.status);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.includes(response.status) && attempt < this.maxRetries) {
          const advised = retryAfterMs(response.headers.get("Retry-After"));
          await sleep(advised === null ? this.baseDelayMs * (attempt + 1) : Math.min(advised, 2_000), options.signal);
          continue;
        }
        throw new ApiError(this.redact(`HTTP ${response.status} for ${METHOD} ${path}`), response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        const aborted = controller.signal.aborted || isAborted(options.signal);
        if (aborted || attempt >= this.maxRetries) {
          if (timedOut && !isAborted(options.signal)) {
            throw new Error(this.redact(`Request timed out after ${this.timeoutMs}ms`));
          }
          throw error instanceof Error ? new Error(this.redact(error.message)) : error;
        }
        await sleep(this.baseDelayMs * (attempt + 1), options.signal);
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
