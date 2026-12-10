/**
 * Public entry point for the VTEX Orders SDK and MCP server.
 */
export { ApiError, SDK_ENDPOINTS, VtexOrdersClient, buildUrl, createClient } from "./client.js";

export type {
  AddLogRequest,
  CancelOrderRequest,
  ClientConfig,
  CommitFeedRequest,
  ConversationMessage,
  EndpointSpec,
  ExportReportEntry,
  FeedConfigurationRequest,
  FeedItem,
  FetchLike,
  HookConfigurationRequest,
  HttpMethod,
  InvoiceItem,
  InvoiceNotificationRequest,
  Json,
  JsonataRequest,
  ListOrdersQuery,
  OrderListResponse,
  OrderReceipt,
  OrderSummary,
  Paging,
  PathParams,
  PaymentTransaction,
  QueryParams,
  QueryValue,
  RegisterChangeRequest,
  RequestOptions,
  SendTrackingNumberRequest,
  TrackingEvent,
  UpdateTrackingStatusRequest,
  UserOrdersQuery,
  WindowToChangeSeller,
  HookConfigQuery,
} from "./client.js";

export { MCP_TOOLS, callTool, createToolContext, listTools } from "./mcp.js";

export type { McpTool, McpToolContext } from "./mcp.js";
