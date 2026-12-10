/**
 * Public entry point for the Azure API Management Reports SDK and MCP server.
 */
export {
  ApiManagementError,
  ApiManagementReportsClient,
  REPORT_PATHS,
  SDK_ENDPOINTS,
  buildUrl,
} from "./client";
export type {
  ApiManagementReportsClientOptions,
  ReportByTimeOptions,
  ReportCollection,
  ReportListOptions,
  ReportRecord,
  RequestOptions,
  SdkEndpoint,
  ServiceScope,
} from "./client";
export { MCP_TOOLS, MCP_TOOLS_BY_NAME, callMcpTool } from "./mcp";
export type { McpTool } from "./mcp";
