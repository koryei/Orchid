export {
  TrainingApiClient,
  TrainingApiError,
  SDK_ENDPOINTS,
  DEFAULT_BASE_URL,
  createClient,
} from "./client";

export type { EndpointSpec, RequestOptions, SdkEndpoint, TrainingClientConfig } from "./client";

export { MCP_TOOLS, callTool, findTool, getSharedClient, listTools } from "./mcp";

export type { McpTool, McpToolContext } from "./mcp";
