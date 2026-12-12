/**
 * Semantic MCP server for AWS Application Migration Service.
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 * The tool catalogue and the runtime live in `@factory/core`; this module
 * assembles them and exposes the lookup helpers.
 */
import type { z } from "zod";
import { MgnClient } from "./client";
import type { JsonObject } from "./client";
import {
  buildTools,
  getSharedClient,
  type McpTool,
} from "@factory/core/kits/apisguru-apis-amazonaws.com-mgn-2020-02-26-openapi/mcp";
import { MGN_TOOL_SPECS } from "@factory/core/kits/apisguru-apis-amazonaws.com-mgn-2020-02-26-openapi/mcp-tools";

export type { McpTool, ToolSpec } from "@factory/core/kits/apisguru-apis-amazonaws.com-mgn-2020-02-26-openapi/mcp";
export { getSharedClient };

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = buildTools(MGN_TOOL_SPECS);

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export async function callTool(
  name: string,
  input: JsonObject,
  client?: MgnClient
): Promise<unknown> {
  const tool = findTool(name);
  if (tool === undefined) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(input, client);
}

/** Lists the tools in MCP `tools/list` shape. */
export function listTools(): Array<{ name: string; description: string; inputSchema: z.ZodTypeAny }> {
  return MCP_TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
  }));
}
