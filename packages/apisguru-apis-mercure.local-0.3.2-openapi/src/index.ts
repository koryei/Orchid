/**
 * Public entry point for the Mercure SDK and MCP server.
 */
export {
  ApiError,
  DEFAULT_BASE_URL,
  SDK_ENDPOINTS,
  MercureClient,
  createClient,
  type ClientOptions,
  type PublishUpdate,
  type RetryOptions,
  type SdkEndpoint,
  type ServerSentEvent,
  type SubscribeOptions,
  type SubscribeParams,
  type Subscription,
  type Subscriptions,
} from "./client.js";

export { EventStreamDecoder } from "./stream.js";
export { parseEventStream } from "./sse.js";
export { collectEvents } from "./tail-tmp.js";

export {
  MCP_TOOLS,
  createMcpServer,
  createTools,
  findTool,
  listSubscriptionsInput,
  publishInput,
  subscribeInput,
  subscriptionInput,
  topicSubscriptionsInput,
  type McpServer,
  type McpTool,
  type PublishInput,
  type SubscribeInput,
  type SubscribeResult,
  type SubscriptionInput,
  type TopicSubscriptionsInput,
} from "./mcp.js";
