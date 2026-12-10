export {
  DEFAULT_BASE_URL,
  DEFAULT_REGION,
  SERVICE_NAME,
  SDK_ENDPOINTS,
  WorkMailMessageFlowApiError,
  WorkMailMessageFlowClient,
  createClient,
  encodeMessageId,
  resolveSameOrigin,
} from "./client";

export type {
  EndpointSpec,
  GetRawMessageContentResponse,
  InvalidContentLocation,
  JsonObject,
  MessageContentBlob,
  MessageFrozen,
  MessageId,
  MessageRejected,
  PutRawMessageContentRequest,
  PutRawMessageContentResponse,
  RawMessageContent,
  RequestOptions,
  ResourceNotFoundException,
  S3BucketIdType,
  S3KeyIdType,
  S3Reference,
  S3VersionType,
  SdkEndpoint,
  WorkMailMessageFlowClientConfig,
} from "./client";

export { MCP_TOOLS, callTool, findTool, getSharedClient, listTools } from "./mcp";

export type { McpTool, McpToolContext } from "./mcp";
