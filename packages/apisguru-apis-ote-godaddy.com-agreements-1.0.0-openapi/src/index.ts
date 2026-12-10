export {
  AgreementsClient,
  ApiError,
  SDK_ENDPOINTS,
  createClient,
  type ClientOptions,
  type EndpointSpec,
  type ErrorBody,
  type ErrorField,
  type ErrorLimitBody,
  type FetchLike,
  type GetAgreementsParams,
  type LegalAgreement,
  type QueryValue,
  type RequestOptions,
} from "./client";

export {
  MCP_SERVER,
  MCP_TOOLS,
  createMcpServer,
  createMcpTools,
  getAgreementsSchema,
  type GetAgreementsInput,
  type McpServer,
  type McpTextContent,
  type McpTool,
  type McpToolResult,
} from "./mcp";
