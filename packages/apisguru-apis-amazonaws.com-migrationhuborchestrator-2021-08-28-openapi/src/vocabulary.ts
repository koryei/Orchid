/**
 * Zod vocabulary of the Migration Hub Orchestrator tool surface.
 *
 * Every schema is hostile-input safe: strings, arrays and records are length
 * bounded and prototype-polluting keys are rejected before parsing.
 */
import { z } from "zod";
import { safeRecord } from "@factory/core/kits/apisguru-apis-amazonaws.com-migrationhuborchestrator-2021-08-28-openapi/mcp-kit";

/** A migration workflow, step group or step ID. */
export const idSchema = z
  .string()
  .min(1)
  .max(100)
  .regex(/^[a-zA-Z0-9-]+$/)
  .describe("A migration workflow, step group or step ID (alphanumerics and hyphens).");

/** A resource name of 1-100 characters. */
export const nameSchema = z.string().min(1).max(100).describe("A resource name of 1-100 characters.");

/** An optional description. */
export const descriptionSchema = z
  .string()
  .max(500)
  .describe("An optional description of at most 500 characters.");

/** A pagination token from a previous truncated response. */
export const nextTokenSchema = z
  .string()
  .min(1)
  .max(2048)
  .describe("Pagination token obtained from a previous truncated list response.");

/** The page size of a list operation. */
export const maxResultsSchema = z
  .number()
  .int()
  .min(0)
  .max(100)
  .describe("Maximum number of results to return, between 0 and 100.");

/** The ARN of a Migration Hub Orchestrator resource. */
export const resourceArnSchema = z
  .string()
  .min(20)
  .max(2048)
  .regex(
    /^arn:aws:migrationhub-orchestrator:[a-z0-9-]{1,32}:[0-9]{1,20}:workflow\/[A-Za-z0-9._/-]{1,512}$/
  )
  .describe(
    "The ARN of the resource, e.g. arn:aws:migrationhub-orchestrator:us-east-1:123456789012:workflow/wf-1234."
  );

/** A map of tag keys to tag values. */
export const tagMapSchema = safeRecord(
  z.string().min(1).max(128),
  z.string().max(256),
  "A collection of labels, in the form of key:value pairs."
);

/** The tag keys to delete. */
export const tagKeysSchema = z
  .array(z.string().min(1).max(128))
  .min(1)
  .max(50)
  .describe("One or more tag keys. Specify only the tag keys, not the tag values.");

/** A list of string values. */
export const stringListSchema = z
  .array(z.string().max(100))
  .max(100)
  .describe("A list of string values.");

/** The action type of a step. */
export const stepActionTypeSchema = z
  .enum(["MANUAL", "AUTOMATED"])
  .describe("The action type of the step.");

/** The status of a step. */
export const stepStatusSchema = z
  .enum([
    "AWAITING_DEPENDENCIES",
    "READY",
    "IN_PROGRESS",
    "COMPLETED",
    "FAILED",
    "PAUSED",
    "USER_ATTENTION_REQUIRED",
  ])
  .describe("The status of the step.");

/** The status of a migration workflow. */
export const workflowStatusSchema = z
  .enum([
    "CREATING",
    "NOT_STARTED",
    "CREATION_FAILED",
    "STARTING",
    "IN_PROGRESS",
    "WORKFLOW_FAILED",
    "PAUSED",
    "PAUSING",
    "PAUSING_FAILED",
    "USER_ATTENTION_REQUIRED",
    "DELETING",
    "DELETION_FAILED",
    "DELETED",
    "COMPLETED",
  ])
  .describe("The status of the migration workflow.");

/** A value supplied to a workflow step input parameter. */
export const stepInputSchema = z
  .object({
    integerValue: z.number().int().optional(),
    stringValue: z.string().max(100).optional(),
    listOfStringsValue: stringListSchema.optional(),
    mapOfStringValue: tagMapSchema.optional(),
  })
  .describe("A value supplied to a workflow step input parameter.");

/** The input parameters of a workflow, keyed by parameter name. */
export const inputParametersSchema = safeRecord(
  z.string().min(1).max(100),
  stepInputSchema,
  "The input parameters required by the workflow, keyed by parameter name."
);

/** The script location for a particular operating system. */
export const platformScriptKeySchema = z
  .object({
    linux: z.string().max(1024).optional(),
    windows: z.string().max(1024).optional(),
  })
  .describe("The script location for a particular operating system.");

/** The command to run on a particular operating system. */
export const platformCommandSchema = z
  .object({
    linux: z.string().max(4096).optional(),
    windows: z.string().max(4096).optional(),
  })
  .describe("The command to run on a particular operating system.");

/** The custom script configuration of a step. */
export const automationConfigurationSchema = z
  .object({
    scriptLocationS3Bucket: z.string().max(63).optional(),
    scriptLocationS3Key: platformScriptKeySchema.optional(),
    command: platformCommandSchema.optional(),
    runEnvironment: z.enum(["AWS", "ONPREMISE"]).optional(),
    targetType: z.enum(["SINGLE", "ALL", "NONE"]).optional(),
  })
  .describe("The custom script to run tests on source or target environments.");

/** An output produced by a workflow step. */
export const stepOutputSchema = z
  .object({
    name: z.string().min(1).max(100).optional(),
    dataType: z.enum(["STRING", "INTEGER", "STRINGLIST", "STRINGMAP"]).optional(),
    required: z.boolean().optional(),
    value: z
      .object({
        integerValue: z.number().int().optional(),
        stringValue: z.string().max(100).optional(),
        listOfStringValue: stringListSchema.optional(),
      })
      .optional(),
  })
  .describe("An output produced by a workflow step.");

/** The outputs of a step. */
export const outputsSchema = z.array(stepOutputSchema).max(100).describe("The outputs of a step.");

/** Field schema by request-body or query field name. */
export const FIELD_SCHEMAS: Readonly<Record<string, z.ZodTypeAny>> = {
  id: idSchema,
  name: nameSchema,
  templateId: nameSchema,
  stepGroupId: idSchema,
  workflowId: idSchema,
  resourceArn: resourceArnSchema,
  description: descriptionSchema,
  applicationConfigurationId: nameSchema,
  inputParameters: inputParametersSchema,
  stepTargets: stringListSchema,
  stepTarget: stringListSchema,
  tags: tagMapSchema,
  tagKeys: tagKeysSchema,
  stepActionType: stepActionTypeSchema,
  workflowStepAutomationConfiguration: automationConfigurationSchema,
  outputs: outputsSchema,
  previous: stringListSchema,
  next: stringListSchema,
  status: stepStatusSchema,
  maxResults: maxResultsSchema,
  nextToken: nextTokenSchema,
  adsApplicationConfigurationName: nameSchema,
};

export type { z };
