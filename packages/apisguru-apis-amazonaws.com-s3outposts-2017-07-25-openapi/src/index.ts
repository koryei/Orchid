export {
  S3OutpostsClient,
  S3OutpostsApiError,
  DEFAULT_BASE_URL,
  DEFAULT_REGION,
  SDK_ENDPOINTS,
  appendQuery,
  createClient,
  fillPath,
  resolveSameOrigin,
} from "./client";

export type {
  CreateEndpointRequest,
  CreateEndpointResult,
  DeleteEndpointParams,
  Endpoint,
  EndpointSpec,
  FailedReason,
  JsonObject,
  ListEndpointsResult,
  ListSharedEndpointsParams,
  ListSharedEndpointsResult,
  ListOutpostsWithS3Result,
  NetworkInterface,
  Outpost,
  PageParams,
  RequestOptions,
  S3OutpostsClientConfig,
  SdkEndpoint,
} from "./client";

export { MCP_TOOLS, callTool, findTool, getSharedClient, listTools } from "./mcp";

export type { McpTool, McpToolContext } from "./mcp";
