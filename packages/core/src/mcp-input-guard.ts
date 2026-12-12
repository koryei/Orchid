/**
 * Shared input guards for MCP tool servers.
 *
 * Raw tool input is untrusted: it is bounded in size and depth, stripped of
 * prototype-mutating keys and only then handed to a tool's Zod schema.
 */
import { z } from "zod";
import { MAX_PAYLOAD_DEPTH, sanitizeJsonValue } from "./secure-payload";

/** Largest accepted MCP tool input, in characters of JSON. */
export const MAX_MCP_INPUT_BYTES = 262_144;
/** Longest accepted pagination token. */
export const MAX_TOKEN_LENGTH = 512;
/** Maximum object nesting accepted by any tool input. */
export const MCP_MAX_DEPTH = MAX_PAYLOAD_DEPTH;

const UNSAFE_SEQUENCE = /\.\.|%2e|%2f|%5c|\\|[\u0000-\u001f\u007f]/i;

/** Rejects dot segments, encoded slashes and control characters in identifiers. */
export function isSafeIdentifier(value: string): boolean {
  return !UNSAFE_SEQUENCE.test(value);
}

/**
 * Validates raw MCP input before it reaches any Zod schema or handler:
 * bounded size, bounded depth, no prototype-mutating keys.
 */
export function assertSafeMcpInput(input: unknown): unknown {
  let serialized: string;
  try {
    serialized = JSON.stringify(input) ?? "";
  } catch {
    throw new Error("MCP input must be JSON serializable");
  }
  if (serialized.length > MAX_MCP_INPUT_BYTES) {
    throw new Error("MCP input exceeds maximum size");
  }
  return sanitizeJsonValue(input, 0);
}

/** Parses raw input with a tool schema after the structural guards ran. */
export function parseToolInput<S extends z.ZodTypeAny>(schema: S, input: unknown): z.infer<S> {
  const guarded = assertSafeMcpInput(input);
  return schema.parse(guarded) as z.infer<S>;
}
