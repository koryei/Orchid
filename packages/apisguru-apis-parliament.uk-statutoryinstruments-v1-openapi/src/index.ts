/**
 * Public entry point for the UK Parliament Statutory Instruments API v1 SDK
 * and MCP server.
 */
export {
  StatutoryInstrumentsClient,
  StatutoryInstrumentsApiError,
  SDK_ENDPOINTS,
  buildUrl,
} from "./client";
export type {
  StatutoryInstrumentsClientOptions,
  RequestOptions,
  SdkEndpoint,
  StatutoryInstrumentFilters,
} from "./client";
export { MCP_TOOLS, MCP_TOOLS_BY_NAME, callMcpTool } from "./mcp";
export type { McpTool } from "./mcp";
export type * from "./types";
