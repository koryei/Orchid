export {
  MediaLiveClient,
  MediaLiveApiError,
  DEFAULT_BASE_URL,
  DEFAULT_REGION,
  SDK_ENDPOINTS,
  createClient,
} from "./client";

export { appendQuery, encodePathParam, fillPath, resolveSameOrigin, splitTemplate } from "./url";

export type { QueryParams, QueryValue, TemplateParts } from "./url";

export {
  MAX_BODY_CHARS,
  MAX_BODY_DEPTH,
  MAX_QUERY_KEYS,
  SecurityError,
  assertSafeHeader,
  assertSafeQuery,
  isPollutingKey,
  jsonBudgetProblem,
  ownValue,
  redactSecrets,
  sanitizeValue,
  serializeBody,
} from "./security";

export type {
  ChannelClass,
  ChannelState,
  EndpointSpec,
  InputDeviceConnectionState,
  InputDeviceType,
  InputType,
  JsonObject,
  LogLevel,
  MediaLiveClientConfig,
  MultiplexState,
  OfferingDurationUnits,
  OfferingType,
  OperationInput,
  ReservationState,
  SdkEndpoint,
  Tags,
} from "./client";

export { MCP_TOOLS, callTool, findTool, getSharedClient, listTools } from "./mcp";

export type { McpTool } from "./mcp";
