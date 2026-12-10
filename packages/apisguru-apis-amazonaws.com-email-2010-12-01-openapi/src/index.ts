export {
  API_VERSION,
  DEFAULT_BASE_URL,
  DEFAULT_REGION,
  SDK_ENDPOINTS,
  SesApiError,
  SesClient,
  createClient,
} from "./client";

export type {
  EndpointSpec,
  JsonObject,
  QueryParams,
  QueryValue,
  RequestOptions,
  SdkEndpoint,
  SesClientConfig,
} from "./client";

export { OPERATIONS, actionPath, findOperation } from "./operations";

export type { SesAction, SesOperation } from "./operations";

export { PARAMETER_ENUMS, PARAMETER_TYPES } from "./parameters";

export type { ParameterType } from "./parameters";

export { MCP_TOOLS, callTool, findTool, getSharedClient, listTools } from "./mcp";

export type { McpTool, McpToolContext } from "./mcp";
