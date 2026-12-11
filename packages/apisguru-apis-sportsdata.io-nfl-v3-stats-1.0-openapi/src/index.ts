export {
  NflStatsClient,
  NflStatsApiError,
  SDK_ENDPOINTS,
  ROUTES,
  DEFAULT_BASE_URL,
  DEFAULT_API_KEY_HEADER,
  DEFAULT_API_KEY_QUERY_PARAM,
  createClient,
  fillPath,
  pathFor,
} from "./client";

export type {
  EndpointSpec,
  JsonObject,
  LeaderColumn,
  LeaderPosition,
  NflStatsClientConfig,
  PathParams,
  PlayersToInclude,
  RequestOptions,
  ResponseFormat,
  TimeframeType,
} from "./client";

export {
  NflStatsSecurityError,
  REDACTED,
  assertSafeHeader,
  assertSafePathValue,
  assertSafeQueryEntry,
  assertSafeToolInput,
  isDangerousKey,
  normalizeBaseUrl,
  normalizeRelativePath,
  redactText,
  redactValue,
} from "./security";

export { MCP_TOOLS, callTool, findTool, getSharedClient, listTools } from "./mcp";

export type { McpTool, McpToolContext } from "./mcp";
