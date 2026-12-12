/**
 * Bounded JSON schema primitives shared by the Event Grid MCP server.
 *
 * Free-form provider payloads (property maps, tag maps, input-schema
 * mappings) must stay open enough for real Azure bodies yet bounded enough
 * that a hostile MCP caller cannot force unbounded recursion (stack overflow),
 * quadratic work, or a prototype-pollution merge. Every value built here is
 * depth-limited, size-limited and key-filtered.
 */
import { z } from "zod";

/** Maximum nesting depth of a free-form properties value. */
export const MAX_PROPERTY_DEPTH = 4;

/** Maximum number of keys accepted in a free-form object. */
export const MAX_PROPERTY_KEYS = 32;

/** Maximum number of items accepted in a free-form array. */
export const MAX_ARRAY_ITEMS = 64;

/** Maximum length of a free-form string value. */
export const MAX_VALUE_LENGTH = 4096;

/** Keys that can mutate an object prototype when merged or assigned. */
const FORBIDDEN_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

/** True when `key` could pollute an object prototype. */
export function isForbiddenKey(key: string): boolean {
  return FORBIDDEN_KEYS.has(key);
}

/** A bounded free-form object: limited keys, no prototype-pollution keys. */
export function boundedRecord<S extends z.ZodTypeAny>(valueSchema: S): z.ZodType<Record<string, z.infer<S>>> {
  return z
    .record(valueSchema)
    .refine((record) => Object.keys(record).length <= MAX_PROPERTY_KEYS, {
      message: `must have at most ${MAX_PROPERTY_KEYS} keys`,
    })
    .refine((record) => Object.keys(record).every((key) => !FORBIDDEN_KEYS.has(key)), {
      message: "must not contain __proto__/constructor/prototype keys",
    });
}

/**
 * Builds a JSON value schema that is exactly `depth` container levels deep.
 * Scalars are always allowed; containers only while depth remains, so a
 * hostile payload can never recurse further than the schema itself.
 */
export function boundedJsonValue(depth: number): z.ZodType<unknown> {
  const scalar = z.union([z.string().max(MAX_VALUE_LENGTH), z.number(), z.boolean(), z.null()]);
  if (depth <= 0) {
    return scalar;
  }
  return z.lazy(() =>
    z.union([
      scalar,
      z.array(boundedJsonValue(depth - 1)).max(MAX_ARRAY_ITEMS),
      boundedRecord(boundedJsonValue(depth - 1)),
    ])
  );
}

/** The bounded free-form value used for opaque provider payloads. */
export const boundedLooseValue: z.ZodType<unknown> = boundedJsonValue(MAX_PROPERTY_DEPTH);
