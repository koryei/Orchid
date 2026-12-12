/**
 * Semantic MCP server over the Amazon ECS SDK.
 *
 * The catalogue is generated from the shared operation table in
 * `@factory/core`, so this package only re-exports it.
 */
export {
  MCP_OPERATION_IDS,
  MCP_SERVER,
  MCP_TARGET_PREFIX,
  MCP_TOOLS,
  createMcpServer,
  createMcpTools,
} from "@factory/core/kits/apisguru-apis-amazonaws.com-ecs-2014-11-13-openapi/mcp";
export type {
  McpServer,
  McpTextContent,
  McpTool,
  McpToolListing,
  McpToolResult,
} from "@factory/core/kits/apisguru-apis-amazonaws.com-ecs-2014-11-13-openapi/mcp";
