/**
 * Zod schemas for the MCP tool surface.
 *
 * Every schema is derived from the parameter's name and from whether the
 * parameter is a required path parameter or an optional query parameter, so
 * the whole surface needs a handful of primitives rather than one hand written
 * schema per operation. The object assembly itself lives in `@factory/core`.
 */
import { z } from "zod";
import { boundedStringSchema, hexIdSchema, paramObjectSchema } from "@factory/core";

const HEX_ID = hexIdSchema("32 character hexadecimal ID assigned by the service.");

const PROFILE_ARN = z
  .string()
  .max(2084)
  .regex(/^arn:aws[-a-z]*:wellarchitected:[a-z]{2}(-gov)?-[a-z]+-\d:\d{12}:profile\/[a-z0-9]+$/)
  .describe("ARN of a profile.");

const ARN_TEXT = boundedStringSchema(2048, "ARN of a workload, lens or profile.");
const TOKEN = boundedStringSchema(2048, "Opaque idempotency or pagination token.");

/** Named schemas of the parameters that carry a documented format. */
const NAMED: Readonly<Record<string, z.ZodTypeAny>> = {
  WorkloadId: HEX_ID,
  ShareId: HEX_ID,
  ShareInvitationId: HEX_ID,
  ProfileArn: PROFILE_ARN,
  LensArn: ARN_TEXT,
  WorkloadArn: ARN_TEXT,
  MilestoneNumber: z.number().int().min(1).max(100).describe("Milestone number, 1 to 100."),
  MaxResults: z.number().int().min(1).describe("Maximum number of results to return."),
  ClientRequestToken: TOKEN,
  NextToken: z.string().describe("Opaque pagination token from a truncated response."),
  LensAlias: z.string().min(1).max(128).describe("Alias or ARN of a lens."),
  PillarId: z.string().min(1).max(64).describe("ID of a pillar, for example security."),
  QuestionId: z.string().min(1).max(128).describe("ID of a Well-Architected question."),
};

/** Schema for one parameter, chosen by the parameter's name. */
export function paramSchema(name: string, optional: boolean): z.ZodTypeAny {
  const schema = NAMED[name] ?? z.string().max(1024).describe(`Value of ${name}.`);
  return optional ? schema.optional() : schema;
}

/** Input schema of one operation: required path parameters and optional query parameters. */
export function rowSchema(pathNames: readonly string[], query: readonly string[]): z.ZodTypeAny {
  const required: Record<string, z.ZodTypeAny> = {};
  const optional: Record<string, z.ZodTypeAny> = {};
  for (const name of pathNames) {
    required[name] = paramSchema(name, false);
  }
  for (const name of query) {
    optional[name] = paramSchema(name, true);
  }
  return paramObjectSchema(required, optional);
}

/** Schema of a parameter bag that only carries optional filters. */
export const filterSchema: z.ZodTypeAny = z.record(z.string(), z.unknown());
