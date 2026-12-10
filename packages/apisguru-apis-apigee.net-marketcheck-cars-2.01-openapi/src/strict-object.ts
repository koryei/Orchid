import { z } from "zod";

/**
 * Build a strict Zod object schema from a field map: unknown keys are rejected
 * and the inferred type keeps every declared field.
 */
export function obj<T extends z.ZodRawShape>(fields: T): z.ZodObject<T, "strict"> {
  return z.object(fields).strict();
}
