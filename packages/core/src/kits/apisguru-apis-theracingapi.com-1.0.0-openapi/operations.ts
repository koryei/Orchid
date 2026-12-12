/**
 * The Racing API operation table: one row per OpenAPI GET operation. The path
 * template is the key; the short name, schema family and description travel
 * with it. `operationId` is rebuilt from the row exactly as the OpenAPI
 * document declares it (`<name>_<path with separators>_get`).
 */
import type { SchemaFamily } from "./schemas";

/** One OpenAPI operation of The Racing API. */
export interface RacingOperation {
  readonly name: string;
  readonly path: string;
  readonly family: SchemaFamily;
  readonly description: string;
}

const ANALYSIS = "Supports date range, region, course, race type, going, class, distance, age band and sex restriction filters.";
const PAGE = "Paged with limit (1-50) and skip.";

/** Every operation in document order (51 GET operations). */
export const RACING_OPERATIONS: readonly RacingOperation[] = [
  { name: "list_courses", path: "/v1/courses", family: "courses", description: "List racecourses, optionally filtered by region codes (FREE PLAN)." },
  { name: "list_regions", path: "/v1/courses/regions", family: "empty", description: "List the region codes used to filter courses, racecards and results (FREE PLAN)." },
  { name: "search_dams", path: "/v1/dams/search", family: "name", description: "Search dams by name (STANDARD PLAN)." },
  { name: "dam_class_analysis", path: "/v1/dams/{dam_id}/analysis/classes", family: "analysis", description: `Offspring class statistics for a dam (STANDARD PLAN). ${ANALYSIS}` },
  { name: "dam_distance_analysis", path: "/v1/dams/{dam_id}/analysis/distances", family: "analysis", description: `Offspring distance statistics for a dam (STANDARD PLAN). ${ANALYSIS}` },
  { name: "dam_results", path: "/v1/dams/{dam_id}/results", family: "results", description: `Full historic results for dam offspring (PRO PLAN). ${PAGE}` },
  { name: "search_damsires", path: "/v1/damsires/search", family: "name", description: "Search damsires by name (STANDARD PLAN)." },
  { name: "damsire_class_analysis", path: "/v1/damsires/{damsire_id}/analysis/classes", family: "analysis", description: `Grandoffspring class statistics for a damsire (STANDARD PLAN). ${ANALYSIS}` },
  { name: "damsire_distance_analysis", path: "/v1/damsires/{damsire_id}/analysis/distances", family: "analysis", description: `Grandoffspring distance statistics for a damsire (STANDARD PLAN). ${ANALYSIS}` },
  { name: "damsire_results", path: "/v1/damsires/{damsire_id}/results", family: "results", description: `Full historic results for damsire grandoffspring (PRO PLAN). ${PAGE}` },
  { name: "search_horses", path: "/v1/horses/search", family: "name", description: "Search horses by name (STANDARD PLAN)." },
  { name: "horse_distance_time_analysis", path: "/v1/horses/{horse_id}/analysis/distance-times", family: "analysis", description: `Distance statistics for a horse, with times and going (STANDARD PLAN). ${ANALYSIS}` },
  { name: "horse_results", path: "/v1/horses/{horse_id}/results", family: "results", description: `Full historic results for a horse (PRO PLAN). ${PAGE}` },
  { name: "search_jockeys", path: "/v1/jockeys/search", family: "name", description: "Search jockeys by name (STANDARD PLAN)." },
  { name: "jockey_course_analysis", path: "/v1/jockeys/{jockey_id}/analysis/courses", family: "analysis", description: `Course statistics for a jockey (STANDARD PLAN). ${ANALYSIS}` },
  { name: "jockey_distance_analysis", path: "/v1/jockeys/{jockey_id}/analysis/distances", family: "analysis", description: `Distance statistics for a jockey (STANDARD PLAN). ${ANALYSIS}` },
  { name: "jockey_owner_analysis", path: "/v1/jockeys/{jockey_id}/analysis/owners", family: "analysis", description: `Owner statistics for a jockey (STANDARD PLAN). ${ANALYSIS}` },
  { name: "jockey_trainer_analysis", path: "/v1/jockeys/{jockey_id}/analysis/trainers", family: "analysis", description: `Trainer statistics for a jockey (STANDARD PLAN). ${ANALYSIS}` },
  { name: "jockey_results", path: "/v1/jockeys/{jockey_id}/results", family: "results", description: `Full historic results for a jockey (PRO PLAN). ${PAGE}` },
  { name: "list_meets", path: "/v1/north-america/meets", family: "meets", description: `List North American race meets (STANDARD PLAN with regional add-on). ${PAGE}` },
  { name: "meet_entries", path: "/v1/north-america/meets/{meet_id}/entries", family: "meetId", description: "Get entries for a North American meet by meet id (STANDARD PLAN)." },
  { name: "meet_results", path: "/v1/north-america/meets/{meet_id}/results", family: "meetId", description: "Get results for a North American meet by meet id (STANDARD PLAN)." },
  { name: "search_owners", path: "/v1/owners/search", family: "name", description: "Search owners by name (STANDARD PLAN)." },
  { name: "owner_course_analysis", path: "/v1/owners/{owner_id}/analysis/courses", family: "analysis", description: `Course statistics for an owner (STANDARD PLAN). ${ANALYSIS}` },
  { name: "owner_distance_analysis", path: "/v1/owners/{owner_id}/analysis/distances", family: "analysis", description: `Distance statistics for an owner (STANDARD PLAN). ${ANALYSIS}` },
  { name: "owner_jockey_analysis", path: "/v1/owners/{owner_id}/analysis/jockeys", family: "analysis", description: `Jockey statistics for an owner (STANDARD PLAN). ${ANALYSIS}` },
  { name: "owner_trainer_analysis", path: "/v1/owners/{owner_id}/analysis/trainers", family: "analysis", description: `Trainer statistics for an owner (STANDARD PLAN). ${ANALYSIS}` },
  { name: "owner_results", path: "/v1/owners/{owner_id}/results", family: "results", description: `Full historic results for an owner (PRO PLAN). ${PAGE}` },
  { name: "list_racecards_basic", path: "/v1/racecards/basic", family: "racecard", description: "Get today and tomorrow's advanced racecards (BASIC PLAN)." },
  { name: "list_racecards_big_races", path: "/v1/racecards/big-races", family: "bigRaces", description: "Get future big-race racecards such as Cheltenham, the Grand National and the Derby (STANDARD PLAN)." },
  { name: "list_racecards_free", path: "/v1/racecards/free", family: "racecard", description: "Get today and tomorrow's basic racecards (FREE PLAN)." },
  { name: "list_racecards_pro", path: "/v1/racecards/pro", family: "racecardDate", description: "Get past and future advanced racecards by date, with UK & IRE runner odds (PRO PLAN)." },
  { name: "list_racecards_standard", path: "/v1/racecards/standard", family: "racecard", description: "Get today and tomorrow's advanced racecards with UK & IRE runner odds (STANDARD PLAN)." },
  { name: "list_racecard_summaries", path: "/v1/racecards/summaries", family: "racecardDate", description: "List racecard summaries for a given date (BASIC PLAN)." },
  { name: "list_racecard_horse_results", path: "/v1/racecards/{horse_id}/results", family: "results", description: `Get full historic results for a horse on today or tomorrow's racecards (BASIC PLAN). ${PAGE}` },
  { name: "race_pro", path: "/v1/racecards/{race_id}/pro", family: "raceId", description: "Get a past or future race by race id, with UK & IRE runner odds (PRO PLAN)." },
  { name: "race_standard", path: "/v1/racecards/{race_id}/standard", family: "raceId", description: "Get a today/tomorrow or big race by race id, with UK & IRE runner odds (STANDARD PLAN)." },
  { name: "list_results", path: "/v1/results", family: "results", description: `All historic results, up to 12 months in the past (STANDARD PLAN). ${ANALYSIS} ${PAGE}` },
  { name: "list_todays_results", path: "/v1/results/today", family: "todayResults", description: `Today's results (BASIC PLAN). ${PAGE}` },
  { name: "result", path: "/v1/results/{race_id}", family: "raceId", description: "Get a single result by race id (STANDARD PLAN)." },
  { name: "search_sires", path: "/v1/sires/search", family: "name", description: "Search sires by name (STANDARD PLAN)." },
  { name: "sire_class_analysis", path: "/v1/sires/{sire_id}/analysis/classes", family: "analysis", description: `Offspring class statistics for a sire (STANDARD PLAN). ${ANALYSIS}` },
  { name: "sire_distance_analysis", path: "/v1/sires/{sire_id}/analysis/distances", family: "analysis", description: `Offspring distance statistics for a sire (STANDARD PLAN). ${ANALYSIS}` },
  { name: "sire_results", path: "/v1/sires/{sire_id}/results", family: "results", description: `Full historic results for sire offspring (PRO PLAN). ${PAGE}` },
  { name: "search_trainers", path: "/v1/trainers/search", family: "name", description: "Search trainers by name (STANDARD PLAN)." },
  { name: "trainer_course_analysis", path: "/v1/trainers/{trainer_id}/analysis/courses", family: "analysis", description: `Course statistics for a trainer (STANDARD PLAN). ${ANALYSIS}` },
  { name: "trainer_distance_analysis", path: "/v1/trainers/{trainer_id}/analysis/distances", family: "analysis", description: `Distance statistics for a trainer (STANDARD PLAN). ${ANALYSIS}` },
  { name: "trainer_horse_age_analysis", path: "/v1/trainers/{trainer_id}/analysis/horse-age", family: "analysis", description: `Horse age statistics for a trainer (STANDARD PLAN). ${ANALYSIS}` },
  { name: "trainer_jockey_analysis", path: "/v1/trainers/{trainer_id}/analysis/jockeys", family: "analysis", description: `Jockey statistics for a trainer (STANDARD PLAN). ${ANALYSIS}` },
  { name: "trainer_owner_analysis", path: "/v1/trainers/{trainer_id}/analysis/owners", family: "analysis", description: `Owner statistics for a trainer (STANDARD PLAN). ${ANALYSIS}` },
  { name: "trainer_results", path: "/v1/trainers/{trainer_id}/results", family: "results", description: `Full historic results for a trainer (PRO PLAN). ${PAGE}` },
];

/** Rebuild the OpenAPI `operationId`: `<name>_<path with separators>_get`. */
export function racingOperationId(name: string, path: string): string {
  return `${name}_${path.slice(1).replace(/[^a-z0-9]+/gi, "_")}_get`;
}
