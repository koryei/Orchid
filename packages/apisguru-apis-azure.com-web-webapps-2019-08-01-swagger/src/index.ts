/**
 * Public entry point of the Azure App Service Web Apps package.
 *
 * Re-exports the zero-dependency SDK client, the shared types and the
 * semantic MCP server surface.
 */
export {
  DEFAULT_API_VERSION,
  DEFAULT_BASE_URL,
  SDK_ENDPOINTS,
  WebAppsClient,
  WebAppsError,
} from "./client";
export type { SdkEndpoint, WebAppsClientOptions } from "./client";

export type {
  EndpointSpec,
  HttpMethod,
  OperationId,
  PathValue,
  QueryValue,
  RequestOptions,
  WebAppsResponse,
} from "./client";
export type { JsonObject, JsonPrimitive, JsonValue } from "./types";

export { ENDPOINTS, ENDPOINT_TABLE } from "./endpoints";
export { MCP_TOOLS, MCP_TOOLS_BY_NAME, callMcpTool, listTools, pathParamNames, toolName } from "./mcp";
export type { McpTool } from "./mcp";
export { OPERATION_META } from "./operations";
export type { OperationMeta, QueryParamType } from "./operations";
