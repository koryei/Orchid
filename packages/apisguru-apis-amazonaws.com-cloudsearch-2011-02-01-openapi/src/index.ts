/**
 * Amazon CloudSearch configuration service (2011-02-01) SDK and MCP server.
 *
 * Re-exports the zero-dependency SDK client, its types, the semantic MCP
 * server and every shared helper.
 */
export {
  ACTIONS,
  API_VERSION,
  CloudSearchApiError,
  CloudSearchClient,
  DEFAULT_BASE_URL,
  SDK_ENDPOINTS,
  createClient,
  encodeParams,
  resolveSameOrigin,
} from "./client";
export type {
  ActionInput,
  ActionInputs,
  ActionName,
  CloudSearchClientConfig,
  EndpointSpec,
  JsonObject,
  QueryMethod,
  QueryParams,
  QueryValue,
  RequestOptions,
} from "./client";
export {
  MCP_TOOLS,
  callTool,
  findTool,
  getSharedClient,
  listTools,
} from "./mcp";
export type { McpTool, McpToolContext } from "./mcp";
