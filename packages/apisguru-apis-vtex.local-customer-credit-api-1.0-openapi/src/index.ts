/**
 * Public entry point for the VTEX Customer Credit SDK and MCP server.
 */
export {
  ApiError,
  CustomerCreditClient,
  DEFAULT_BASE_URL,
  SDK_ENDPOINTS,
  createClient,
  type Account,
  type AccountsPage,
  type ChangeInvoiceBody,
  type ClientOptions,
  type CloseAccountBody,
  type Invoice,
  type InvoiceQuery,
  type InvoiceStatus,
  type InvoicesPage,
  type OpenAccountBody,
  type OpenOrChangeAccountBody,
  type PreAuthorizationBody,
  type RequestHeaders,
  type RetryOptions,
  type SdkEndpoint,
  type SettlementResult,
  type Statements,
  type StoreConfig,
  type StoreConfigInput,
  type UpdateAccountBody,
} from "./client.js";

export {
  MCP_TOOLS,
  createMcpServer,
  createTools,
  findTool,
  type McpServer,
  type McpTool,
} from "./mcp.js";
