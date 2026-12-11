/**
 * Public entry point for the Azure Network (virtualNetworks 2019-02-01) SDK
 * and semantic MCP server.
 */
export {
  AzureNetworkClient,
  AzureApiError,
  SDK_ENDPOINTS,
  buildUrl,
  paramNames,
  parseRetryAfter,
  redactSecrets,
} from "./client";
export type { Api, AzureNetworkClientOptions, CallOptions, Op, RequestOptions, SdkEndpoint } from "./client";
export { MCP_TOOLS, MCP_TOOLS_BY_NAME, callMcpTool } from "./mcp";
export type { McpTool } from "./mcp";
export {
  assertSafeInput,
  UnsafeInputError,
  MAX_INPUT_DEPTH,
  MAX_INPUT_KEYS,
  MAX_INPUT_NODES,
  MAX_INPUT_STRING,
} from "./guard";
export type * from "./types";
