/**
 * Zero-dependency TypeScript SDK for The Racing API
 * (`apisguru-apis-theracingapi.com-1.0.0-openapi`).
 *
 * Only Web Standards are used at runtime: `fetch`, `URL`, `Headers` and
 * `AbortController`. Authentication is HTTP Basic, as described by the
 * OpenAPI document's `HTTPBasic` security scheme.
 *
 * The 51 operations live in one table (`@factory/core/kits/.../operations`),
 * the HTTP engine is shared through `@factory/core`, and every SDK method is
 * a thin typed wrapper over one row of that table.
 */

import { ApiError, RacingHttpEngine } from "@factory/core/kits/apisguru-apis-theracingapi.com-1.0.0-openapi/engine";
import { RACING_OPERATIONS, racingOperationId } from "@factory/core/kits/apisguru-apis-theracingapi.com-1.0.0-openapi/operations";
import type {
  AnalysisQuery,
  AnalysisResponse,
  BigRacesQuery,
  ClientOptions,
  CoursesPage,
  CoursesQuery,
  DateRangeQuery,
  EndpointSpec,
  FetchLike,
  Horse,
  Jockey,
  Json,
  MeetsQuery,
  MeetsResponse,
  NameQuery,
  Owner,
  PageQuery,
  QueryRecord,
  QueryValue,
  RaceResult,
  RacecardDateQuery,
  RacecardQuery,
  RacecardSummary,
  RacecardsResponse,
  RacecardsSummaryResponse,
  Region,
  RequestOptions,
  ResultsPage,
  ResultsQuery,
  SearchResults,
  Sire,
  TodayResultsQuery,
  Trainer,
} from "@factory/core/kits/apisguru-apis-theracingapi.com-1.0.0-openapi/types";

export { ApiError, retryAfterMs } from "@factory/core/kits/apisguru-apis-theracingapi.com-1.0.0-openapi/engine";
export type {
  AnalysisQuery,
  AnalysisResponse,
  BigRacesQuery,
  ClientOptions,
  Course,
  CoursesPage,
  CoursesQuery,
  Credentials,
  Dam,
  Damsire,
  DateRangeQuery,
  EndpointSpec,
  FetchLike,
  Horse,
  Jockey,
  Json,
  MeetsQuery,
  MeetsResponse,
  NameQuery,
  Owner,
  PageQuery,
  QueryRecord,
  QueryValue,
  RaceResult,
  RacecardDateQuery,
  RacecardQuery,
  RacecardSummary,
  RacecardsResponse,
  RacecardsSummaryResponse,
  Region,
  RequestOptions,
  ResultsPage,
  ResultsQuery,
  SearchResults,
  Sire,
  TodayResultsQuery,
  Trainer,
} from "@factory/core/kits/apisguru-apis-theracingapi.com-1.0.0-openapi/types";

const PATHS: readonly string[] = RACING_OPERATIONS.map((operation) => operation.path);

/** 100% of the operations defined in the OpenAPI document (51 GET operations). */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = RACING_OPERATIONS.map((operation) => ({
  method: "GET",
  path: operation.path,
  operationId: racingOperationId(operation.name, operation.path),
}));

/**
 * Typed client for The Racing API.
 *
 * @example
 * const client = new OrchidClient({ username, password });
 * const page = await client.listCourses();
 */
export class OrchidClient {
  private readonly engine: RacingHttpEngine;

  constructor(options: ClientOptions = {}) {
    this.engine = new RacingHttpEngine(PATHS, options);
  }

  /** The API root every request is resolved against. */
  get baseUrl(): string {
    return this.engine.baseUrl;
  }

  /** The only origin this client is permitted to contact (SSRF lock). */
  get allowedOrigin(): string {
    return this.engine.allowedOrigin;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query: QueryRecord = {}): URL {
    return this.engine.buildUrl(path, query);
  }

