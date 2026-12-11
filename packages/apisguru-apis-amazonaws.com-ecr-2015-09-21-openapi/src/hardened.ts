/**
 * Hardened view of the MCP tool table.
 *
 * Every tool exported by `mcp.ts` is wrapped with a bounded input schema
 * (depth/node budget), a prototype-pollution sanitiser and an error path that
 * redacts credentials, so the server surface is safe even for hostile input.
 */
import type { EcrClient } from "./client";
import { MCP_TOOLS, findTool, type McpTool } from "./mcp";
import { bounded } from "./schema";
import { redactSecrets, stripUnsafeKeys } from "./safety";
import type { JsonObject } from "./client";

/**
 * Wraps one tool with the defensive input pipeline.
 *
 * @param tool Raw tool from {@link MCP_TOOLS}.
 */
export function hardenTool(tool: McpTool): McpTool {
  const inputSchema = bounded(tool.inputSchema);
  return {
    name: tool.name,
    description: tool.description,
    method: tool.method,
    path: tool.path,
    inputSchema,
    handler: async (input: unknown, client?: EcrClient): Promise<unknown> => {
      const parsed = inputSchema.parse(stripUnsafeKeys(input));
      try {
        return await tool.handler(parsed, client);
      } catch (error) {
        if (error instanceof Error) {
          throw new Error(redactSecrets(error.message));
        }
        throw new Error("MCP tool call failed");
      }
    },
  };
}

/** Every MCP tool, hardened. */
export const HARDENED_MCP_TOOLS: McpTool[] = MCP_TOOLS.map(hardenTool);

/** Returns the hardened tool registered under `name`, if any. */
export function findHardenedTool(name: string): McpTool | undefined {
  if (findTool(name) === undefined) {
    return undefined;
  }
  return HARDENED_MCP_TOOLS.find((tool) => tool.name === name);
}

/**
 * Invokes a hardened tool by name, validating and sanitising its input first.
 *
 * @throws Error when the tool is unknown or the input fails validation.
 */
export async function callHardenedTool(
  name: string,
  input: JsonObject,
  client?: EcrClient
): Promise<unknown> {
  const tool = findHardenedTool(name);
  if (tool === undefined) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(input, client);
}
