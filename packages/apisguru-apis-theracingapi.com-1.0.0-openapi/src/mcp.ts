/*
 * Patch note (redteam hardening): the MCP layer validates every tool input
 * against a bounded payload guard and rejects prototype-polluting keys before
 * Zod ever walks the object graph.
 */

import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions, type Json } from "./client";
import { MAX_INPUT_DEPTH, MAX_INPUT_NODES, assertBoundedPayload, isForbiddenKey, measurePayload } from "./security";

/** Text content block returned by an MCP tool handler. */
export interface McpTextContent {
  readonly type: "text";
  readonly text: string;
}

/** Result envelope returned by an MCP tool handler. */
export interface McpToolResult {
  readonly content: readonly McpTextContent[];
  readonly isError?: boolean;
}

/** A semantic MCP tool bound to one OpenAPI operation. */
export interface McpTool<Schema extends z.ZodTypeAny = z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

/** Listed tool descriptor. */
export interface McpToolDescriptor {
  readonly name: string;
  readonly description: string;
  readonly inputSchema: z.ZodTypeAny;
}

/** Semantic MCP server exposing every operation of The Racing API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly McpToolDescriptor[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-theracingapi.com-1.0.0-openapi";
const SERVER_VERSION = "1.0.0";
const MAX_ID_LENGTH = 128;
const MAX_NAME_LENGTH = 128;
const MAX_LIST_ITEMS = 50;
const MAX_LIST_ITEM_LENGTH = 128;

const stringList = z
  .array(z.string().min(1).max(MAX_LIST_ITEM_LENGTH))
  .min(1)
  .max(MAX_LIST_ITEMS);
const dateString = z.string().max(10).regex(/^\d{4}-\d{2}-\d{2}$/, "Expected YYYY-MM-DD");
const idString = z
  .string()
  .min(1)
  .max(MAX_ID_LENGTH)
  .refine((value) => !value.includes("/") && !value.includes("\\"), "Path separators are not allowed");
const nameString = z.string().min(1).max(MAX_NAME_LENGTH);

const analysisShape = {
  start_date: dateString.optional(),
  end_date: dateString.optional(),
  region: stringList.optional(),
  course: stringList.optional(),
  type: stringList.optional(),
  going: stringList.optional(),
  race_class: stringList.optional(),
  min_distance_y: z.number().int().optional(),
  max_distance_y: z.number().int().optional(),
  age_band: stringList.optional(),
  sex_restriction: stringList.optional(),
};

const pageShape = {
  limit: z.number().int().min(1).max(50).optional(),
  skip: z.number().int().min(0).optional(),
};

const analysisSchema = z.object(analysisShape).strict();
const resultsSchema = z.object({ ...analysisShape, ...pageShape }).strict();

const coursesSchema = z.object({ region_codes: stringList.optional() }).strict();
const nameSchema = z.object({ name: nameString }).strict();
const emptySchema = z.object({}).strict();
const meetIdSchema = z.object({ meet_id: idString }).strict();
const raceIdSchema = z.object({ race_id: idString }).strict();
const racecardSchema = z
  .object({
    day: z.string().max(32).min(1).optional(),
    region_codes: stringList.optional(),
    course_ids: stringList.optional(),
  })
  .strict();
const racecardDateSchema = z
  .object({
    date: dateString.optional(),
    region_codes: stringList.optional(),
    course_ids: stringList.optional(),
  })
  .strict();
const bigRacesSchema = z
  .object({
    start_date: dateString.optional(),
    end_date: dateString.optional(),
    region_codes: stringList.optional(),
    course_ids: stringList.optional(),
  })
  .strict();
const meetsSchema = z
  .object({ start_date: dateString.optional(), end_date: dateString.optional(), ...pageShape })
  .strict();
const todayResultsSchema = z.object({ region: stringList.optional(), ...pageShape }).strict();

const damAnalysisSchema = analysisSchema.extend({ dam_id: idString });
const damResultsSchema = resultsSchema.extend({ dam_id: idString });
const damsireAnalysisSchema = analysisSchema.extend({ damsire_id: idString });
const damsireResultsSchema = resultsSchema.extend({ damsire_id: idString });
const horseAnalysisSchema = analysisSchema.extend({ horse_id: idString });
const horseResultsSchema = resultsSchema.extend({ horse_id: idString });
const jockeyAnalysisSchema = analysisSchema.extend({ jockey_id: idString });
const jockeyResultsSchema = resultsSchema.extend({ jockey_id: idString });
const ownerAnalysisSchema = analysisSchema.extend({ owner_id: idString });
const ownerResultsSchema = resultsSchema.extend({ owner_id: idString });
const sireAnalysisSchema = analysisSchema.extend({ sire_id: idString });
const sireResultsSchema = resultsSchema.extend({ sire_id: idString });
const trainerAnalysisSchema = analysisSchema.extend({ trainer_id: idString });
const trainerResultsSchema = resultsSchema.extend({ trainer_id: idString });

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

/** Reject prototype-polluting keys anywhere in the input graph. */
function assertNoForbiddenKeys(value: unknown): void {
  const stack: unknown[] = [value];
  while (stack.length > 0) {
    const current = stack.pop();
    if (Array.isArray(current)) {
      for (const item of current) {
        stack.push(item);
      }
    } else if (current !== null && typeof current === "object") {
      for (const key of Object.keys(current as Record<string, unknown>)) {
        if (isForbiddenKey(key)) {
          throw new Error(`Forbidden key in input: ${key}`);
        }
        stack.push((current as Record<string, unknown>)[key]);
      }
    }
  }
}

