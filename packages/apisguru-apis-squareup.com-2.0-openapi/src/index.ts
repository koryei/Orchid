/**
 * Public entry point: re-exports the SDK client, the endpoint table and the
 * semantic MCP server.
 */
export { SDK_ENDPOINTS, SquareClient, SquareApiError, buildUrl } from "./client";
export type { SdkEndpoint, CallOptions, SquareClientOptions } from "./client";
export { ENDPOINT_TABLE, rowPathParams } from "./endpoints/index";
export type { EndpointRow } from "./endpoints/types";
export { MCP_TOOLS, createMcpTools } from "./mcp";
export type { McpTool } from "./mcp";
