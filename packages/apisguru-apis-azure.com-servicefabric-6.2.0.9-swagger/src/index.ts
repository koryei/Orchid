/**
 * Public entry point for the Service Fabric Client APIs SDK and MCP server.
 */
export {
  ServiceFabricClient,
  ServiceFabricApiError,
  SDK_ENDPOINTS,
  SDK_ENDPOINT_BY_OPERATION_ID,
  buildUrl,
} from "./client";
export type { ServiceFabricClientOptions, RequestOptions, SdkEndpoint } from "./client";
export { MCP_TOOLS, MCP_TOOLS_BY_NAME, callMcpTool, pathParamNames, schemaFor, toolName } from "./mcp";
export type { McpTool } from "./mcp";
