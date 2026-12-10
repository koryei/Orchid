export {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type ClientOptions,
  type CreatePetsBody,
  type EndpointSpec,
  type ErrorModel,
  type FetchLike,
  type ListPetsParams,
  type Pet,
  type PetListPage,
  type Pets,
  type QueryValue,
  type RequestOptions,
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
