/**
 * Bounded-input pre-flight shared by every MCP tool handler.
 *
 * Runs before any Zod work so hostile documents (oversized, deeply nested or
 * carrying prototype-pollution keys) are rejected in linear time.
 */
import { assertNoPollutionKeys, assertPayloadDepth, assertPayloadSize } from "./guard";

/** Rejects oversized, deeply nested or pollution-shaped tool input. */
export function assertBoundedInput(input: unknown): void {
  assertPayloadDepth(input);
  assertPayloadSize(input);
  assertNoPollutionKeys(input);
}
