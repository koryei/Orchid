export {
  CHANNEL_ARN_PATTERN,
  DEFAULT_BASE_URL,
  DEFAULT_REGION,
  KinesisVideoWebRtcStorageApiError,
  KinesisVideoWebRtcStorageClient,
  SDK_ENDPOINTS,
  SERVICE_NAME,
  createClient,
  resolveSameOrigin,
  signingHeadersToRecord,
} from "./client";

export type {
  AwsSigningHeaders,
  ChannelArn,
  EndpointSpec,
  JoinStorageSessionRequest,
  JoinStorageSessionResponse,
  JsonObject,
  KinesisVideoWebRtcStorageClientConfig,
  RequestOptions,
  SdkEndpoint,
} from "./client";

export { MCP_TOOLS, callTool, findTool, getSharedClient, listTools } from "./mcp";

export type { McpTool } from "./mcp";
