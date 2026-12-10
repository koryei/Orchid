export {
  DEFAULT_BASE_URL,
  DEFAULT_REGION,
  OPERATIONS,
  PAGINATED_OPERATIONS,
  RekognitionApiError,
  RekognitionClient,
  SDK_ENDPOINTS,
  TARGET_PATH_PREFIX,
  createClient,
  targetFor,
} from "./client";

export {
  appendQuery,
  backoffMs,
  fillPath,
  parseBody,
  resolveSameOrigin,
  segment,
  sleep,
  stableHash,
} from "./http";

export type { PathValue, QueryValue } from "./http";

export type {
  BoundingBox,
  EndpointSpec,
  Image,
  JsonObject,
  NotificationChannel,
  OperationSpec,
  RekognitionClientConfig,
  RekognitionRequest,
  RekognitionResponse,
  RequestOptions,
  S3Object,
  SdkEndpoint,
  Tag,
  Video,
} from "./client";

export { MCP_TOOLS, buildSchema, callTool, findTool, getSharedClient, listTools } from "./mcp";

export type { McpTool, McpToolContext } from "./mcp";
