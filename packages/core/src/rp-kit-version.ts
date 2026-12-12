/**
 * Optional RFC 3339 API-version query parameter, bounded and anchored so a
 * pathological input is rejected without backtracking.
 */
import { z } from "zod";

/** Schema of the `apiVersion` query parameter, defaulting to the spec version. */
export function rpKitApiVersionSchema(defaultVersion: string): z.ZodTypeAny {
  return z
    .string()
    .min(1)
    .max(32)
    .regex(/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/, "api-version must look like YYYY-MM-DD")
    .optional()
    .describe(`Client API version query parameter, defaults to ${defaultVersion}`);
}
