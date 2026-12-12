/** Bounded Zod schemas of the Meilisearch MCP tool surface. */
import { z } from "zod";
import { isUnsafeKey } from "./sdk";
import type { JsonValue, SearchParams, TaskParams } from "./client";

const MAX_STRING_LENGTH = 4_096;
const MAX_ARRAY_LENGTH = 10_000;
const MAX_DEPTH = 32;
const MAX_KEYS = 2_000;

/** Bounded string: caps length so oversized payloads cannot exhaust memory. */
const boundedString = z.string().max(MAX_STRING_LENGTH);

/** Union of string or number scalars accepted by query parameters. */
const scalar = z.union([boundedString, z.number().finite()]);

/** Strict guard rejecting keys that could rewrite an object prototype. */
const safeKey = z.string().refine((key) => !isUnsafeKey(key), {
  message: "Prototype pollution blocked for key",
});

/** Bounded JSON scalar. */
const jsonScalar = z.union([z.string().max(MAX_STRING_LENGTH), z.number().finite(), z.boolean(), z.null()]);

/** Bounded JSON value with explicit depth, key and array limits. */
const jsonValue: z.ZodType<JsonValue> = z.lazy(() =>
  z.union([
    jsonScalar,
    z.array(jsonValue).max(MAX_ARRAY_LENGTH),
    z.record(safeKey, jsonValue).refine((value) => Object.keys(value).length <= MAX_KEYS, {
      message: "Payload object exceeds the maximum key count",
    }),
  ])
);

function depthOf(value: unknown, depth = 0): number {
  if (depth > MAX_DEPTH) {
    return depth;
  }
  if (Array.isArray(value)) {
    let max = depth;
    for (const item of value) {
      max = Math.max(max, depthOf(item, depth + 1));
    }
    return max;
  }
  if (value !== null && typeof value === "object") {
    let max = depth;
    for (const item of Object.values(value as Record<string, unknown>)) {
      max = Math.max(max, depthOf(item, depth + 1));
    }
    return max;
  }
  return depth;
}

/** Bounded JSON document with an explicit nesting-depth ceiling. */
const boundedJson = jsonValue.refine((value) => depthOf(value) <= MAX_DEPTH, {
  message: "Payload nesting exceeds the maximum depth",
});

/** Schema of an operation without input. */
export const emptySchema = z.object({}).strict();

/** `offset` / `limit` pagination schema. */
export const paginationSchema = z
  .object({
    offset: scalar.optional().describe("Number of results to skip"),
    limit: scalar.optional().describe("Maximum number of results"),
  })
  .strict();

/** Document listing schema. */
export const documentsListSchema = z
  .object({
    limit: scalar.optional().describe("Maximum number of documents"),
    offset: scalar.optional().describe("Number of documents to skip"),
    fields: boundedString.optional().describe("Comma separated list of fields to return"),
  })
  .strict();

/** Document write schema shared by add/replace and add/update. */
export const documentsWriteSchema = z
  .object({
    body: z
      .array(z.record(safeKey, boundedJson))
      .max(MAX_ARRAY_LENGTH)
      .describe("Array of documents to add, replace or update"),
    primaryKey: boundedString.optional().describe("Primary key of the documents"),
    csvDelimiter: boundedString.max(8).optional().describe("Delimiter used when ingesting CSV payloads"),
  })
  .strict();

/** Single document read schema. */
export const documentFieldsSchema = z
  .object({
    fields: boundedString.optional().describe("Comma separated list of fields to return"),
  })
  .strict();

/** Generic JSON body schema. */
export const jsonBodySchema = z
  .object({
    body: boundedJson.describe("JSON request body sent verbatim to the API"),
  })
  .strict();

/** Array-of-strings body schema. */
export const stringArraySchema = z
  .object({
    body: z.array(boundedString).max(MAX_ARRAY_LENGTH).describe("Array of strings sent as the JSON request body"),
  })
  .strict();

/** Array-of-numbers body schema. */
export const numberArraySchema = z
  .object({
    body: z
      .array(z.number().finite())
      .max(MAX_ARRAY_LENGTH)
      .describe("Array of document identifiers to delete"),
  })
  .strict();