  /** `GET /v1/courses` — list courses (FREE PLAN). */
  listCourses(query: CoursesQuery = {}, options: RequestOptions = {}): Promise<CoursesPage> {
    return this.engine.call<CoursesPage>(0, query, options);
  }

  /** `GET /v1/courses/regions` — list regions (FREE PLAN). */
  listRegions(options: RequestOptions = {}): Promise<readonly Region[]> {
    return this.engine.call<readonly Region[]>(1, {}, options);
  }

  /** `GET /v1/dams/search` — search dams by name (STANDARD PLAN). */
  searchDams(query: NameQuery, options: RequestOptions = {}): Promise<SearchResults<unknown>> {
    return this.engine.call<SearchResults<unknown>>(2, query, options);
  }

  /** `GET /v1/dams/{dam_id}/analysis/classes` — offspring class statistics for a dam. */
  damClassAnalysis(damId: string, query: AnalysisQuery = {}, options: RequestOptions = {}): Promise<AnalysisResponse> {
    return this.engine.one<AnalysisResponse>(3, damId, query, options);
  }

  /** `GET /v1/dams/{dam_id}/analysis/distances` — offspring distance statistics for a dam. */
  damDistanceAnalysis(damId: string, query: AnalysisQuery = {}, options: RequestOptions = {}): Promise<AnalysisResponse> {
    return this.engine.one<AnalysisResponse>(4, damId, query, options);
  }

  /** `GET /v1/dams/{dam_id}/results` — historic results for dam offspring (PRO PLAN). */
  damResults(damId: string, query: ResultsQuery = {}, options: RequestOptions = {}): Promise<ResultsPage> {
    return this.engine.one<ResultsPage>(5, damId, query, options);
  }

  /** `GET /v1/damsires/search` — search damsires by name (STANDARD PLAN). */
  searchDamsires(query: NameQuery, options: RequestOptions = {}): Promise<SearchResults<unknown>> {
    return this.engine.call<SearchResults<unknown>>(6, query, options);
  }

  /** `GET /v1/damsires/{damsire_id}/analysis/classes` — grandoffspring class statistics. */
  damsireClassAnalysis(damsireId: string, query: AnalysisQuery = {}, options: RequestOptions = {}): Promise<AnalysisResponse> {
    return this.engine.one<AnalysisResponse>(7, damsireId, query, options);
  }

  /** `GET /v1/damsires/{damsire_id}/analysis/distances` — grandoffspring distance statistics. */
  damsireDistanceAnalysis(damsireId: string, query: AnalysisQuery = {}, options: RequestOptions = {}): Promise<AnalysisResponse> {
    return this.engine.one<AnalysisResponse>(8, damsireId, query, options);
  }

  /** `GET /v1/damsires/{damsire_id}/results` — grandoffspring results (PRO PLAN). */
  damsireResults(damsireId: string, query: ResultsQuery = {}, options: RequestOptions = {}): Promise<ResultsPage> {
    return this.engine.one<ResultsPage>(9, damsireId, query, options);
  }

  /** `GET /v1/horses/search` — search horses by name (STANDARD PLAN). */
  searchHorses(query: NameQuery, options: RequestOptions = {}): Promise<SearchResults<Horse>> {
    return this.engine.call<SearchResults<Horse>>(10, query, options);
  }

  /** `GET /v1/horses/{horse_id}/analysis/distance-times` — distance statistics with times and going. */
  horseDistanceTimeAnalysis(horseId: string, query: AnalysisQuery = {}, options: RequestOptions = {}): Promise<AnalysisResponse> {
    return this.engine.one<AnalysisResponse>(11, horseId, query, options);
  }

  /** `GET /v1/horses/{horse_id}/results` — full historic results for a horse (PRO PLAN). */
  horseResults(horseId: string, query: ResultsQuery = {}, options: RequestOptions = {}): Promise<ResultsPage> {
    return this.engine.one<ResultsPage>(12, horseId, query, options);
  }

