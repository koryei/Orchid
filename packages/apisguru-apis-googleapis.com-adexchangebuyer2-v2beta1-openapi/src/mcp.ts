/**
 * Semantic MCP server for the Ad Exchange Buyer API II (v2beta1).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 * The catalogue is generated from the route table, not written by hand.
 */
import { buildRoutes } from "@factory/core/kits/apisguru-apis-googleapis.com-adexchangebuyer2-v2beta1-openapi/routes";
import { buildTools } from "@factory/core/kits/apisguru-apis-googleapis.com-adexchangebuyer2-v2beta1-openapi/builders";
import {
  callTool as callMcpTool,
  defineTool,
  findTool as findMcpTool,
  getSharedClient,
  listTools as listMcpTools,
  type McpTool,
} from "@factory/core/kits/apisguru-apis-googleapis.com-adexchangebuyer2-v2beta1-openapi/mcp-kit";
import type { AdExchangeBuyerClient } from "@factory/core/kits/apisguru-apis-googleapis.com-adexchangebuyer2-v2beta1-openapi/transport";
import type { JsonObject } from "@factory/core/kits/apisguru-apis-googleapis.com-adexchangebuyer2-v2beta1-openapi/types";
import { ROUTES_PART_1 } from "./endpoints/part-1";
import { ROUTES_PART_2 } from "./endpoints/part-2";

export type {
  McpTool,
  McpToolContext,
  McpSchemaTypes,
} from "@factory/core/kits/apisguru-apis-googleapis.com-adexchangebuyer2-v2beta1-openapi/mcp-kit";
export { defineTool, getSharedClient };

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = buildTools(
  buildRoutes([...ROUTES_PART_1, ...ROUTES_PART_2])
);

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return findMcpTool(MCP_TOOLS, name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export async function callTool(
  name: string,
  input: JsonObject,
  client?: AdExchangeBuyerClient
): Promise<unknown> {
  return callMcpTool(MCP_TOOLS, name, input, client);
}

/** Lists the tools in MCP `tools/list` shape. */
export function listTools(): Array<{
  name: string;
  description: string;
  inputSchema: McpTool["inputSchema"];
}> {
  return listMcpTools(MCP_TOOLS);
}
