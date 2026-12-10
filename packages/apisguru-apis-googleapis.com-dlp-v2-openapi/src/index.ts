/**
 * Public entry point for the Google Cloud DLP v2 SDK and MCP server.
 */
export {
  ApiError,
  DlpClient,
  SDK_ENDPOINTS,
  buildUrl,
  createClient,
  encodePathSegment,
} from "./client.js";

export type {
  ClientConfig,
  ColumnDataProfileQuery,
  DiscoveryConfigQuery,
  DlpJobQuery,
  EndpointSpec,
  FetchLike,
  HttpMethod,
  JobTriggerQuery,
  Json,
  ListInfoTypesQuery,
  LocationInfoTypesQuery,
  PageQuery,
  PatchStoredInfoTypeBody,
  ProjectDataProfileQuery,
  QueryParams,
  QueryValue,
  RequestOptions,
  StoredInfoTypeQuery,
  SystemParams,
  TableDataProfileQuery,
  TemplateQuery,
} from "./client.js";

export {
  MCP_TOOLS,
  callTool,
  createToolContext,
  listTools,
} from "./mcp.js";

export type { McpTool, McpToolContext } from "./mcp.js";
