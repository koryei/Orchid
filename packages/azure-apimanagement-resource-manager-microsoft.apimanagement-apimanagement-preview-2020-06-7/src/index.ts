export {
  ApiManagementClient,
  ApiError,
  NetworkError,
  DEFAULT_API_VERSION,
  DEFAULT_BASE_URL,
  DEFAULT_RETRY_POLICY,
  APIS_BY_TAGS_PATH,
  SDK_ENDPOINTS,
  createClient,
} from "./client";

export type {
  ApiContract,
  ApiListByTagsParams,
  ApiManagementClientOptions,
  EndpointDescriptor,
  FetchLike,
  HttpMethod,
  QueryParams,
  QueryValue,
  RequestOptions,
  RetryPolicy,
  TagResource,
  TagResourceCollection,
} from "./client";

export { MCP_TOOLS, ListByTagsInputSchema, callTool, getTool } from "./mcp";

export type { ListByTagsInput, McpTool, McpToolContext } from "./mcp";
