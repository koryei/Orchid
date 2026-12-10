/**
 * Public entry point for the Azure API Management quota counter SDK and MCP server.
 */
export { ApiManagementClient, ApiManagementError, SDK_ENDPOINTS, buildUrl } from "./client";
export type {
  ApiManagementClientOptions,
  QuotaPeriodScope,
  QuotaScope,
  RequestOptions,
  SdkEndpoint,
} from "./client";
export { MCP_TOOLS, MCP_TOOLS_BY_NAME, callMcpTool } from "./mcp";
export type { McpTool } from "./mcp";
export type {
  ErrorResponse,
  QuotaCounterCollection,
  QuotaCounterContract,
  QuotaCounterValueContractProperties,
  QuotaCounterValueUpdateContract,
} from "./types";