/** Guard hostile payloads before Zod validation (bounded depth/size). */
function guardInput(input: unknown): void {
  assertBoundedPayload(input);
  assertNoForbiddenKeys(input);
}

async function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.output<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  let parsed: z.output<Schema>;
  try {
    guardInput(input);
    parsed = schema.parse(input);
  } catch (error) {
    return errorResult(error);
  }
  try {
    return textResult(await execute(parsed));
  } catch (error) {
    return errorResult(error);
  }
}

interface ToolSpec<Schema extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly schema: Schema;
  readonly call: (client: OrchidClient, input: z.output<Schema>) => Promise<unknown>;
}

interface ToolBlueprint {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodTypeAny;
  bind(client: OrchidClient): (input: unknown) => Promise<McpToolResult>;
}

function defineTool<Schema extends z.ZodTypeAny>(spec: ToolSpec<Schema>): ToolBlueprint {
  return {
    name: spec.name,
    description: spec.description,
    method: spec.method,
    path: spec.path,
    operationId: spec.operationId,
    inputSchema: spec.schema,
    bind: (client) => (input) => run(spec.schema, input, (parsed) => spec.call(client, parsed)),
  };
}

const ANALYSIS_DESC = "Supports date range, region, course, race type, going, class, distance, age band and sex restriction filters.";
const PAGE_DESC = "Paged with limit (1-50) and skip.";