/** Distinct attribute schema. */
export const distinctAttributeSchema = z
  .object({
    value: boundedString.describe("Distinct attribute name, e.g. genre"),
  })
  .strict();

/** Synonym map schema. */
export const synonymsSchema = z
  .object({
    body: z
      .record(safeKey, z.array(boundedString).max(MAX_ARRAY_LENGTH))
      .refine((value) => Object.keys(value).length <= MAX_KEYS, {
        message: "Payload object exceeds the maximum key count",
      })
      .describe('Synonym map, e.g. { "hp": ["harry potter"] }'),
  })
  .strict();

/** Text body schema of the single document delete. */
export const textBodySchema = z.object({ body: boundedString.optional().describe("Raw text body") }).strict();

/** Full-text search query schema. */
export const searchQuerySchema = z
  .object({
    q: boundedString.optional().describe("Search query"),
    offset: scalar.optional().describe("Number of hits to skip"),
    limit: scalar.optional().describe("Maximum number of hits"),
    attributesToRetrieve: boundedString.optional().describe("Comma separated attributes to retrieve"),
    attributesToCrop: boundedString.optional().describe("Comma separated attributes to crop"),
    attributesToHighlight: boundedString.optional().describe("Comma separated attributes to highlight"),
    cropLength: scalar.optional().describe("Number of words kept when cropping"),
    cropMarker: boundedString.optional().describe("Marker inserted around cropped content"),
    filter: boundedString.optional().describe('Filter expression, e.g. genre="fantasy"'),
    showMatchesPosition: z.union([boundedString, z.boolean()]).optional().describe("Include match positions"),
    facets: boundedString.optional().describe("Comma separated facets to compute"),
    sort: boundedString.optional().describe("Comma separated attributes to sort on"),
    highlightPreTag: boundedString.optional().describe("Opening tag used for highlighting"),
    highlightPostTag: boundedString.optional().describe("Closing tag used for highlighting"),
    matchingStrategy: boundedString.optional().describe("Matching strategy: last or all"),
    page: scalar.optional().describe("Page number"),
    hitsPerPage: scalar.optional().describe("Hits per page"),
  })
  .strict();

/** Filter shape shared by the three task operations. */
export const taskFilterShape = {
  uids: boundedString.optional().describe("Comma separated task identifiers"),
  indexUids: boundedString.optional().describe("Comma separated index identifiers"),
  types: boundedString.optional().describe("Comma separated task types"),
  statuses: boundedString.optional().describe("Comma separated task statuses"),
  beforeEnqueuedAt: boundedString.optional().describe("Tasks enqueued before this date"),
  afterEnqueuedAt: boundedString.optional().describe("Tasks enqueued after this date"),
  beforeStartedAt: boundedString.optional().describe("Tasks started before this date"),
  afterStartedAt: boundedString.optional().describe("Tasks started after this date"),
  beforeFinishedAt: boundedString.optional().describe("Tasks finished before this date"),
  afterFinishedAt: boundedString.optional().describe("Tasks finished after this date"),
  canceledBy: boundedString.optional().describe("Only tasks canceled by this task"),
  limit: scalar.optional().describe("Maximum number of tasks"),
  from: scalar.optional().describe("Task identifier to start from"),
} as const;

/** Task filter schema. */
export const tasksSchema = z.object(taskFilterShape).strict();

/** Copies the defined entries of `source` onto `target` for `keys`. */
function project<T extends object>(source: Record<string, unknown>, keys: readonly string[]): T {
  const out: Record<string, unknown> = {};
  for (const key of keys) {
    const value = source[key];
    if (value !== undefined) {
      out[key] = value;
    }
  }
  return out as T;
}

/** Projects a parsed search schema onto the SDK search parameters. */
export function searchQuery(parsed: z.infer<typeof searchQuerySchema>): SearchParams {
  return project<SearchParams>(parsed, Object.keys(searchQuerySchema.shape));
}

/** Projects a parsed task schema onto the SDK task parameters. */
export function taskQuery(parsed: z.infer<typeof tasksSchema>): TaskParams {
  return project<TaskParams>(parsed, Object.keys(taskFilterShape));
}
