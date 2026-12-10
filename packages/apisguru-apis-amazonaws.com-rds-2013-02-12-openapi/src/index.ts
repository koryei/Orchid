export {
  ACTION_PREFIX,
  API_VERSION,
  DEFAULT_BASE_URL,
  RDS_ACTIONS,
  RdsApiError,
  RdsClient,
  SDK_ENDPOINTS,
  actionFromPath,
  createClient,
  readTag,
  serializeParams,
} from "./client";

export type {
  EndpointSpec,
  HttpMethod,
  ParamList,
  ParamValue,
  RdsAction,
  RdsClientConfig,
  RdsParams,
  RdsResponse,
  RequestOptions,
} from "./client";

export {
  MCP_ACTION_COUNT,
  MCP_TOOLS,
  buildInputSchema,
  callTool,
  findTool,
  getSharedClient,
  listTools,
  toParams,
} from "./mcp";

export type { McpTool } from "./mcp";