  /** `GET /v1/jockeys/search` — search jockeys by name (STANDARD PLAN). */
  searchJockeys(query: NameQuery, options: RequestOptions = {}): Promise<SearchResults<Jockey>> {
    return this.engine.call<SearchResults<Jockey>>(13, query, options);
  }

  /** `GET /v1/jockeys/{jockey_id}/analysis/courses` — course statistics for a jockey. */
  jockeyCourseAnalysis(jockeyId: string, query: AnalysisQuery = {}, options: RequestOptions = {}): Promise<AnalysisResponse> {
    return this.engine.one<AnalysisResponse>(14, jockeyId, query, options);
  }

  /** `GET /v1/jockeys/{jockey_id}/analysis/distances` — distance statistics for a jockey. */
  jockeyDistanceAnalysis(jockeyId: string, query: AnalysisQuery = {}, options: RequestOptions = {}): Promise<AnalysisResponse> {
    return this.engine.one<AnalysisResponse>(15, jockeyId, query, options);
  }

  /** `GET /v1/jockeys/{jockey_id}/analysis/owners` — owner statistics for a jockey. */
  jockeyOwnerAnalysis(jockeyId: string, query: AnalysisQuery = {}, options: RequestOptions = {}): Promise<AnalysisResponse> {
    return this.engine.one<AnalysisResponse>(16, jockeyId, query, options);
  }

  /** `GET /v1/jockeys/{jockey_id}/analysis/trainers` — trainer statistics for a jockey. */
  jockeyTrainerAnalysis(jockeyId: string, query: AnalysisQuery = {}, options: RequestOptions = {}): Promise<AnalysisResponse> {
    return this.engine.one<AnalysisResponse>(17, jockeyId, query, options);
  }

  /** `GET /v1/jockeys/{jockey_id}/results` — full historic results for a jockey (PRO PLAN). */
  jockeyResults(jockeyId: string, query: ResultsQuery = {}, options: RequestOptions = {}): Promise<ResultsPage> {
    return this.engine.one<ResultsPage>(18, jockeyId, query, options);
  }

  /** `GET /v1/north-america/meets` — North American race meets (STANDARD PLAN). */
  listMeets(query: MeetsQuery = {}, options: RequestOptions = {}): Promise<MeetsResponse> {
    return this.engine.call<MeetsResponse>(19, query, options);
  }

  /** `GET /v1/north-america/meets/{meet_id}/entries` — entries for a meet. */
  meetEntries(meetId: string, options: RequestOptions = {}): Promise<Json> {
    return this.engine.one<Json>(20, meetId, {}, options);
  }

  /** `GET /v1/north-america/meets/{meet_id}/results` — results for a meet. */
  meetResults(meetId: string, options: RequestOptions = {}): Promise<Json> {
    return this.engine.one<Json>(21, meetId, {}, options);
  }

  /** `GET /v1/owners/search` — search owners by name (STANDARD PLAN). */
  searchOwners(query: NameQuery, options: RequestOptions = {}): Promise<SearchResults<Owner>> {
    return this.engine.call<SearchResults<Owner>>(22, query, options);
  }

  /** `GET /v1/owners/{owner_id}/analysis/courses` — course statistics for an owner. */
  ownerCourseAnalysis(ownerId: string, query: AnalysisQuery = {}, options: RequestOptions = {}): Promise<AnalysisResponse> {
    return this.engine.one<AnalysisResponse>(23, ownerId, query, options);
  }

  /** `GET /v1/owners/{owner_id}/analysis/distances` — distance statistics for an owner. */
  ownerDistanceAnalysis(ownerId: string, query: AnalysisQuery = {}, options: RequestOptions = {}): Promise<AnalysisResponse> {
    return this.engine.one<AnalysisResponse>(24, ownerId, query, options);
  }

  /** `GET /v1/owners/{owner_id}/analysis/jockeys` — jockey statistics for an owner. */
  ownerJockeyAnalysis(ownerId: string, query: AnalysisQuery = {}, options: RequestOptions = {}): Promise<AnalysisResponse> {
    return this.engine.one<AnalysisResponse>(25, ownerId, query, options);
  }

