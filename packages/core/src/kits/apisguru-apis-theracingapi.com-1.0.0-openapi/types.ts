/**
 * Public types of The Racing API SDK: JSON primitives, client options,
 * credential shapes and the domain envelopes returned by the endpoints.
 */

/** Arbitrary JSON value decoded from a response body. */
export type Json = string | number | boolean | null | Json[] | { [key: string]: Json };

/** Scalar accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Query-string bag: scalars and repeated (array) parameters. */
export type QueryRecord = Record<string, QueryValue | readonly string[]>;

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Credentials resolved by a refresh callback. */
export interface Credentials {
  readonly username: string;
  readonly password: string;
}

/** Per-call options. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
}

/** Constructor options for the SDK client. */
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
