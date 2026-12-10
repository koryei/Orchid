/**
 * Public entry point for the SEDRA IV API SDK and MCP server.
 */
export {
  ApiError,
  SDK_ENDPOINTS,
  SedraClient,
  createClient,
  fillPath,
  type Call,
  type ClientOptions,
  type EndpointSpec,
  type FetchLike,
  type Glosses,
  type Kaylo,
  type Lexeme,
  type LookupOptions,
  type PathParams,
  type QueryValue,
  type SedraRef,
  type Word,
} from "./client";

export {
  MCP_SERVER,
  MCP_TOOLS,
  createMcpServer,
  createMcpTools,
  type McpServer,
  type McpTextContent,
  type McpTool,
  type McpToolResult,
} from "./mcp";
