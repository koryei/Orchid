/**
 * Guarded entry point for the semantic MCP server.
 *
 * Tool input arrives from a language model, so it is untrusted: it is checked
 * for prototype-polluting keys, unbounded nesting and oversized payloads
 * before the strict Zod schema of the tool ever sees it.
 */
import type { GlacierClient } from "./client";
import { findTool, type McpTool } from "./mcp";
import { UnsafeInputError, assertSafeJson } from "./security";

/** Returns the tool registered under `name` or throws a safe error. */
export function requireTool(name: string): McpTool {
  const tool = findTool(name);
  if (tool === undefined) {
    throw new UnsafeInputError(`Unknown MCP tool: ${name}`);
  }
  return tool;
}

/** Validates untrusted tool input and returns the schema-checked payload. */
export function validateToolInput(name: string, input: unknown): unknown {
  const tool = requireTool(name);
  assertSafeJson(input, `MCP tool ${name} input`);
  const parsed = tool.inputSchema.safeParse(input);
  if (!parsed.success) {
    throw new UnsafeInputError(`Invalid input for MCP tool: ${name}`);
  }
  return parsed.data;
}

/** Invokes a tool after validating its untrusted input. */
export async function callToolHardened(
  name: string,
  input: unknown,
  client?: GlacierClient
): Promise<unknown> {
  const tool = requireTool(name);
  const data = validateToolInput(name, input);
  return tool.handler(data, client);
}
