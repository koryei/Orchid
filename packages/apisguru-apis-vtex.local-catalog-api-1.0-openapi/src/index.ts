/**
 * Public entry point for the VTEX Catalog API SDK and MCP server.
 */
export { CatalogClient, CatalogApiError, SDK_ENDPOINTS, buildUrl } from "./client";
export type {
  CallOptions,
  CatalogClientOptions,
  FileField,
  ParamValue,
  QueryParams,
  QueryValue,
  RequestOptions,
  SdkEndpoint,
} from "./client";
export { MCP_TOOLS, MCP_TOOLS_BY_NAME, callMcpTool } from "./mcp";
export type { McpTool } from "./mcp";
export { OPERATIONS, OPERATIONS_BY_ID, getOperation, pathParamNames } from "./operations";
export type { BodyKind, Operation, OperationId } from "./operations";
export type * from "./types";
