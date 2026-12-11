import { z } from "zod";
import { isBoundedJson, isUnsafeKey } from "./security";

/** Longest accepted free-form MCP string argument. */
export const MAX_MCP_STRING = 4_096;

/**
 * Bounded string schema: refuses ReDoS-sized payloads and control characters.
 * Patterns are never compiled from user input, so no backtracking can occur.
 */
export const safeString = (): z.ZodString =>
  z
    .string()
    .max(MAX_MCP_STRING)
    .regex(/^[^\r\n\u0000]*$/, "Control characters are not allowed");

/** Bounded, non-empty string. */
export const safeText = (): z.ZodString =>
  z
    .string()
    .min(1)
    .max(MAX_MCP_STRING)
    .regex(/^[^\r\n\u0000]*$/, "Control characters are not allowed");

/** Bounded string used for path parameters (single safe segment). */
export const safeSegment = (): z.ZodType<string> =>
  z
    .string()
    .min(1)
    .max(MAX_MCP_STRING)
    .regex(/^[^\r\n\u0000]*$/, "Control characters are not allowed")
    .refine(
      (value) => value !== "." && value !== ".." && !value.includes(".."),
      "Path parameter must be a single safe segment"
    )
    .refine((value) => !/[/\\]/.test(value), "Path parameter must be a single safe segment")
    .refine((value) => !/%2e|%2f|%5c/i.test(value), "Path parameter must be a single safe segment");

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * Bounded tag record. Checked on the raw input with `z.custom`, before any
 * record merge could copy a `__proto__` key onto a prototype slot.
 */
export const safeTags = (): z.ZodType<Record<string, string>> =>
  z.custom<Record<string, string>>(
    (value) =>
      isPlainRecord(value) &&
      Object.keys(value).length <= 256 &&
      Object.entries(value).every(
        ([key, item]) =>
          key.length <= 128 &&
          !isUnsafeKey(key) &&
          typeof item === "string" &&
          item.length <= 1024 &&
          !/[\r\n\u0000]/.test(item)
      ),
    "Unsafe or oversized tags"
  );

/** Bounded free-form properties record, checked for pollution keys and depth. */
export const safeProperties = (): z.ZodType<Record<string, unknown>> =>
  z.custom<Record<string, unknown>>(
    (value) =>
      isPlainRecord(value) &&
      Object.keys(value).every((key) => !isUnsafeKey(key)) &&
      isBoundedJson(value),
    "Properties payload is unsafe, too large or too deeply nested"
  );
