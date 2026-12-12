/**
 * Semantic MCP server exposing every OpenAPI operation of the Azure Network
 * Management API as a tool with a strict Zod input schema.
 *
 * The catalogue is generated in `@factory/core` from the endpoint manifest.
 */
export {
  MCP_SERVER,
  MCP_TOOLS,
  SERVER_NAME,
  SERVER_VERSION,
  createMcpServer,
  createMcpTools,
} from "@factory/core/kits/apisguru-apis-azure.com-network-virtualnetworkgateway-2019-04-01-swagger/mcp";

export type {
  McpServer,
  McpTextContent,
  McpTool,
  McpToolResult,
} from "@factory/core/kits/apisguru-apis-azure.com-network-virtualnetworkgateway-2019-04-01-swagger/mcp";
