/**
 * Public entry point for the BigQuery Data Transfer API v1 SDK and MCP server.
 */
export {
  BigQueryDataTransferClient,
  TransferApiError,
  SDK_ENDPOINTS,
  buildUrl,
  encodeResourcePath,
  toQuery,
} from "./client";
export type {
  BigQueryDataTransferClientOptions,
  QueryValue,
  RequestOptions,
  SdkEndpoint,
} from "./client";
export { MCP_TOOLS, MCP_TOOLS_BY_NAME, callMcpTool } from "./mcp";
export type { McpTool } from "./mcp";
export type * from "./types";
