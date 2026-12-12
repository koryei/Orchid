/**
 * Strict Zod input schemas for The Racing API MCP tools, built from a small set
 * of bounded primitives so every tool rejects oversized, over-long or
 * path-smuggling input before the SDK ever sees it.
 */
import { z } from "zod";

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

export const analysisShape = {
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

export const pageShape = {
  limit: z.number().int().min(1).max(50).optional(),
  skip: z.number().int().min(0).optional(),
};

const analysisSchema = z.object(analysisShape).strict();
const resultsSchema = z.object({ ...analysisShape, ...pageShape }).strict();

export const coursesSchema = z.object({ region_codes: stringList.optional() }).strict();
export const nameSchema = z.object({ name: nameString }).strict();
export const emptySchema = z.object({}).strict();
export const meetIdSchema = z.object({ meet_id: idString }).strict();
export const raceIdSchema = z.object({ race_id: idString }).strict();
export const racecardSchema = z
  .object({
    day: z.string().max(32).min(1).optional(),
    region_codes: stringList.optional(),
    course_ids: stringList.optional(),
  })
  .strict();
export const racecardDateSchema = z
  .object({
    date: dateString.optional(),
    region_codes: stringList.optional(),
    course_ids: stringList.optional(),
  })
  .strict();
export const bigRacesSchema = z
  .object({
    start_date: dateString.optional(),
    end_date: dateString.optional(),
    region_codes: stringList.optional(),
    course_ids: stringList.optional(),
  })
  .strict();
export const meetsSchema = z
  .object({ start_date: dateString.optional(), end_date: dateString.optional(), ...pageShape })
  .strict();
export const todayResultsSchema = z.object({ region: stringList.optional(), ...pageShape }).strict();

export const damAnalysisSchema = analysisSchema.extend({ dam_id: idString });
export const damResultsSchema = resultsSchema.extend({ dam_id: idString });
export const damsireAnalysisSchema = analysisSchema.extend({ damsire_id: idString });
export const damsireResultsSchema = resultsSchema.extend({ damsire_id: idString });
export const horseAnalysisSchema = analysisSchema.extend({ horse_id: idString });
export const horseResultsSchema = resultsSchema.extend({ horse_id: idString });
export const jockeyAnalysisSchema = analysisSchema.extend({ jockey_id: idString });
export const jockeyResultsSchema = resultsSchema.extend({ jockey_id: idString });
export const ownerAnalysisSchema = analysisSchema.extend({ owner_id: idString });
export const ownerResultsSchema = resultsSchema.extend({ owner_id: idString });
export const sireAnalysisSchema = analysisSchema.extend({ sire_id: idString });
export const sireResultsSchema = resultsSchema.extend({ sire_id: idString });
export const trainerAnalysisSchema = analysisSchema.extend({ trainer_id: idString });
export const trainerResultsSchema = resultsSchema.extend({ trainer_id: idString });

/** Short schema families a table row can name instead of a Zod object. */
export type SchemaFamily =
  | "analysis"
  | "results"
  | "courses"
  | "name"
  | "empty"
  | "meetId"
  | "raceId"
  | "racecard"
  | "racecardDate"
  | "bigRaces"
  | "meets"
  | "todayResults";

const FAMILIES: Readonly<Record<SchemaFamily, z.ZodTypeAny>> = {
  analysis: analysisSchema,
  results: resultsSchema,
  courses: coursesSchema,
  name: nameSchema,
  empty: emptySchema,
  meetId: meetIdSchema,
  raceId: raceIdSchema,
  racecard: racecardSchema,
  racecardDate: racecardDateSchema,
  bigRaces: bigRacesSchema,
  meets: meetsSchema,
  todayResults: todayResultsSchema,
};

const PATH_FAMILIES: Readonly<Record<string, z.ZodTypeAny>> = {
  dam_id: damAnalysisSchema,
  damsire_id: damsireAnalysisSchema,
  horse_id: horseAnalysisSchema,
  jockey_id: jockeyAnalysisSchema,
  owner_id: ownerAnalysisSchema,
  sire_id: sireAnalysisSchema,
  trainer_id: trainerAnalysisSchema,
};

const PATH_RESULTS_FAMILIES: Readonly<Record<string, z.ZodTypeAny>> = {
  dam_id: damResultsSchema,
  damsire_id: damsireResultsSchema,
  horse_id: horseResultsSchema,
  jockey_id: jockeyResultsSchema,
  owner_id: ownerResultsSchema,
  sire_id: sireResultsSchema,
  trainer_id: trainerResultsSchema,
};

/**
 * Resolve a row's schema: a named family, or a path-parameter family extended
 * with the `{placeholder}` that the row's path template declares.
 */
export function schemaFor(path: string, family: SchemaFamily): z.ZodTypeAny {
  const match = /\{([^}]+)\}/.exec(path);
  const param = match?.[1];
  if (param !== undefined) {
    const byParam = family === "results" ? PATH_RESULTS_FAMILIES : PATH_FAMILIES;
    const found = byParam[param];
    if (found !== undefined) {
      return found;
    }
  }
  return FAMILIES[family];
}
