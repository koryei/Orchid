export {
  ApiGatewayManagementClient,
  ApiGatewayManagementApiError,
  DEFAULT_BASE_URL,
  DEFAULT_REGION,
  SDK_ENDPOINTS,
  createClient,
  resolveSameOrigin,
} from "./client";

export type {
  ApiGatewayManagementClientConfig,
  ConnectionId,
  EndpointSpec,
  GetConnectionResponse,
  Identity,
  JsonObject,
  PostToConnectionRequest,
  RequestOptions,
  SdkEndpoint,
  TimestampIso8601,
} from "./client";

export { MCP_TOOLS, callTool, findTool, getSharedClient, listTools } from "./mcp";

export type { McpTool, McpToolContext } from "./mcp";
