export {
  ApiManagementError,
  DEFAULT_API_VERSION,
  DEFAULT_BASE_URL,
  NotificationClient,
  SDK_ENDPOINTS,
  createClient,
} from "./client";

export type {
  EndpointSpec,
  ErrorResponse,
  JsonObject,
  ListOptions,
  NotificationClientConfig,
  NotificationCollection,
  NotificationContract,
  NotificationScope,
  RecipientEmailCollection,
  RecipientEmailContract,
  RecipientEmailScope,
  RecipientUserCollection,
  RecipientUserContract,
  RecipientUserScope,
  RequestOptions,
  ServiceScope,
} from "./client";

export { MCP_TOOLS, callTool, findTool, getSharedClient, listTools } from "./mcp";

export type { McpTool, McpToolContext } from "./mcp";
