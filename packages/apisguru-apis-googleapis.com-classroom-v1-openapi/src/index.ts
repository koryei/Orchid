export {
  ApiError,
  ClassroomClient,
  SDK_ENDPOINTS,
  createClient,
  type CallParams,
  type ClientOptions,
  type EndpointSpec,
  type FetchLike,
  type QueryInput,
  type QueryValue,
} from "./client";

export {
  OPERATIONS,
  findOperation,
  pathParamNames,
  type HttpMethod,
  type OperationDef,
  type OperationId,
  type QueryKind,
  type QueryParam,
} from "./operations";

export {
  MCP_SERVER,
  MCP_TOOLS,
  createMcpServer,
  createMcpTools,
  schemaFor,
  toolNameFor,
  type McpServer,
  type McpTextContent,
  type McpTool,
  type McpToolResult,
} from "./mcp";
