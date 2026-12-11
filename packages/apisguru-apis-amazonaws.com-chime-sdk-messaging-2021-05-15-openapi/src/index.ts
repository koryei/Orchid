export {
  ChimeMessagingClient,
  ChimeMessagingApiError,
  DEFAULT_BASE_URL,
  DEFAULT_REGION,
  SDK_ENDPOINTS,
  buildRequestPath,
  createClient,
} from "./client";

export { appendQuery, resolveSameOrigin } from "./url";

export { AuthFetch } from "./auth";
export type { AuthFetchOptions, TokenProvider } from "./auth";

export {
  BASE_BACKOFF_MS,
  MAX_BACKOFF_MS,
  RETRYABLE_STATUSES,
  abortError,
  backoffDelayMs,
  isRetryableStatus,
  linkAbort,
} from "./resilience";
export type { LinkedAbort } from "./resilience";

export type {
  AllowNotifications,
  BatchCreateChannelMembershipRequest,
  ChannelFlowCallbackRequest,
  ChannelMembershipPreferences,
  ChannelMembershipType,
  ChannelMessageCallback,
  ChannelMessagePersistenceType,
  ChannelMessageStatus,
  ChannelMessageType,
  ChannelMode,
  ChannelPrivacy,
  ChannelResponse,
  ChimeArn,
  ChimeMessagingClientConfig,
  CreateChannelFlowRequest,
  CreateChannelMembershipRequest,
  CreateChannelRequest,
  ElasticChannelConfiguration,
  EndpointSpec,
  ExpirationCriterion,
  ExpirationSettings,
  FallbackAction,
  Identity,
  InvocationType,
  JsonObject,
  LambdaConfiguration,
  MessageAttributeMap,
  MessageAttributeValue,
  MessageId,
  MessagingDataType,
  Processor,
  ProcessorConfiguration,
  PushNotificationConfiguration,
  PushNotificationPreferences,
  PushNotificationType,
  PutChannelExpirationSettingsRequest,
  PutChannelMembershipPreferencesRequest,
  PutMessagingStreamingConfigurationsRequest,
  QueryParams,
  RequestOptions,
  SdkEndpoint,
  SearchChannelsRequest,
  SearchField,
  SendChannelMessageRequest,
  SortOrder,
  StreamingConfiguration,
  SubChannelId,
  Tag,
  TagResourceRequest,
  Target,
  UntagResourceRequest,
  UpdateChannelFlowRequest,
  UpdateChannelMessageRequest,
  UpdateChannelRequest,
} from "./client";

export {
  MCP_TOOLS,
  MCP_TOOL_NAMES,
  callTool,
  findTool,
  getSharedClient,
  listTools,
} from "./mcp";

export type { McpTool, McpToolContext } from "./mcp";

export {
  MAX_INPUT_DEPTH,
  MAX_INPUT_NODES,
  MAX_INPUT_STRING,
  MAX_JSON_DEPTH,
  assertBoundedInput,
  assertSafeHeader,
  assertSafePathValue,
  containsControlChars,
  decodeFully,
  isForbiddenKey,
  sanitizeJson,
} from "./guard";

export { HardenedChimeMessagingClient, sanitizeCallOptions } from "./secure-client";

export { dispatchTool } from "./secure-mcp";

export { redactSecrets } from "./auth";
