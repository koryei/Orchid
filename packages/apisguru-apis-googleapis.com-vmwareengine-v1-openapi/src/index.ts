/**
 * Public surface of the Google VMware Engine API v1 package.
 *
 * Re-exports the zero-dependency SDK client, its error type and endpoint
 * manifest, the semantic MCP server tools, and every shared type.
 */
export {
  VmwareEngineClient,
  VmwareEngineApiError,
  SDK_ENDPOINTS,
  buildUrl,
} from "./client";
export type {
  SdkEndpoint,
  CommonQuery,
  PageQuery,
  ListQuery,
  MutationQuery,
  RequestOptions,
  VmwareEngineClientOptions,
} from "./client";
export { MCP_TOOLS, MCP_TOOLS_BY_NAME, callMcpTool } from "./mcp";
export type { McpTool } from "./mcp";
export type * from "./types";
