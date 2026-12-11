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
  methodNameFor,
  targetFor,
} from "./client";

export {
  MAX_JSON_DEPTH,
  MAX_JSON_KEY_LENGTH,
  MAX_JSON_STRING_LENGTH,
  appendQuery,
  assertSafeHeader,
  backoffMs,
  checkJsonBudget,
  errorDetail,
  fillPath,
  isSafeKey,
  parseBody,
  redactSecrets,
  resolveSameOrigin,
  sanitizeJson,
  segment,
  sleep,
  stableHash,
} from "./http";

export type { PathValue, QueryValue } from "./http";

export {
  MAX_REQUEST_DEPTH,
  MAX_REQUEST_NODES,
  SecureRekognitionClient,
  TokenProvider,
  createSecureClient,
  redactApiError,
  redactError,
  redactValue,
  validateHeaders,
  validateRequestInput,
} from "./security";

export type { SchemaTool, TokenProviderOptions, TokenResult } from "./security";

export type {
  BoundingBox,
  EndpointSpec,
  Image,
  JsonObject,
  NotificationChannel,
  OperationMethod,
  OperationMethods,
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

export {
  MAX_TOOL_INPUT_DEPTH,
  MAX_TOOL_INPUT_NODES,
  MCP_TOOLS,
  assertWithinToolBudget,
  buildSchema,
  callTool,
  findTool,
  getSharedClient,
  listTools,
} from "./mcp";

export type { McpTool, McpToolContext } from "./mcp";
