/**
 * Generic Zod schema builders for table-driven MCP tool surfaces.
 *
 * The domain vocabulary of a field (its format, bounds, description) stays in
 * the package; only the assembly of a strict object schema from a parsed
 * operation row is shared here.
 */
import { z } from "zod";

/** Field name to schema map used by {@link operationInputSchema}. */
export type SchemaMap = Readonly<Record<string, z.ZodTypeAny>>;

/** Fallback schema of a field whose kind has no entry in the map. */
export function fallbackSchema(kind: string): z.ZodTypeAny {
  const described = `Value of the ${kind} field.`;
  return z.union([z.string(), z.number(), z.boolean()]).describe(described);
}

/** Resolves the schema of one field kind, falling back to a scalar union. */
export function schemaForKind(schemas: SchemaMap, kind: string): z.ZodTypeAny {
  return schemas[kind] ?? fallbackSchema(kind);
}

/**
 * Builds the input schema of one operation from its parsed fields: required
 * fields stay required, optional ones are wrapped in `.optional()`.
 */
export function operationInputSchema(
  fields: readonly { readonly name: string; readonly kind: string; readonly required: boolean }[],
  schemas: SchemaMap,
  describe: string
): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const field of fields) {
    const base = schemaForKind(schemas, field.kind);
    shape[field.name] = field.required ? base : base.optional();
  }
  return z.object(shape).describe(describe);
}

/** A bounded opaque string schema. */
export function boundedStringSchema(max: number, description: string): z.ZodTypeAny {
  return z.string().min(1).max(max).describe(description);
}

/** A 32 character lowercase hexadecimal service-assigned identifier. */
export function hexIdSchema(description: string): z.ZodTypeAny {
  return z
    .string()
    .regex(/^[0-9a-f]{32}$/)
    .describe(description);
}
