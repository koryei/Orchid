export {
  ACTIONS,
  API_VERSION,
  DEFAULT_BASE_URL,
  DEFAULT_REGION,
  ElastiCacheApiError,
  ElastiCacheClient,
  SDK_ENDPOINTS,
  createClient,
} from "./client";

export { appendQuery } from "./query";
export type { QueryValue } from "./query";
export { resolveSameOrigin } from "./url";

export type {
  ActionName,
  ActionParams,
  ActionResult,
  ElastiCacheClientConfig,
  EndpointSpec,
  HttpMethod,
  JsonObject,
  RequestOptions,
} from "./client";

export { MCP_TOOLS, callTool, findTool, getSharedClient, listTools } from "./mcp";

export type { McpTool, McpToolContext } from "./mcp";
