import { z } from "zod";
import type {
  ArtifactPathList,
  BaseEvent,
  BatchAddOrModifyRunRequest,
  BatchEventCommand,
  BatchMetric,
  CreateRun,
  DeleteTagsCommand,
  Metric,
  ModifyExperiment,
} from "./client";
import {
  MAX_COLLECTION_ITEMS,
  boundedString,
  continuationTokenSchema,
  experimentInput,
  runIdSchema,
  runInput,
  stringDictionarySchema,
} from "./schemas";

export const modifyExperimentSchema: z.ZodType<ModifyExperiment> = z
  .object({
    archive: z.boolean().optional().describe("Whether to archive the experiment"),
    description: boundedString(8_192).optional().describe("The experiment description"),
    tags: stringDictionarySchema.optional(),
  })
  .strict();

export const deleteTagsCommandSchema: z.ZodType<DeleteTagsCommand> = z
  .object({
    tags: z
      .array(boundedString(256))
      .max(MAX_COLLECTION_ITEMS)
      .optional()
      .describe("The requested tags list to be deleted"),
  })
  .strict();

export const baseEventSchema: z.ZodType<BaseEvent> = z
  .object({
    data: z.record(z.unknown()).optional(),
    name: boundedString(256).optional(),
    timestamp: boundedString(64).optional().describe("ISO-8601 timestamp of the event"),
  })
  .strict();

export const batchEventCommandSchema: z.ZodType<BatchEventCommand> = z
  .object({
    events: z.array(baseEventSchema).max(MAX_COLLECTION_ITEMS).optional().describe("The events to post"),
  })
  .strict();

export const createRunSchema: z.ZodType<CreateRun> = z
  .object({
    cancelUri: boundedString(2_048).optional(),
    dataContainerId: boundedString(256).optional(),
    description: boundedString(8_192).optional(),
    diagnosticsUri: boundedString(2_048).optional(),
    endTimeUtc: boundedString(64).optional(),
    heartbeatEnabled: z.boolean().optional(),
    hidden: z.boolean().optional(),
    name: boundedString(256).optional(),
    parentRunId: boundedString(256).optional(),
    properties: stringDictionarySchema.optional(),
    runId: runIdSchema.optional(),
    runType: boundedString(256).optional(),
    scriptName: boundedString(1_024).optional(),
    startTimeUtc: boundedString(64).optional(),
    status: boundedString(64).optional(),
    tags: stringDictionarySchema.optional(),
    target: boundedString(1_024).optional(),
  })
  .strict();

export const batchAddOrModifyRunRequestSchema: z.ZodType<BatchAddOrModifyRunRequest> = z
  .object({
    runs: z.array(createRunSchema).max(MAX_COLLECTION_ITEMS).optional().describe("The runs to add or modify"),
  })
  .strict();

export const metricSchema: z.ZodType<Metric> = z
  .object({
    cells: z.array(z.record(z.unknown())).max(MAX_COLLECTION_ITEMS).optional(),
    createdUtc: boundedString(64).optional(),
    dataContainerId: boundedString(256).optional(),
    dataLocation: boundedString(2_048).optional(),
    description: boundedString(8_192).optional(),
    label: boundedString(256).optional(),
    metricId: boundedString(256).optional(),
    metricType: boundedString(64).optional(),
    name: boundedString(256).optional(),
    numCells: z.number().int().optional(),
    schema: z
      .object({
        numProperties: z.number().int().optional(),
        properties: z
          .array(
            z
              .object({
                name: boundedString(256).optional(),
                propertyId: boundedString(256).optional(),
                type: boundedString(64).optional(),
              })
              .strict()
          )
          .max(MAX_COLLECTION_ITEMS)
          .optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

export const batchMetricSchema: z.ZodType<BatchMetric> = z
  .object({
    values: z.array(metricSchema).max(MAX_COLLECTION_ITEMS).optional().describe("The metrics to post"),
  })
  .strict();

export const artifactPathListSchema: z.ZodType<ArtifactPathList> = z
  .object({
    paths: z
      .array(z.object({ path: boundedString(4_096) }).strict())
      .max(MAX_COLLECTION_ITEMS)
      .describe("List of Artifact Paths"),
  })
  .strict();

export const runChildrenQuerySchema = runInput
  .extend({
    $filter: boundedString(8_192).optional().describe("Allows for filtering the collection of resources"),
    $continuationtoken: continuationTokenSchema,
    $orderby: z.array(boundedString(256)).max(64).optional().describe("The list of resource properties to sort by"),
    $sortorder: z.enum(["Asc", "Desc"]).optional().describe("The sort order of the returned resources"),
    $top: z.number().int().min(0).optional().describe("The maximum number of items to include in the result"),
    $count: z.boolean().optional().describe("Whether to include a count of the matching resources"),
  })
  .strict();

/** Tags-only payload of the run tag deletion tool. */
export const runTagsSchema = runInput
  .extend({ tags: z.array(boundedString(256)).describe("The requested tags list to be deleted") })
  .strict();

/** Query payload shared by the experiment and run query tools. */
export const experimentBodyInput = experimentInput;
