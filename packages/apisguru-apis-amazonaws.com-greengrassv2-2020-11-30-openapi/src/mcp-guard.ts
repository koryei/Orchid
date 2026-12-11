/**
 * Guarded MCP tool execution for the Greengrass V2 MCP server.
 *
 * Wraps a tool handler so that untrusted input is measured against the hard
 * limits in `guard.ts` before Zod ever touches it. This keeps the schemas
 * honest (no catastrophic backtracking on hostile strings) and refuses
 * prototype-mutating payloads outright.
 */
import { assertSafeInput } from "./guard";

/** Runs `parse` over `input` only after the structural safety checks pass. */
export function guardedParse<T>(input: unknown, parse: (value: unknown) => T): T {
  assertSafeInput(input, "MCP tool input");
  return parse(input);
}

/** Re-exported so tools can share one check without importing guard directly. */
export { assertSafeInput };
