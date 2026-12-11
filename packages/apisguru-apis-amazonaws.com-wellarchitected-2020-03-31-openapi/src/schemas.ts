/**
 * Zod schemas for the MCP tool surface.
 *
 * Every schema is derived from the parameter's name and from whether the
 * parameter is a required path parameter or an optional query parameter, so
 * the whole surface needs a handful of primitives rather than one hand written
 * schema per operation.
 */
import { z } from "zod";

const HEX_ID = z
  .string()
  .regex(/^[0-9a-f]{32}$/)
  .describe("32 character hexadecimal ID assigned by the service.");

const PROFILE_ARN = z
  .string()
  .max(2084)
  .regex(/^arn:aws[-a-z]*:wellarchitected:[a-z]{2}(-gov)?-[a-z]+-\d:\d{12}:profile\/[a-z0-9]+$/)
  .describe("ARN of a profile.");

const ARN_TEXT = z.string().min(1).max(2048).describe("ARN of a workload, lens or profile.");

const TOKEN = z.string().min(1).max(2048).describe("Opaque idempotency or pagination token.");

/** Schema for one parameter, chosen by the parameter's name. */
export function paramSchema(name: string, optional: boolean): z.ZodTypeAny {
  let schema: z.ZodTypeAny;
  if (name === "WorkloadId" || name === "ShareId" || name === "ShareInvitationId") {
    schema = HEX_ID;
  } else if (name === "ProfileArn") {
    schema = PROFILE_ARN;
  } else if (name === "LensArn" || name === "WorkloadArn") {
    schema = ARN_TEXT;
  } else if (name === "MilestoneNumber") {
    schema = z.number().int().min(1).max(100).describe("Milestone number, 1 to 100.");
  } else if (name === "MaxResults") {
    schema = z.number().int().min(1).describe("Maximum number of results to return.");
  } else if (name === "ClientRequestToken") {
    schema = TOKEN;
  } else if (name === "NextToken") {
    schema = z.string().describe("Opaque pagination token from a truncated response.");
  } else if (name === "LensAlias") {
    schema = z.string().min(1).max(128).describe("Alias or ARN of a lens.");
  } else if (name === "PillarId") {
    schema = z.string().min(1).max(64).describe("ID of a pillar, for example security.");
  } else if (name === "QuestionId") {
    schema = z.string().min(1).max(128).describe("ID of a Well-Architected question.");
  } else {
    schema = z.string().max(1024).describe(`Value of ${name}.`);
  }
  return optional ? schema.optional() : schema;
}

/** Input schema of one operation: required path parameters and optional query parameters. */
export function rowSchema(pathNames: readonly string[], query: readonly string[]): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of pathNames) {
    shape[name] = paramSchema(name, false);
  }
  for (const name of query) {
    shape[name] = paramSchema(name, true);
  }
  return z.object(shape);
}

/** Schema of a parameter bag that only carries optional filters. */
export const filterSchema: z.ZodTypeAny = z.record(z.string(), z.unknown());
