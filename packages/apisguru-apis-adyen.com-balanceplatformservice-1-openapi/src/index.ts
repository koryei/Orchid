export {
  BalancePlatformApiError,
  BalancePlatformClient,
  DEFAULT_BASE_URL,
  SDK_ENDPOINTS,
  SDK_OPERATIONS,
  buildQuery,
  createClient,
  fillPath,
} from "./client";

export type {
  AccountHolder,
  AccountHolderCapability,
  AccountHolderInfo,
  AccountHolderUpdateRequest,
  Address,
  Amount,
  Balance,
  BalanceAccount,
  BalanceAccountInfo,
  BalanceAccountUpdateRequest,
  BalancePlatform,
  BalancePlatformClientConfig,
  BankAccountIdentificationValidationRequest,
  BankAccountInfo,
  ContactDetails,
  Document,
  EndpointSpec,
  HttpMethod,
  JsonObject,
  LegalEntity,
  LegalEntityInfo,
  LegalEntityInfoRequiredType,
  OperationDescriptor,
  PaginatedAccountHoldersResponse,
  PaginatedBalanceAccountsResponse,
  PaginatedPaymentInstrumentsResponse,
  PaginationQuery,
  PaymentInstrument,
  PaymentInstrumentGroup,
  PaymentInstrumentGroupInfo,
  PaymentInstrumentInfo,
  PaymentInstrumentRevealInfo,
  PaymentInstrumentUpdateRequest,
  Phone,
  QueryParams,
  QueryValue,
  RequestOptions,
  RestServiceError,
  TransactionRule,
  TransactionRuleInfo,
  TransactionRuleResponse,
  TransactionRulesResponse,
  TransferInstrument,
  TransferInstrumentInfo,
  UpdatePaymentInstrument,
  VoidResponse,
} from "./client";

export { MCP_TOOLS, callTool, findTool, getSharedClient, listTools } from "./mcp";

export type { McpTool, McpToolContext } from "./mcp";

export { collectPages, withApiKey, withBasicAuth } from "./client";

export type { PaginationOptions } from "./client";
