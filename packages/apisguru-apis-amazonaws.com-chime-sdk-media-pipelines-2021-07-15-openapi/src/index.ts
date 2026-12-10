export {
  MediaPipelinesClient,
  MediaPipelinesApiError,
  DEFAULT_BASE_URL,
  DEFAULT_REGION,
  SDK_ENDPOINTS,
  createClient,
} from "./client";

export { appendQuery, pathOnly, resolveSameOrigin } from "./url";

export type {
  EndpointSpec,
  JsonObject,
  ListMediaCapturePipelinesResponse,
  ListMediaInsightsPipelineConfigurationsResponse,
  ListMediaPipelinesResponse,
  ListTagsForResourceResponse,
  MediaPipelinesClientConfig,
  PaginationOptions,
  RequestOptions,
  SdkEndpoint,
  TagResourceRequest,
  UntagResourceRequest,
  UpdateMediaInsightsPipelineStatusRequest,
} from "./client";

export { MCP_TOOLS, callTool, findTool, getSharedClient, listTools } from "./mcp";

export type { McpTool, McpToolContext } from "./mcp";
