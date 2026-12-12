/**
 * Hardened MCP surface: every tool input is checked for size, nesting depth and
 * prototype-polluting keys before the Zod schema or the handler ever sees it.
 */
import {
  assertSafeToolInput,
  guardTool,
  MAX_INPUT_CHARS,
  type McpTool,
} from "@factory/core/kits/apisguru-apis-azure.com-resources-2018-02-01-swagger/mcp";
import { MCP_TOOLS } from "./mcp.js";

export { assertSafeToolInput, guardTool, MAX_INPUT_CHARS };

/** The hardened MCP surface: every tool validated for size, depth and polluted keys. */
export const HARDENED_MCP_TOOLS: readonly McpTool[] = MCP_TOOLS.map(guardTool);

/** Looks one hardened tool up by name. */
export function findHardenedTool(name: string): McpTool | undefined {
  return HARDENED_MCP_TOOLS.find((entry) => entry.name === name);
}
