/**
 * Semantic MCP server for the Adyen Configuration API.
 *
 * The tool catalogue, hardened schemas and dispatch helpers live in the
 * `@factory/core` Balance Platform kit.
 */
export {
  MCP_TOOLS,
  assertPathParameters,
  callTool,
  findTool,
  getSharedClient,
  hardenSchema,
  listTools,
} from "@factory/core/kits/apisguru-apis-adyen.com-balanceplatformservice-2-openapi/mcp";

export type { McpTool, McpToolContext } from "@factory/core/kits/apisguru-apis-adyen.com-balanceplatformservice-2-openapi/mcp";
