export {
  MediaConnectClient,
  MediaConnectApiError,
  DEFAULT_BASE_URL,
  DEFAULT_REGION,
  SDK_ENDPOINTS,
  createClient,
} from "./client";

export {
  appendQuery,
  encodePathParam,
  fillPath,
  isMissingQueryValue,
  resolveSameOrigin,
  splitTemplate,
} from "./url";

export type { QueryParams, QueryValue, TemplateParts } from "./url";

export type {
  Arn,
  EndpointSpec,
  JsonObject,
  MediaConnectClientConfig,
  PaginationQuery,
  RequestOptions,
  SdkEndpoint,
} from "./client";

export { MCP_TOOLS, callTool, findTool, getSharedClient, listTools } from "./mcp";

export type { McpTool } from "./mcp";
