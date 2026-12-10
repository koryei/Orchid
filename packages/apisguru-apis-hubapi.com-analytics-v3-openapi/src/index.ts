/**
 * Public entry point of the HubSpot Events SDK and MCP server.
 */
export {
  ApiError,
  DEFAULT_BASE_URL,
  EventsClient,
  SDK_ENDPOINTS,
  createClient,
} from "./client";
export type {
  AuthToken,
  EndpointSpec,
  EventsClientConfig,
  RequestOptions,
} from "./client";
export {
  MCP_TOOLS,
  callTool,
  createMcpServer,
  findTool,
  propertiesSchema,
  sendEventInputSchema,
} from "./mcp";
export type { McpServer, McpTool } from "./mcp";
export type {
  BehavioralEventHttpCompletionRequest,
  ErrorDetail,
  ErrorResponse,
  EventProperties,
} from "./types";
