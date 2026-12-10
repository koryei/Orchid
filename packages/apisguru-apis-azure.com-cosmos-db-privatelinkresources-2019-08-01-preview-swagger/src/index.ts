export {
  ApiError,
  CosmosDbPrivateLinkResourcesClient,
  DEFAULT_API_VERSION,
  DEFAULT_BASE_URL,
  SDK_ENDPOINTS,
  createClient,
  type AccessTokenSource,
  type ClientOptions,
  type GetPrivateLinkResourceParams,
  type ListPrivateLinkResourcesParams,
  type PrivateLinkResource,
  type PrivateLinkResourceListResult,
  type PrivateLinkResourceProperties,
  type RetryOptions,
  type SdkEndpoint,
} from "./client.js";

export {
  GetPrivateLinkResourceInput,
  ListPrivateLinkResourcesInput,
  MCP_TOOLS,
  createGetPrivateLinkResourceTool,
  createListPrivateLinkResourcesTool,
  findTool,
  type McpTool,
} from "./mcp.js";
