import { z } from "zod";
import type { QueryParams } from "./client";

/** Maximum number of entries accepted in a free-form dictionary. */
const MAX_DICTIONARY_ENTRIES = 128;
/** Maximum length accepted for one dictionary entry. */
const MAX_DICTIONARY_VALUE = 4_096;
/** Maximum number of items accepted in one collection payload. */
export const MAX_COLLECTION_ITEMS = 1_000;
/** Keys that would pollute an object prototype if copied blindly. */
const FORBIDDEN_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

export const SERVER_NAME = "apisguru-apis-azure.com-machinelearningservices-runhistory-2019-09-30-swagger";
export const SERVER_VERSION = "0.0.1";

export const WORKSPACE_PATH =
  "/history/v1.0/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningServices/workspaces/{workspaceName}";
export const EXPERIMENT_ID_PATH = `${WORKSPACE_PATH}/experimentids/{experimentId}`;
export const EXPERIMENT_PATH = `${WORKSPACE_PATH}/experiments/{experimentName}`;
export const RUN_PATH = `${EXPERIMENT_PATH}/runs/{runId}`;
export const ARTIFACT_PATH = `${RUN_PATH}/artifacts`;

/** True when a dictionary key is safe to copy onto a plain object. */
function isSafeKey(key: string): boolean {
  return !FORBIDDEN_KEYS.has(key) && key.length <= 256 && !/[\r\n\0]/.test(key);
}

/** Bounded string schema factory (blocks oversized payloads and ReDoS inputs). */
export function boundedString(max: number): z.ZodString {
  return z.string().max(max);
}

/** Reject path separators and NUL bytes inside a single path segment. */
function noPathSeparators(value: string): boolean {
  return !/[/\\\u0000]/.test(value);
}

/** A string-keyed dictionary that refuses prototype-polluting keys. */
export const stringDictionarySchema = z
  .record(boundedString(MAX_DICTIONARY_VALUE))
  .refine(
    (value) => Object.keys(value).length <= MAX_DICTIONARY_ENTRIES && Object.keys(value).every(isSafeKey),
    "Unsafe dictionary key or too many entries"
  )
  .describe("Dictionary of string values");

const subscriptionIdSchema = boundedString(256)
  .min(1)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("The Azure Subscribe ID");

const resourceGroupNameSchema = boundedString(90)
  .min(1)
  .regex(/^[-\w.()]+$/)
  .describe("The Name of the resource group in which the workspace is located");

const workspaceNameSchema = boundedString(256)
  .min(1)
  .refine(noPathSeparators, "Workspace name must not contain path separators")
  .describe("The name of the workspace");

const experimentIdSchema = boundedString(256)
  .min(1)
  .refine(noPathSeparators, "Experiment id must not contain path separators")
  .describe("The identifier of the experiment");

export const experimentNameSchema = boundedString(256)
  .min(1)
  .refine(noPathSeparators, "Experiment name must not contain path separators")
  .describe("The experiment name");

export const runIdSchema = boundedString(256)
  .min(1)
  .regex(/^[a-zA-Z0-9][\w-]{0,255}$/)
  .describe("The identifier of the Run");

const metricIdSchema = boundedString(64).uuid().describe("The identifier for a Metric");

export const artifactPathSchema = boundedString(4_096).min(1).optional().describe("The Artifact Path");

export const continuationTokenSchema = boundedString(4_096)
  .min(1)
  .optional()
  .describe("The Continuation Token");

export const queryParamsSchema: z.ZodType<QueryParams> = z
  .object({
    continuationToken: boundedString(4_096)
      .optional()
      .describe("The continuation token to use for getting the next set of resources"),
    filter: boundedString(8_192).optional().describe("OData filter expression evaluated against each resource"),
    orderBy: boundedString(1_024).optional().describe("Comma separated list of resource properties to sort by"),
    top: z.number().int().min(0).optional().describe("The maximum number of items to include in the result"),
  })
  .strict();

export const workspaceInput = z
  .object({
    subscriptionId: subscriptionIdSchema.optional(),
    resourceGroupName: resourceGroupNameSchema,
    workspaceName: workspaceNameSchema,
  })
  .strict();

export const experimentIdInput = z
  .object({
    subscriptionId: subscriptionIdSchema.optional(),
    resourceGroupName: resourceGroupNameSchema,
    workspaceName: workspaceNameSchema,
    experimentId: experimentIdSchema,
  })
  .strict();

export const experimentInput = z
  .object({
    subscriptionId: subscriptionIdSchema.optional(),
    resourceGroupName: resourceGroupNameSchema,
    workspaceName: workspaceNameSchema,
    experimentName: experimentNameSchema,
  })
  .strict();

export const runInput = z
  .object({
    subscriptionId: subscriptionIdSchema.optional(),
    resourceGroupName: resourceGroupNameSchema,
    workspaceName: workspaceNameSchema,
    experimentName: experimentNameSchema,
    runId: runIdSchema,
  })
  .strict();

export const metricInput = z
  .object({
    subscriptionId: subscriptionIdSchema.optional(),
    resourceGroupName: resourceGroupNameSchema,
    workspaceName: workspaceNameSchema,
    experimentName: experimentNameSchema,
    metricId: metricIdSchema,
  })
  .strict();

export const artifactQueryInput = runInput
  .extend({ path: artifactPathSchema, continuationToken: continuationTokenSchema })
  .strict();

export const experimentQueryInput = experimentInput
  .extend({
    MergeStrategyType: z.enum(["Default", "None", "MergeToVector"]).optional().describe("The type of merge strategy"),
    MergeStrategyOptions: z
      .enum(["None", "ReportUnmergedMetricsValues"])
      .optional()
      .describe("Controls behavior of the merge strategy in certain cases"),
    "MergeStrategySettings.Version": boundedString(64).optional().describe("The strategy settings version"),
    "MergeStrategySettings.SelectMetrics": z
      .enum(["SelectAll", "SelectByFirstValueSchema", "SelectByFirstValueSchemaMergeNumericValues"])
      .optional()
      .describe("Defines how to select metrics when merging them together"),
  })
  .strict();
