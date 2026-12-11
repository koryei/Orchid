export { ApiError, HealthIdClient, SDK_ENDPOINTS, createClient } from "./client";

export type * from "./types";

export { ROUTES, type ArgKind, type Route } from "./endpoints";

export {
  MCP_SERVER,
  MCP_TOOLS,
  buildTool,
  createMcpServer,
  createMcpTools,
  schemaFor,
  snakeCase,
  toolName,
  type McpServer,
  type McpTextContent,
  type McpTool,
  type McpToolResult,
  type ToolInput,
} from "./mcp";
