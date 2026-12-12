/**
 * Reusable Zod building blocks for AWS Directory Service style MCP schemas.
 *
 * Every field is bounded (max length, max items, finite numbers), so a hostile
 * tool call can never hand an unbounded value to the transport.
 */
import { z } from "zod";

/** Bounded free-form string. */
export function str(max: number): z.ZodString {
  return z.string().max(max);
}

/** Bounded non-empty string, used for credentials and names. */
export function req(max: number): z.ZodString {
  return z.string().min(1).max(max);
}

/** Opaque pagination token from a previous call. */
export function nextTokenField(): z.ZodString {
  return z.string().max(2048).describe("Opaque pagination token from a previous call.");
}

/** Page size of the `Limit` parameter; zero means the operation maximum. */
export function limitField(): z.ZodNumber {
  return z
    .number()
    .finite()
    .int()
    .min(0)
    .describe("Maximum number of items to return; zero means the operation maximum.");
}

/** Page size of the `Limit` parameter of paged operations (1-50). */
export function pageLimitField(): z.ZodNumber {
  return z
    .number()
    .finite()
    .int()
    .min(1)
    .max(50)
    .describe("Maximum number of items to return on one page (1-50).");
}

/** `NextToken` and `Limit` of a list operation. */
export function pagingFields(page = false): Record<string, z.ZodTypeAny> {
  return {
    NextToken: nextTokenField().optional(),
    Limit: (page ? pageLimitField() : limitField()).optional(),
  };
}

/** Schema of an operation whose only required field is the directory id. */
export function withDirectory(
  directoryId: z.ZodTypeAny,
  extra: Record<string, z.ZodTypeAny> = {}
): z.ZodTypeAny {
  return z.object({ DirectoryId: directoryId, ...extra });
}

/** Schema of an operation that takes no input parameters. */
export function emptyInput(): z.ZodTypeAny {
  return z.object({}).describe("This operation takes no input parameters.");
}

/** Largest number of items accepted in one array field. */
export const MAX_ARRAY_ITEMS = 100;
