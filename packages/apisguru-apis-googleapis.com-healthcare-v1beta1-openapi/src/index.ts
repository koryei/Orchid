/**
 * Public entry point for the Cloud Healthcare SDK and MCP server.
 */
export {
  ApiError,
  HealthcareClient,
  SDK_ENDPOINTS,
  buildUrl,
  createClient,
  findEndpoint,
  pickStandardQuery,
} from "./client.js";

export type {
  CheckDataAccessResult,
  ClientConfig,
  ConsentResource,
  EndpointSpec,
  FetchLike,
  HttpBody,
  HttpMethod,
  Json,
  JsonObject,
  ListResponse,
  Message,
  OperationResult,
  Opts,
  PathParams,
  Policy,
  QueryParams,
  QueryValue,
  RequestBody,
  RequestOptions,
  StandardQuery,
  Status,
  StorageInfo,
} from "./client.js";

export { MCP_TOOLS, callTool, createToolContext, listTools } from "./mcp.js";

export type { McpTool, McpToolContext } from "./mcp.js";
