/**
 * Hardening layer around the MCP tool schemas.
 *
 * Tool input arrives from an untrusted caller, so it is bounded (size, depth,
 * entry count) and prototype-safe before a Zod schema ever sees it. That makes
 * ReDoS / oversized payload / deep-nesting denial of service and prototype
 * pollution impossible regardless of the individual schema.
 */
import { z } from "zod";
import { checkBounds, sanitizePayload } from "./security";

/** Largest serialised tool input accepted, in characters. */
export const MAX_TOOL_INPUT_CHARS = 65536;

/**
 * Bounds raw tool input without mutating it.
 *
 * @throws Error when the input is oversized, too deep or too wide.
 */
export function assertToolInputBounds(input: unknown): void {
  if (typeof input === "string" && input.length > MAX_TOOL_INPUT_CHARS) {
    throw new Error("Rejected oversized tool input");
  }
  let serialized: string;
  try {
    serialized = JSON.stringify(input) ?? "";
  } catch {
    throw new Error("Rejected unserialisable tool input");
  }
  if (serialized.length > MAX_TOOL_INPUT_CHARS) {
    throw new Error("Rejected oversized tool input");
  }
  const reason = checkBounds(input);
  if (reason !== null) {
    throw new Error(`Rejected tool input: ${reason}`);
  }
}

/**
 * Validates `input` against `schema` after stripping prototype-polluting keys
 * and enforcing the input bounds.
 *
 * @throws Error when the bounds are exceeded or the schema rejects the input.
 */
export function parseToolInput<S extends z.ZodTypeAny>(schema: S, input: unknown): z.infer<S> {
  assertToolInputBounds(input);
  const parsed = schema.safeParse(sanitizePayload(input));
  if (!parsed.success) {
    throw new Error(`Invalid tool input: ${parsed.error.issues.map((i) => i.path.join(".")).join(", ")}`);
  }
  return parsed.data as z.infer<S>;
}
