/**
 * Public entry point for the Essential Contacts SDK and MCP server.
 */
export {
  ApiError,
  EssentialContactsClient,
  SDK_ENDPOINTS,
  buildUrl,
  createClient,
  encodeResourceName,
} from "./client.js";

export type {
  ClientConfig,
  ComputeContactsQuery,
  Contact,
  Empty,
  EndpointSpec,
  FetchLike,
  HttpMethod,
  Json,
  ListContactsQuery,
  ListContactsResponse,
  ComputeContactsResponse,
  NotificationCategory,
  QueryParams,
  QueryValue,
  RequestOptions,
  SendTestMessageRequest,
  StandardQuery,
  UpdateContactQuery,
  ValidationState,
} from "./client.js";

export { MCP_TOOLS, callTool, createToolContext, listTools } from "./mcp.js";

export type { McpTool, McpToolContext } from "./mcp.js";
