/**
 * Public entry point for the Google Cloud Resource Manager API v2beta1 SDK
 * and semantic MCP server.
 */
export { CloudResourceManagerClient, CloudResourceManagerError, SDK_ENDPOINTS, buildUrl } from "./client";
export type {
  CloudResourceManagerClientOptions,
  ListFoldersParams,
  PatchFolderParams,
  QueryValue,
  RequestOptions,
  SdkEndpoint,
} from "./client";
export { MCP_LIFECYCLE_STATES, MCP_TOOLS, MCP_TOOLS_BY_NAME, callMcpTool } from "./mcp";
export type { McpTool } from "./mcp";
export type * from "./types";