  /** `GET /v1/owners/{owner_id}/analysis/trainers` — trainer statistics for an owner. */
  ownerTrainerAnalysis(ownerId: string, query: AnalysisQuery = {}, options: RequestOptions = {}): Promise<AnalysisResponse> {
    return this.engine.one<AnalysisResponse>(26, ownerId, query, options);
  }

  /** `GET /v1/owners/{owner_id}/results` — full historic results for an owner (PRO PLAN). */
  ownerResults(ownerId: string, query: ResultsQuery = {}, options: RequestOptions = {}): Promise<ResultsPage> {
    return this.engine.one<ResultsPage>(27, ownerId, query, options);
  }

  /** `GET /v1/racecards/basic` — today/tomorrow advanced racecards (BASIC PLAN). */
  listRacecardsBasic(query: RacecardQuery = {}, options: RequestOptions = {}): Promise<RacecardsResponse> {
    return this.engine.call<RacecardsResponse>(28, query, options);
  }

  /** `GET /v1/racecards/big-races` — future big-race racecards (STANDARD PLAN). */
  listRacecardsBigRaces(query: BigRacesQuery = {}, options: RequestOptions = {}): Promise<RacecardsResponse> {
    return this.engine.call<RacecardsResponse>(29, query, options);
  }

  /** `GET /v1/racecards/free` — today/tomorrow basic racecards (FREE PLAN). */
  listRacecardsFree(query: RacecardQuery = {}, options: RequestOptions = {}): Promise<RacecardsResponse> {
    return this.engine.call<RacecardsResponse>(30, query, options);
  }

  /** `GET /v1/racecards/pro` — past and future advanced racecards (PRO PLAN). */
  listRacecardsPro(query: RacecardDateQuery = {}, options: RequestOptions = {}): Promise<RacecardsResponse> {
    return this.engine.call<RacecardsResponse>(31, query, options);
  }

  /** `GET /v1/racecards/standard` — today/tomorrow advanced racecards (STANDARD PLAN). */
  listRacecardsStandard(query: RacecardQuery = {}, options: RequestOptions = {}): Promise<RacecardsResponse> {
    return this.engine.call<RacecardsResponse>(32, query, options);
  }

  /** `GET /v1/racecards/summaries` — racecard summaries for a date (BASIC PLAN). */
  listRacecardSummaries(query: RacecardDateQuery = {}, options: RequestOptions = {}): Promise<RacecardsSummaryResponse> {
    return this.engine.call<RacecardsSummaryResponse>(33, query, options);
  }

  /** `GET /v1/racecards/{horse_id}/results` — historic results for a racecard horse (BASIC PLAN). */
  racecardHorseResults(horseId: string, query: ResultsQuery = {}, options: RequestOptions = {}): Promise<ResultsPage> {
    return this.engine.one<ResultsPage>(34, horseId, query, options);
  }

  /** `GET /v1/racecards/{race_id}/pro` — any past or future race (PRO PLAN). */
  racePro(raceId: string, options: RequestOptions = {}): Promise<Json> {
    return this.engine.one<Json>(35, raceId, {}, options);
  }

  /** `GET /v1/racecards/{race_id}/standard` — a today/tomorrow or big race (STANDARD PLAN). */
  raceStandard(raceId: string, options: RequestOptions = {}): Promise<Json> {
    return this.engine.one<Json>(36, raceId, {}, options);
  }

  /** `GET /v1/results` — all historic results (STANDARD PLAN). */
  listResults(query: ResultsQuery = {}, options: RequestOptions = {}): Promise<ResultsPage> {
    return this.engine.call<ResultsPage>(37, query, options);
  }

  /** `GET /v1/results/today` — today's results (BASIC PLAN). */
  listTodaysResults(query: TodayResultsQuery = {}, options: RequestOptions = {}): Promise<ResultsPage> {
    return this.engine.call<ResultsPage>(38, query, options);
  }

