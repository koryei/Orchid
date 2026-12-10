/**
 * Public entry point for the Azure API Management notifications SDK and MCP
 * server.
 */
export { NotificationsClient, ApiManagementError, SDK_ENDPOINTS, buildUrl } from "./client";
export type { NotificationsClientOptions, PagingOptions, RequestOptions, SdkEndpoint } from "./client";
export { MCP_TOOLS, MCP_TOOLS_BY_NAME, callMcpTool } from "./mcp";
export type { McpTool } from "./mcp";
export type {
  ErrorResponse,
  NotificationCollection,
  NotificationContract,
  NotificationContractProperties,
  RecipientEmailCollection,
  RecipientEmailContract,
  RecipientEmailContractProperties,
  RecipientUserCollection,
  RecipientUserContract,
  RecipientUserContractProperties,
} from "./types";
