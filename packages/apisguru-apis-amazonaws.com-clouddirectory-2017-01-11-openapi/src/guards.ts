/** Zod refinements that keep MCP tool schemas hostile-input safe. */
import { z } from "zod";
import { MAX_INPUT_BYTES, isUnsafeKey } from "./safety";

/** Rejects strings containing CR, LF or NUL (header/log injection). */
export function hasNoControlChars(value: string): boolean {
  for (let index = 0; index < value.length; index += 1) {
    const code = value.charCodeAt(index);
    if (code === 10 || code === 13 || code === 0) {
      return false;
    }
  }
  return true;
}

/** Linear-time pattern matching strings free of CR, LF and NUL. */
const NO_CONTROL_CHARS = /^[^\r\n\0]*$/;
/** Linear-time pattern rejecting a leading dash (option-looking values). */
const NO_LEADING_DASH = /^[^-]/;

/**
 * Bounds a free-form JSON document so a huge or deeply nested payload cannot
 * exhaust memory or stack inside the SDK's recursive walk.
 */
export function isBoundedDocument(value: string): boolean {
  if (value.length > MAX_INPUT_BYTES) {
    return false;
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(value) as unknown;
  } catch {
    return false;
  }
  const stack: Array<{ node: unknown; depth: number }> = [{ node: parsed, depth: 0 }];
  let visited = 0;
  while (stack.length > 0) {
    const item = stack.pop();
    if (item === undefined) {
      continue;
    }
    visited += 1;
    if (visited > 50_000 || item.depth > 20) {
      return false;
    }
    if (Array.isArray(item.node)) {
      for (const child of item.node) {
        stack.push({ node: child, depth: item.depth + 1 });
      }
    } else if (item.node !== null && typeof item.node === "object") {
      for (const [key, child] of Object.entries(item.node as Record<string, unknown>)) {
        if (isUnsafeKey(key)) {
          return false;
        }
        stack.push({ node: child, depth: item.depth + 1 });
      }
    }
  }
  return true;
}

/**
 * A single-line identifier: no CR/LF/NUL and no leading dash.
 *
 * Both checks are anchored, linear-time patterns so a long hostile string
 * cannot trigger backtracking.
 */
export function safeTokenSchema(maxLength: number, description: string): z.ZodString {
  return z
    .string()
    .min(1)
    .max(maxLength)
    .regex(NO_CONTROL_CHARS, { message: "Must not contain control characters" })
    .regex(NO_LEADING_DASH, { message: "Must not start with a dash" })
    .describe(description);
}

/** A JSON document string with size and nesting limits. */
export function boundedJsonSchema(description: string): z.ZodEffects<z.ZodString, string, string> {
  return z
    .string()
    .min(1)
    .max(MAX_INPUT_BYTES)
    .refine(isBoundedDocument, { message: "Must be a bounded JSON document" })
    .describe(description);
}
