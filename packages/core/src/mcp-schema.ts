/**
 * Generic Zod schema builders for generated MCP tool surfaces.
 *
 * The domain vocabulary of a parameter (its format, bounds and description)
 * stays in the package; only the assembly of a strict object schema from
 * required path parameters and optional query parameters is shared here.
 */
import { z } from "zod";

/** Parameter name to schema map used by {@link paramObjectSchema}. */
export type SchemaMap = Readonly<Record<string, z.ZodTypeAny>>;

/**
 * Builds the input schema of one operation: required parameters stay required,
 * optional ones are wrapped in `.optional()`.
 */
export function paramObjectSchema(required: SchemaMap, optional: SchemaMap): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const [name, schema] of Object.entries(required)) {
    shape[name] = schema;
  }
  for (const [name, schema] of Object.entries(optional)) {
    shape[name] = schema.optional();
  }
  return z.object(shape);
}

/** A 32 character lowercase hexadecimal service-assigned identifier. */
export function hexIdSchema(description: string): z.ZodTypeAny {
  return z.string().regex(/^[0-9a-f]{32}$/).describe(description);
}

/** A bounded opaque token. */
export function boundedStringSchema(max: number, description: string): z.ZodTypeAny {
  return z.string().min(1).max(max).describe(description);
}
