/**
 * Zod schema fragments shared by generated MCP tool surfaces: strict object
 * assembly, bounded JSON bodies, bounded identifiers and prototype-safe issue
 * paths.
 */
import { z } from "zod";

/** Build a Zod object schema that rejects unknown keys. */
export function rpKitStrictObject<T extends z.ZodRawShape>(shape: T): z.ZodObject<T, "strict"> {
  return z.object(shape).strict();
}

/** Maximum number of keys accepted in a JSON request body. */
export const RP_KIT_MAX_BODY_KEYS = 128;

/** A JSON object body schema bounded in key count. */
export function rpKitJsonObjectSchema(description: string): z.ZodTypeAny {
  return z
    .record(z.string(), z.unknown())
    .refine((value) => Object.keys(value).length <= RP_KIT_MAX_BODY_KEYS, "JSON request body has too many keys")
    .describe(description);
}

/** Normalise a Zod issue path so prototype-polluting keys are never echoed. */
export function rpKitIssuePath(path: ReadonlyArray<string | number>): string {
  if (path.length === 0) {
    return "input";
  }
  return path
    .map((part) => (typeof part === "number" ? `[${part}]` : String(part).replace(/[^\w-]/g, "_")))
    .join(".");
}

/** Serialise a value without recursing forever on circular structures. */
export function rpKitSafeStringify(value: unknown): string {
  if (value === undefined) {
    return "null";
  }
  if (typeof value === "string") {
    return value;
  }
  const seen = new Set<object>();
  try {
    return JSON.stringify(value, (_key, inner: unknown) => {
      if (inner === null || typeof inner !== "object") {
        return inner;
      }
      if (seen.has(inner)) {
        return "[Circular]";
      }
      seen.add(inner);
      if (Array.isArray(inner)) {
        return inner;
      }
      const plain: Record<string, unknown> = {};
      for (const [key, entry] of Object.entries(inner as Record<string, unknown>)) {
        plain[key] = entry;
      }
      return plain;
    });
  } catch {
    return "[Unserializable]";
  }
}