  /** `GET /v1/results/{race_id}` — a single result by race id (STANDARD PLAN). */
  getResult(raceId: string, options: RequestOptions = {}): Promise<RaceResult> {
    return this.engine.one<RaceResult>(39, raceId, {}, options);
  }

  /** `GET /v1/sires/search` — search sires by name (STANDARD PLAN). */
  searchSires(query: NameQuery, options: RequestOptions = {}): Promise<SearchResults<Sire>> {
    return this.engine.call<SearchResults<Sire>>(40, query, options);
  }

  /** `GET /v1/sires/{sire_id}/analysis/classes` — offspring class statistics for a sire. */
  sireClassAnalysis(sireId: string, query: AnalysisQuery = {}, options: RequestOptions = {}): Promise<AnalysisResponse> {
    return this.engine.one<AnalysisResponse>(41, sireId, query, options);
  }

  /** `GET /v1/sires/{sire_id}/analysis/distances` — offspring distance statistics for a sire. */
  sireDistanceAnalysis(sireId: string, query: AnalysisQuery = {}, options: RequestOptions = {}): Promise<AnalysisResponse> {
    return this.engine.one<AnalysisResponse>(42, sireId, query, options);
  }

  /** `GET /v1/sires/{sire_id}/results` — offspring results for a sire (PRO PLAN). */
  sireResults(sireId: string, query: ResultsQuery = {}, options: RequestOptions = {}): Promise<ResultsPage> {
    return this.engine.one<ResultsPage>(43, sireId, query, options);
  }

  /** `GET /v1/trainers/search` — search trainers by name (STANDARD PLAN). */
  searchTrainers(query: NameQuery, options: RequestOptions = {}): Promise<SearchResults<Trainer>> {
    return this.engine.call<SearchResults<Trainer>>(44, query, options);
  }

  /** `GET /v1/trainers/{trainer_id}/analysis/courses` — course statistics for a trainer. */
  trainerCourseAnalysis(trainerId: string, query: AnalysisQuery = {}, options: RequestOptions = {}): Promise<AnalysisResponse> {
    return this.engine.one<AnalysisResponse>(45, trainerId, query, options);
  }

  /** `GET /v1/trainers/{trainer_id}/analysis/distances` — distance statistics for a trainer. */
  trainerDistanceAnalysis(trainerId: string, query: AnalysisQuery = {}, options: RequestOptions = {}): Promise<AnalysisResponse> {
    return this.engine.one<AnalysisResponse>(46, trainerId, query, options);
  }

  /** `GET /v1/trainers/{trainer_id}/analysis/horse-age` — horse age statistics for a trainer. */
  trainerHorseAgeAnalysis(trainerId: string, query: AnalysisQuery = {}, options: RequestOptions = {}): Promise<AnalysisResponse> {
    return this.engine.one<AnalysisResponse>(47, trainerId, query, options);
  }

  /** `GET /v1/trainers/{trainer_id}/analysis/jockeys` — jockey statistics for a trainer. */
  trainerJockeyAnalysis(trainerId: string, query: AnalysisQuery = {}, options: RequestOptions = {}): Promise<AnalysisResponse> {
    return this.engine.one<AnalysisResponse>(48, trainerId, query, options);
  }

  /** `GET /v1/trainers/{trainer_id}/analysis/owners` — owner statistics for a trainer. */
  trainerOwnerAnalysis(trainerId: string, query: AnalysisQuery = {}, options: RequestOptions = {}): Promise<AnalysisResponse> {
    return this.engine.one<AnalysisResponse>(49, trainerId, query, options);
  }

  /** `GET /v1/trainers/{trainer_id}/results` — full historic results for a trainer (PRO PLAN). */
  trainerResults(trainerId: string, query: ResultsQuery = {}, options: RequestOptions = {}): Promise<ResultsPage> {
    return this.engine.one<ResultsPage>(50, trainerId, query, options);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
