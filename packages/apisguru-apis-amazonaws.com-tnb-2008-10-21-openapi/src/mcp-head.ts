/**
 * Head of every MCP tool call: the untrusted-input gate that runs before a
 * tool's Zod schema, plus the hardened dispatcher built on top of MCP_TOOLS.
 *
 * Zod record validators recurse over whatever they are given, so a payload
 * that is enormous, or thousands of levels deep, can exhaust the stack, and a
 * `__proto__` key copied into a record result can rewrite a prototype. The
 * gate bounds size, depth, key count and prototype-polluting keys first, in
 * linear time and without recursion.
 */
import { MCP_TOOLS, type McpTool } from "./mcp";
import { TnbClient, type JsonObject } from "./client";
import { assertSafeMcpInput } from "./limits";

/** Runs the shared hostile-input gate and returns the input unchanged. */
export function guardToolInput(input: unknown): unknown {
  return assertSafeMcpInput(input, "MCP tool input");
}

/** {@link MCP_TOOLS} with every handler preceded by {@link guardToolInput}. */
export const SECURE_TOOLS: McpTool[] = MCP_TOOLS.map((tool) => ({
  name: tool.name,
  description: tool.description,
  method: tool.method,
  path: tool.path,
  inputSchema: tool.inputSchema,
  handler: (input: unknown, client?: TnbClient): Promise<unknown> =>
    tool.handler(guardToolInput(input), client),
}));

/** Invokes a guarded tool by name, validating the input before its schema. */
export async function callSecureTool(
  name: string,
  input: JsonObject,
  client?: TnbClient
): Promise<unknown> {
  const tool = SECURE_TOOLS.find((entry) => entry.name === name);
  if (tool === undefined) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(input, client);
}
