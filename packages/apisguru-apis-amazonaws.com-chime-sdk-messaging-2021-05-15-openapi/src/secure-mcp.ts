/**
 * Hardened MCP dispatch.
 *
 * Tool schemas validate shape, but a hostile caller can still send a payload
 * that is enormously deep, wide or long and make validation itself expensive.
 * {@link dispatchTool} bounds the input before any schema or handler runs, and
 * refuses unknown tool names without echoing the caller's data.
 */
import type { ChimeMessagingClient, JsonObject } from "./client";
import { assertBoundedInput } from "./guard";
import { findTool, type McpTool } from "./mcp";

/**
 * Looks up `name`, bounds `input`, then runs the tool's validating handler.
 *
 * @throws Error for an unknown tool or an input beyond the configured limits.
 */
export async function dispatchTool(
  name: string,
  input: JsonObject,
  client?: ChimeMessagingClient
): Promise<unknown> {
  const tool: McpTool | undefined = findTool(name);
  if (tool === undefined) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  assertBoundedInput(input);
  return tool.handler(input, client);
}