const TOOL_BLUEPRINTS: readonly ToolBlueprint[] = [
  defineTool({
    name: "list_courses",
    description: "List racecourses, optionally filtered by region codes (FREE PLAN).",
    method: "GET",
    path: "/v1/courses",
    operationId: "list_courses_v1_courses_get",
    schema: coursesSchema,
    call: (client, input) => client.listCourses(input),
  }),
  defineTool({
    name: "list_regions",
    description: "List the region codes used to filter courses, racecards and results (FREE PLAN).",
    method: "GET",
    path: "/v1/courses/regions",
    operationId: "list_regions_v1_courses_regions_get",
    schema: emptySchema,
    call: (client) => client.listRegions(),
  }),
  defineTool({
    name: "search_dams",
    description: "Search dams by name (STANDARD PLAN).",
    method: "GET",
    path: "/v1/dams/search",
    operationId: "search_dams_v1_dams_search_get",
    schema: nameSchema,
    call: (client, input) => client.searchDams(input),
  }),
  defineTool({
    name: "dam_class_analysis",
    description: `Offspring class statistics for a dam (STANDARD PLAN). ${ANALYSIS_DESC}`,
    method: "GET",
    path: "/v1/dams/{dam_id}/analysis/classes",
    operationId: "dam_class_analysis_v1_dams__dam_id__analysis_classes_get",
    schema: damAnalysisSchema,
    call: (client, input) => client.damClassAnalysis(input.dam_id, input),
  }),
  defineTool({
    name: "dam_distance_analysis",
    description: `Offspring distance statistics for a dam (STANDARD PLAN). ${ANALYSIS_DESC}`,
    method: "GET",
    path: "/v1/dams/{dam_id}/analysis/distances",
    operationId: "dam_distance_analysis_v1_dams__dam_id__analysis_distances_get",
    schema: damAnalysisSchema,
    call: (client, input) => client.damDistanceAnalysis(input.dam_id, input),
  }),
  defineTool({
    name: "dam_results",
    description: `Full historic results for dam offspring (PRO PLAN). ${PAGE_DESC}`,
    method: "GET",
    path: "/v1/dams/{dam_id}/results",
    operationId: "dam_results_v1_dams__dam_id__results_get",
    schema: damResultsSchema,
    call: (client, input) => client.damResults(input.dam_id, input),
  }),
  defineTool({
    name: "search_damsires",
    description: "Search damsires by name (STANDARD PLAN).",
    method: "GET",
    path: "/v1/damsires/search",
    operationId: "search_damsires_v1_damsires_search_get",
    schema: nameSchema,
    call: (client, input) => client.searchDamsires(input),
  }),
  defineTool({
    name: "damsire_class_analysis",
    description: `Grandoffspring class statistics for a damsire (STANDARD PLAN). ${ANALYSIS_DESC}`,
    method: "GET",
    path: "/v1/damsires/{damsire_id}/analysis/classes",
    operationId: "damsire_class_analysis_v1_damsires__damsire_id__analysis_classes_get",
    schema: damsireAnalysisSchema,
    call: (client, input) => client.damsireClassAnalysis(input.damsire_id, input),
  }),
  defineTool({
    name: "damsire_distance_analysis",
    description: `Grandoffspring distance statistics for a damsire (STANDARD PLAN). ${ANALYSIS_DESC}`,
    method: "GET",
    path: "/v1/damsires/{damsire_id}/analysis/distances",
    operationId: "damsire_distance_analysis_v1_damsires__damsire_id__analysis_distances_get",
    schema: damsireAnalysisSchema,
    call: (client, input) => client.damsireDistanceAnalysis(input.damsire_id, input),
  }),
  defineTool({
    name: "damsire_results",
    description: `Full historic results for damsire grandoffspring (PRO PLAN). ${PAGE_DESC}`,
    method: "GET",
    path: "/v1/damsires/{damsire_id}/results",
    operationId: "damsire_results_v1_damsires__damsire_id__results_get",
    schema: damsireResultsSchema,
    call: (client, input) => client.damsireResults(input.damsire_id, input),
  }),
  defineTool({
    name: "search_horses",
    description: "Search horses by name (STANDARD PLAN).",
    method: "GET",
    path: "/v1/horses/search",
    operationId: "search_horses_v1_horses_search_get",
    schema: nameSchema,
    call: (client, input) => client.searchHorses(input),
  }),
  defineTool({
    name: "horse_distance_time_analysis",
    description: `Distance statistics for a horse, with times and going (STANDARD PLAN). ${ANALYSIS_DESC}`,
    method: "GET",
    path: "/v1/horses/{horse_id}/analysis/distance-times",
    operationId: "horse_distance_time_analysis_v1_horses__horse_id__analysis_distance_times_get",
    schema: horseAnalysisSchema,
    call: (client, input) => client.horseDistanceTimeAnalysis(input.horse_id, input),
  }),
  defineTool({
    name: "horse_results",
    description: `Full historic results for a horse (PRO PLAN). ${PAGE_DESC}`,
    method: "GET",
    path: "/v1/horses/{horse_id}/results",
    operationId: "horse_results_v1_horses__horse_id__results_get",
    schema: horseResultsSchema,
    call: (client, input) => client.horseResults(input.horse_id, input),
  }),
  defineTool({
    name: "search_jockeys",
    description: "Search jockeys by name (STANDARD PLAN).",
    method: "GET",
    path: "/v1/jockeys/search",
    operationId: "search_jockeys_v1_jockeys_search_get",
    schema: nameSchema,
    call: (client, input) => client.searchJockeys(input),
  }),
  defineTool({
    name: "jockey_course_analysis",
    description: `Course statistics for a jockey (STANDARD PLAN). ${ANALYSIS_DESC}`,
    method: "GET",
    path: "/v1/jockeys/{jockey_id}/analysis/courses",
    operationId: "jockey_course_analysis_v1_jockeys__jockey_id__analysis_courses_get",
    schema: jockeyAnalysisSchema,
    call: (client, input) => client.jockeyCourseAnalysis(input.jockey_id, input),
  }),
  defineTool({
    name: "jockey_distance_analysis",
    description: `Distance statistics for a jockey (STANDARD PLAN). ${ANALYSIS_DESC}`,
    method: "GET",
    path: "/v1/jockeys/{jockey_id}/analysis/distances",
    operationId: "jockey_distance_analysis_v1_jockeys__jockey_id__analysis_distances_get",
    schema: jockeyAnalysisSchema,
    call: (client, input) => client.jockeyDistanceAnalysis(input.jockey_id, input),
  }),
  defineTool({
    name: "jockey_owner_analysis",
    description: `Owner statistics for a jockey (STANDARD PLAN). ${ANALYSIS_DESC}`,
    method: "GET",
    path: "/v1/jockeys/{jockey_id}/analysis/owners",
    operationId: "jockey_owner_analysis_v1_jockeys__jockey_id__analysis_owners_get",
    schema: jockeyAnalysisSchema,
    call: (client, input) => client.jockeyOwnerAnalysis(input.jockey_id, input),
  }),
  defineTool({
    name: "jockey_trainer_analysis",
    description: `Trainer statistics for a jockey (STANDARD PLAN). ${ANALYSIS_DESC}`,
    method: "GET",
    path: "/v1/jockeys/{jockey_id}/analysis/trainers",
    operationId: "jockey_trainer_analysis_v1_jockeys__jockey_id__analysis_trainers_get",
    schema: jockeyAnalysisSchema,
    call: (client, input) => client.jockeyTrainerAnalysis(input.jockey_id, input),
  }),
  defineTool({
    name: "jockey_results",
    description: `Full historic results for a jockey (PRO PLAN). ${PAGE_DESC}`,
    method: "GET",
    path: "/v1/jockeys/{jockey_id}/results",
    operationId: "jockey_results_v1_jockeys__jockey_id__results_get",
    schema: jockeyResultsSchema,
    call: (client, input) => client.jockeyResults(input.jockey_id, input),
  }),
  defineTool({
    name: "list_meets",
    description: `List North American race meets (STANDARD PLAN with regional add-on). ${PAGE_DESC}`,
    method: "GET",
    path: "/v1/north-america/meets",
    operationId: "list_meets_v1_north_america_meets_get",
    schema: meetsSchema,
    call: (client, input) => client.listMeets(input),
  }),
  defineTool({
    name: "meet_entries",
    description: "Get entries for a North American meet by meet id (STANDARD PLAN).",
    method: "GET",
    path: "/v1/north-america/meets/{meet_id}/entries",
    operationId: "meet_entries_v1_north_america_meets__meet_id__entries_get",
    schema: meetIdSchema,
    call: (client, input) => client.meetEntries(input.meet_id),
  }),
  defineTool({
    name: "meet_results",
    description: "Get results for a North American meet by meet id (STANDARD PLAN).",
    method: "GET",
    path: "/v1/north-america/meets/{meet_id}/results",
    operationId: "meet_results_v1_north_america_meets__meet_id__results_get",
    schema: meetIdSchema,
    call: (client, input) => client.meetResults(input.meet_id),
  }),
  defineTool({
    name: "search_owners",
    description: "Search owners by name (STANDARD PLAN).",
    method: "GET",
    path: "/v1/owners/search",
    operationId: "search_owners_v1_owners_search_get",
    schema: nameSchema,
    call: (client, input) => client.searchOwners(input),
  }),
  defineTool({
    name: "owner_course_analysis",
    description: `Course statistics for an owner (STANDARD PLAN). ${ANALYSIS_DESC}`,
    method: "GET",
    path: "/v1/owners/{owner_id}/analysis/courses",
    operationId: "owner_course_analysis_v1_owners__owner_id__analysis_courses_get",
    schema: ownerAnalysisSchema,
    call: (client, input) => client.ownerCourseAnalysis(input.owner_id, input),
  }),
  defineTool({
    name: "owner_distance_analysis",
    description: `Distance statistics for an owner (STANDARD PLAN). ${ANALYSIS_DESC}`,
    method: "GET",
    path: "/v1/owners/{owner_id}/analysis/distances",
    operationId: "owner_distance_analysis_v1_owners__owner_id__analysis_distances_get",
    schema: ownerAnalysisSchema,
    call: (client, input) => client.ownerDistanceAnalysis(input.owner_id, input),
  }),
  defineTool({
    name: "owner_jockey_analysis",
    description: `Jockey statistics for an owner (STANDARD PLAN). ${ANALYSIS_DESC}`,
    method: "GET",
    path: "/v1/owners/{owner_id}/analysis/jockeys",
    operationId: "owner_jockey_analysis_v1_owners__owner_id__analysis_jockeys_get",
    schema: ownerAnalysisSchema,
    call: (client, input) => client.ownerJockeyAnalysis(input.owner_id, input),
  }),
  defineTool({
    name: "owner_trainer_analysis",
    description: `Trainer statistics for an owner (STANDARD PLAN). ${ANALYSIS_DESC}`,
    method: "GET",
    path: "/v1/owners/{owner_id}/analysis/trainers",
    operationId: "owner_trainer_analysis_v1_owners__owner_id__analysis_trainers_get",
    schema: ownerAnalysisSchema,
    call: (client, input) => client.ownerTrainerAnalysis(input.owner_id, input),
  }),
  defineTool({
    name: "owner_results",
    description: `Full historic results for an owner (PRO PLAN). ${PAGE_DESC}`,
    method: "GET",
    path: "/v1/owners/{owner_id}/results",
    operationId: "owner_results_v1_owners__owner_id__results_get",
    schema: ownerResultsSchema,
    call: (client, input) => client.ownerResults(input.owner_id, input),
  }),
  defineTool({
    name: "list_racecards_basic",
    description: "Get today and tomorrow's advanced racecards (BASIC PLAN).",
    method: "GET",
    path: "/v1/racecards/basic",
    operationId: "list_racecards_basic_v1_racecards_basic_get",
    schema: racecardSchema,
    call: (client, input) => client.listRacecardsBasic(input),
  }),
  defineTool({
    name: "list_racecards_big_races",
    description:
      "Get future big-race racecards such as Cheltenham, the Grand National and the Derby (STANDARD PLAN).",
    method: "GET",
    path: "/v1/racecards/big-races",
    operationId: "list_racecards_big_races_v1_racecards_big_races_get",
    schema: bigRacesSchema,
    call: (client, input) => client.listRacecardsBigRaces(input),
  }),
  defineTool({
    name: "list_racecards_free",
    description: "Get today and tomorrow's basic racecards (FREE PLAN).",
    method: "GET",
    path: "/v1/racecards/free",
    operationId: "list_racecards_free_v1_racecards_free_get",
    schema: racecardSchema,
    call: (client, input) => client.listRacecardsFree(input),
  }),
  defineTool({
    name: "list_racecards_pro",
    description: "Get past and future advanced racecards by date, with UK & IRE runner odds (PRO PLAN).",
    method: "GET",
    path: "/v1/racecards/pro",
    operationId: "list_racecards_pro_v1_racecards_pro_get",
    schema: racecardDateSchema,
    call: (client, input) => client.listRacecardsPro(input),
  }),
  defineTool({
    name: "list_racecards_standard",
    description: "Get today and tomorrow's advanced racecards with UK & IRE runner odds (STANDARD PLAN).",
    method: "GET",
    path: "/v1/racecards/standard",
    operationId: "list_racecards_standard_v1_racecards_standard_get",
    schema: racecardSchema,
    call: (client, input) => client.listRacecardsStandard(input),
  }),
  defineTool({
    name: "list_racecard_summaries",
    description: "List racecard summaries for a given date (BASIC PLAN).",
    method: "GET",
    path: "/v1/racecards/summaries",
    operationId: "list_racecard_summaries_v1_racecards_summaries_get",
    schema: racecardDateSchema,
    call: (client, input) => client.listRacecardSummaries(input),
  }),
  defineTool({
    name: "list_racecard_horse_results",
    description: `Get full historic results for a horse on today or tomorrow's racecards (BASIC PLAN). ${PAGE_DESC}`,
    method: "GET",
    path: "/v1/racecards/{horse_id}/results",
    operationId: "list_racecard_horse_results_v1_racecards__horse_id__results_get",
    schema: horseResultsSchema,
    call: (client, input) => client.racecardHorseResults(input.horse_id, input),
  }),
  defineTool({
    name: "race_pro",
    description: "Get a past or future race by race id, with UK & IRE runner odds (PRO PLAN).",
    method: "GET",
    path: "/v1/racecards/{race_id}/pro",
    operationId: "race_pro_v1_racecards__race_id__pro_get",
    schema: raceIdSchema,
    call: (client, input) => client.racePro(input.race_id),
  }),
  defineTool({
    name: "race_standard",
    description:
      "Get a today/tomorrow or big race by race id, with UK & IRE runner odds (STANDARD PLAN).",
    method: "GET",
    path: "/v1/racecards/{race_id}/standard",
    operationId: "race_standard_v1_racecards__race_id__standard_get",
    schema: raceIdSchema,
    call: (client, input) => client.raceStandard(input.race_id),
  }),
  defineTool({
    name: "list_results",
    description: `All historic results, up to 12 months in the past (STANDARD PLAN). ${ANALYSIS_DESC} ${PAGE_DESC}`,
    method: "GET",
    path: "/v1/results",
    operationId: "list_results_v1_results_get",
    schema: resultsSchema,
    call: (client, input) => client.listResults(input),
  }),
  defineTool({
    name: "list_todays_results",
    description: `Today's results (BASIC PLAN). ${PAGE_DESC}`,
    method: "GET",
    path: "/v1/results/today",
    operationId: "list_todays_results_v1_results_today_get",
    schema: todayResultsSchema,
    call: (client, input) => client.listTodaysResults(input),
  }),
  defineTool({
    name: "get_result",
    description: "Get a single result by race id (STANDARD PLAN).",
    method: "GET",
    path: "/v1/results/{race_id}",
    operationId: "result_v1_results__race_id__get",
    schema: raceIdSchema,
    call: (client, input) => client.getResult(input.race_id),
  }),
  defineTool({
    name: "search_sires",
    description: "Search sires by name (STANDARD PLAN).",
    method: "GET",
    path: "/v1/sires/search",
    operationId: "search_sires_v1_sires_search_get",
    schema: nameSchema,
    call: (client, input) => client.searchSires(input),
  }),
  defineTool({
    name: "sire_class_analysis",
    description: `Offspring class statistics for a sire (STANDARD PLAN). ${ANALYSIS_DESC}`,
    method: "GET",
    path: "/v1/sires/{sire_id}/analysis/classes",
    operationId: "sire_class_analysis_v1_sires__sire_id__analysis_classes_get",
    schema: sireAnalysisSchema,
    call: (client, input) => client.sireClassAnalysis(input.sire_id, input),
  }),
  defineTool({
    name: "sire_distance_analysis",
    description: `Offspring distance statistics for a sire (STANDARD PLAN). ${ANALYSIS_DESC}`,
    method: "GET",
    path: "/v1/sires/{sire_id}/analysis/distances",
    operationId: "sire_distance_analysis_v1_sires__sire_id__analysis_distances_get",
    schema: sireAnalysisSchema,
    call: (client, input) => client.sireDistanceAnalysis(input.sire_id, input),
  }),
  defineTool({
    name: "sire_results",
    description: `Full historic results for sire offspring (PRO PLAN). ${PAGE_DESC}`,
    method: "GET",
    path: "/v1/sires/{sire_id}/results",
    operationId: "sire_results_v1_sires__sire_id__results_get",
    schema: sireResultsSchema,
    call: (client, input) => client.sireResults(input.sire_id, input),
  }),
  defineTool({
    name: "search_trainers",
    description: "Search trainers by name (STANDARD PLAN).",
    method: "GET",
    path: "/v1/trainers/search",
    operationId: "search_trainers_v1_trainers_search_get",
    schema: nameSchema,
    call: (client, input) => client.searchTrainers(input),
  }),
  defineTool({
    name: "trainer_course_analysis",
    description: `Course statistics for a trainer (STANDARD PLAN). ${ANALYSIS_DESC}`,
    method: "GET",
    path: "/v1/trainers/{trainer_id}/analysis/courses",
    operationId: "trainer_course_analysis_v1_trainers__trainer_id__analysis_courses_get",
    schema: trainerAnalysisSchema,
    call: (client, input) => client.trainerCourseAnalysis(input.trainer_id, input),
  }),
  defineTool({
    name: "trainer_distance_analysis",
    description: `Distance statistics for a trainer (STANDARD PLAN). ${ANALYSIS_DESC}`,
    method: "GET",
    path: "/v1/trainers/{trainer_id}/analysis/distances",
    operationId: "trainer_distance_analysis_v1_trainers__trainer_id__analysis_distances_get",
    schema: trainerAnalysisSchema,
    call: (client, input) => client.trainerDistanceAnalysis(input.trainer_id, input),
  }),
  defineTool({
    name: "trainer_horse_age_analysis",
    description: `Horse age statistics for a trainer (STANDARD PLAN). ${ANALYSIS_DESC}`,
    method: "GET",
    path: "/v1/trainers/{trainer_id}/analysis/horse-age",
    operationId: "trainer_horse_age_analysis_v1_trainers__trainer_id__analysis_horse_age_get",
    schema: trainerAnalysisSchema,
    call: (client, input) => client.trainerHorseAgeAnalysis(input.trainer_id, input),
  }),
  defineTool({
    name: "trainer_jockey_analysis",
    description: `Jockey statistics for a trainer (STANDARD PLAN). ${ANALYSIS_DESC}`,
    method: "GET",
    path: "/v1/trainers/{trainer_id}/analysis/jockeys",
    operationId: "trainer_jockey_analysis_v1_trainers__trainer_id__analysis_jockeys_get",
    schema: trainerAnalysisSchema,
    call: (client, input) => client.trainerJockeyAnalysis(input.trainer_id, input),
  }),
  defineTool({
    name: "trainer_owner_analysis",
    description: `Owner statistics for a trainer (STANDARD PLAN). ${ANALYSIS_DESC}`,
    method: "GET",
    path: "/v1/trainers/{trainer_id}/analysis/owners",
    operationId: "trainer_owner_analysis_v1_trainers__trainer_id__analysis_owners_get",
    schema: trainerAnalysisSchema,
    call: (client, input) => client.trainerOwnerAnalysis(input.trainer_id, input),
  }),
  defineTool({
    name: "trainer_results",
    description: `Full historic results for a trainer (PRO PLAN). ${PAGE_DESC}`,
    method: "GET",
    path: "/v1/trainers/{trainer_id}/results",
    operationId: "trainer_results_v1_trainers__trainer_id__results_get",
    schema: trainerResultsSchema,
    call: (client, input) => client.trainerResults(input.trainer_id, input),
  }),
];

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return TOOL_BLUEPRINTS.map((blueprint) => ({
    name: blueprint.name,
    description: blueprint.description,
    method: blueprint.method,
    path: blueprint.path,
    operationId: blueprint.operationId,
    inputSchema: blueprint.inputSchema,
    handler: blueprint.bind(client),
  }));
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
  const tools = createMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () =>
      tools.map((tool) => ({
        name: tool.name,
        description: tool.description,
        inputSchema: tool.inputSchema,
      })),
    callTool: async (name, input) => {
      const tool = tools.find((entry) => entry.name === name);
      if (!tool) {
        return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

/** Hard limits enforced on every MCP tool input payload. */
export const MCP_INPUT_LIMITS = { maxDepth: MAX_INPUT_DEPTH, maxNodes: MAX_INPUT_NODES } as const;

export type { ClientOptions, Json };
