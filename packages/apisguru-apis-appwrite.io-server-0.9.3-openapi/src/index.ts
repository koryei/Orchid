/**
 * Public entry point of the Appwrite server SDK and MCP server package.
 */
export {
  AppwriteClient,
  SDK_ENDPOINTS,
  buildUrl,
  createSdkMethods,
  findEndpoint,
  parseBody,
} from "./client";
export type {
  AppwriteClientOptions,
  CallOptions,
  EndpointMethod,
  PathParams,
  PathValue,
  Query,
  QueryValue,
  RetryPolicy,
  SdkEndpoint,
} from "./client";
export { AppwriteApiError } from "./http";
export { MCP_TOOLS, MCP_TOOLS_BY_NAME, buildInputSchema, callMcpTool, pathParamNames, toolName } from "./mcp";
export type { McpTool } from "./mcp";
export { ROWS } from "./endpoints";
export type { Row } from "./endpoints";
