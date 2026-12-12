/**
 * Zod vocabulary of the IoE² MCP surface: bounded primitives, the shared
 * metadata/tags patch schemas and the enums of the electricity endpoints.
 */
import { z } from "zod";

/** Largest string accepted by any MCP schema (denial-of-service guard). */
export const MAX_STRING_CHARS = 4_096;

/** Largest array or record accepted by any MCP schema (denial-of-service guard). */
export const MAX_ARRAY_ITEMS = 256;

/** Deepest object/array accepted by any MCP schema. */
export const MAX_INPUT_DEPTH = 32;

/** Largest serialized tool input accepted by the MCP server. */
export const MAX_INPUT_CHARS = 1_048_576;

/** Bounded string: length-limited, no backtracking-prone pattern. */
export const boundedString = z.string().max(MAX_STRING_CHARS);

/** Bounded identifier: non-empty and length-limited. */
export const idSchema = z.string().min(1).max(MAX_STRING_CHARS);

/** Bounded free-form JSON object. */
export const jsonObjectSchema = z
  .record(z.unknown())
  .refine((record) => Object.keys(record).length <= MAX_ARRAY_ITEMS, {
    message: `at most ${MAX_ARRAY_ITEMS} keys`,
  });

/** Free-form metadata object of a resource. */
export const metadataSchema = jsonObjectSchema.describe(
  "Free-form metadata object; keys are tag-like names, values any JSON value"
);

/** `{ add, remove }` metadata patch. */
export const metadataPatchSchema = z
  .object({
    add: metadataSchema.optional().describe("Key/value pairs to add or replace"),
    remove: z.array(idSchema).max(MAX_ARRAY_ITEMS).optional().describe("Keys to remove"),
  })
  .strict();

/** `{ add, remove }` tags patch. */
export const tagsPatchSchema = z
  .object({
    add: z.array(idSchema).max(MAX_ARRAY_ITEMS).optional().describe("Tags to add"),
    remove: z.array(idSchema).max(MAX_ARRAY_ITEMS).optional().describe("Tags to remove"),
  })
  .strict();

/** Positional arguments passed to an action. */
export const actionArgsSchema = z
  .array(z.unknown())
  .max(MAX_ARRAY_ITEMS)
  .describe("Positional arguments passed to the action, e.g. [true, 1, \"hello\"]");

/** Timespan granularity of the electricity endpoints. */
export const spanSchema = z
  .enum(["H", "D", "Wmo", "Wsu", "M", "Y"])
  .describe("Timespan: H (hour), D (day), Wmo/Wsu (week), M (month), Y (year)");

/** Names of the electricity flows understood by the API. */
export const electricityFlowSchema = z.enum([
  "battery_charge",
  "battery_discharge",
  "battery_grid",
  "elec_total_gen",
  "elec_total_usage",
  "elec_feed_in",
  "elec_drawn",
  "elec_local",
  "elec_from_household",
  "elec_to_pv",
  "elec_usage",
]);

/** Metadata keys to embed in a response. */
export const embedMetadataSchema = z
  .array(idSchema)
  .max(MAX_ARRAY_ITEMS)
  .describe("Metadata keys to embed in the response; unknown keys are ignored");

/** Selector of devices, functionalities or tags. */
export const selectorSchema = idSchema.describe(
  "Tags, classes or 22-character ids separated by '|' and combined with OR; '*' matches any"
);

/** Path schema for one named parameter. */
export function pathShape(...names: readonly string[]): Record<string, z.ZodTypeAny> {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of names) {
    shape[name] = idSchema;
  }
  return shape;
}
