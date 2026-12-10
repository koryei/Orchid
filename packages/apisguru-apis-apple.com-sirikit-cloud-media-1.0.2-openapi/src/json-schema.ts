/**
 * Minimal Zod to JSON Schema projection used for MCP `tools/list` metadata.
 *
 * The MCP protocol advertises tool inputs as JSON Schema while this package
 * validates with Zod, so the two representations are kept in sync here.
 */
import { z } from "zod";

/** Projects a Zod schema onto the JSON Schema subset used by MCP tool listings. */
export function toJsonSchema(schema: z.ZodTypeAny): unknown {
  const def = (schema as unknown as { _def: { typeName?: string } })._def;
  const typeName = def.typeName ?? "";
  if (typeName === "ZodObject") {
    const shape = (schema as unknown as { shape: Record<string, z.ZodTypeAny> }).shape;
    const properties: Record<string, unknown> = {};
    const required: string[] = [];
    for (const [key, child] of Object.entries(shape)) {
      properties[key] = toJsonSchema(child);
      if (!child.isOptional()) required.push(key);
    }
    return { type: "object", properties, required, additionalProperties: false };
  }
  if (typeName === "ZodOptional" || typeName === "ZodNullable" || typeName === "ZodDefault") {
    return toJsonSchema((def as unknown as { innerType: z.ZodTypeAny }).innerType);
  }
  if (typeName === "ZodArray") {
    return { type: "array", items: toJsonSchema((def as unknown as { type: z.ZodTypeAny }).type) };
  }
  if (typeName === "ZodEnum") {
    return { type: "string", enum: (schema as unknown as { options: string[] }).options };
  }
  if (typeName === "ZodLiteral") {
    const value = (schema as unknown as { value: unknown }).value;
    return { const: value, type: typeof value };
  }
  if (typeName === "ZodNumber") {
    return { type: "number" };
  }
  if (typeName === "ZodBoolean") {
    return { type: "boolean" };
  }
  if (typeName === "ZodRecord") {
    return { type: "object", additionalProperties: true };
  }
  if (typeName === "ZodUnion") {
    const options = (def as unknown as { options: z.ZodTypeAny[] }).options;
    return { anyOf: options.map((option) => toJsonSchema(option)) };
  }
  const described = schema.description;
  return described ? { type: "string", description: described } : { type: "string" };
}
