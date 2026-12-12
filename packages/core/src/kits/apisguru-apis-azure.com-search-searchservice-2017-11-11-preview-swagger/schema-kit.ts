/**
 * Bounded Zod primitives shared by the MCP tool schemas.
 *
 * Kept in its own module so the per-operation body schemas and the tool
 * catalogue can both import them without a circular module graph.
 */
import { z } from "zod";

/** Hard caps that keep hostile MCP payloads from exhausting memory or the stack. */
export const MAX_STRING_LENGTH = 8192;
export const MAX_ARRAY_LENGTH = 512;
export const MAX_SCHEMA_DEPTH = 42;
const POLLUTION_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

/** A bounded string: rejects oversize payloads and control characters early. */
export const boundedString = z
  .string()
  .max(MAX_STRING_LENGTH)
  .regex(/^[^\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]*$/);

/** Recursively reject prototype-pollution keys and excessively deep input. */
export function assertNoPollution(value: unknown, depth = 0): void {
  if (depth > MAX_SCHEMA_DEPTH) {
    throw new Error("Input nesting too deep");
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      assertNoPollution(item, depth + 1);
    }
    return;
  }
  if (value === null || typeof value !== "object") {
    return;
  }
  for (const key of Object.keys(value)) {
    if (POLLUTION_KEYS.has(key)) {
      throw new Error(`Prototype pollution key rejected: ${key}`);
    }
    assertNoPollution((value as Record<string, unknown>)[key], depth + 1);
  }
}

/** A record whose keys are validated for prototype pollution first. */
export const safeRecord = z.preprocess((value: unknown) => {
  assertNoPollution(value);
  return value;
}, z.record(z.unknown()));
