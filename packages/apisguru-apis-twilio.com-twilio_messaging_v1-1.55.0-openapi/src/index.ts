/**
 * Public entry point for the Twilio Messaging SDK and MCP server.
 */
export {
  ApiError,
  SDK_ENDPOINTS,
  TwilioMessagingClient,
  buildUrl,
  createClient,
  pathParamNames,
} from "./client.js";

export type {
  CallInput,
  ClientConfig,
  EndpointSpec,
  FetchLike,
  FormBody,
  FormValue,
  HttpMethod,
  Json,
  MessagingService,
  PageMeta,
  PageParams,
  PathParams,
  QueryParams,
  QueryValue,
  Resource,
  ServiceListResponse,
} from "./client.js";

export { MCP_TOOLS, callTool, createToolContext, listTools } from "./mcp.js";

export type { McpTool, McpToolContext } from "./mcp.js";
