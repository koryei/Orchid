/**
 * Public entry point for the Apache Airflow stable REST API SDK and MCP server.
 */
export {
  AirflowClient,
  AirflowApiError,
  ENDPOINTS,
  SDK_ENDPOINTS,
  buildUrl,
  pathParamNames,
} from "./client";
export type {
  AirflowClientOptions,
  EndpointDef,
  HttpMethod,
  JsonValue,
  OperationArgs,
  QueryParamValue,
  QueryParams,
  SdkEndpoint,
} from "./client";
export { MCP_TOOLS, MCP_TOOLS_BY_NAME, callMcpTool } from "./mcp";
export type { McpTool } from "./mcp";
