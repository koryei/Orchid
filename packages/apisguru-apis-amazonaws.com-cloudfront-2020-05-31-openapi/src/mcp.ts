/**
 * Semantic MCP server for the Amazon CloudFront API (2020-05-31).
 *
 * Every OpenAPI operation becomes one MCP tool with a strict Zod input schema
 * and an executable handler wired to the zero-dependency SDK client. Tools are
 * derived from the operation table, so the MCP surface can never drift from
 * the SDK surface.
 */
import type { z } from "zod";
import { buildTool, type McpTool } from "@factory/core/kits/apisguru-apis-amazonaws.com-cloudfront-2020-05-31-openapi/mcp-tools";
import { CloudFrontClient, SDK_OPERATIONS } from "./client";
import type { JsonObject } from "@factory/core/kits/apisguru-apis-amazonaws.com-cloudfront-2020-05-31-openapi/types";

export type { McpTool };

let sharedClient: CloudFrontClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): CloudFrontClient {
  if (sharedClient === null) {
    sharedClient = new CloudFrontClient();
  }
  return sharedClient;
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: readonly McpTool[] = SDK_OPERATIONS.map((op) =>
  buildTool(op, () => getSharedClient())
);

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export async function callTool(
  name: string,
  input: JsonObject,
  client?: CloudFrontClient
): Promise<unknown> {
  const tool = findTool(name);
  if (tool === undefined) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(input, client);
}

/** Lists the tools in MCP `tools/list` shape. */
export function listTools(): Array<{
  name: string;
  description: string;
  inputSchema: z.ZodType<unknown>;
}> {
  return MCP_TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
  }));
}
