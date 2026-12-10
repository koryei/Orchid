/**
 * Public entry point of the Amazon WorkMail SDK + MCP server package.
 */

export {
  API_VERSION,
  ApiError,
  DEFAULT_REGION,
  OPERATIONS,
  REQUIRED_INPUT,
  SDK_ENDPOINTS,
  TARGET_HEADER,
  TARGET_PREFIX,
  ValidationError,
  WorkMailClient,
  pathnameOf,
  targetHeader,
} from "./client";

export type {
  CallOptions,
  ClientOptions,
  EndpointSpec,
  FetchLike,
  OperationId,
  OperationInput,
  OperationOutput,
  Query,
  QueryValue,
  RequestOptions,
} from "./client";

export {
  MCP_TOOLS,
  QuerySchema,
  createMcpServer,
  createMcpTools,
  inputSchemaFor,
  toolNameFor,
} from "./mcp";

export type { McpServer, McpTextContent, McpTool, McpToolInfo, McpToolResult } from "./mcp";
