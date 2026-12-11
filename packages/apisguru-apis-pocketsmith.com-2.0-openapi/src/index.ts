/**
 * Public entry point for the PocketSmith SDK, MCP server and OAuth refresh helpers.
 */
export { PocketSmithClient, createClient } from "./client.js";
export {
  ApiError,
  BASE_URL,
  RETRYABLE,
  SDK_ENDPOINTS,
  assertSafeBaseUrl,
  assertSafeHeader,
  assertSafeJson,
  assertSafeKey,
  assertSafePathParam,
  buildUrl,
  parseBody,
  parseRetryAfter,
  sanitizeJson,
} from "./core.js";
export { ENDPOINT_TABLE } from "./endpoints/index.js";
export { createRefreshFetch, createRefreshingClient, createSingleFlight } from "./auth.js";
export type { RefreshingClientConfig, RefreshOptions, TokenRefresh } from "./auth.js";

export type {
  AccountCreate,
  AccountOrderUpdate,
  AccountType,
  AccountUpdate,
  AttachmentAssign,
  AttachmentCreate,
  AttachmentUpdate,
  BudgetQuery,
  BudgetSummaryQuery,
  CategoryCreate,
  CategoryRuleCreate,
  CategoryUpdate,
  ClientConfig,
  EndpointSpec,
  EventBehaviour,
  EventRangeQuery,
  EventUpdate,
  FetchLike,
  HttpMethod,
  InstitutionCreate,
  InstitutionUpdate,
  Json,
  PathParams,
  QueryParams,
  QueryValue,
  RefundBehaviour,
  RepeatType,
  RequestOptions,
  ScenarioEventCreate,
  TransactionAccountUpdate,
  TransactionCreate,
  TransactionQuery,
  TransactionUpdate,
  TrendAnalysisQuery,
  UserUpdate,
} from "./types.js";

export type {
  Account,
  Attachment,
  BudgetAnalysis,
  BudgetAnalysisPackage,
  Category,
  CategoryRule,
  Currency,
  CurrencySeparators,
  ErrorResponse,
  Event,
  Institution,
  Period,
  SavedSearch,
  Scenario,
  TimeZone,
  Transaction,
  TransactionAccount,
  User,
} from "./resources.js";

export { MCP_TOOLS, callTool, createToolContext, listTools } from "./mcp.js";

export type { McpTool, McpToolContext } from "./mcp.js";
