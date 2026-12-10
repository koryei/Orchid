export {
  DEFAULT_BASE_URL,
  SDK_ENDPOINTS,
  TerminalManagementClient,
  TerminalManagementError,
  createClient,
} from "./client";
export type {
  Address,
  AssignTerminalsRequest,
  AssignTerminalsResponse,
  FindTerminalRequest,
  FindTerminalResponse,
  GetStoresUnderAccountRequest,
  GetStoresUnderAccountResponse,
  GetTerminalDetailsRequest,
  GetTerminalDetailsResponse,
  GetTerminalsUnderAccountRequest,
  GetTerminalsUnderAccountResponse,
  MerchantAccount,
  SDKConfig,
  SDKEndpoint,
  ServiceError,
  Store,
  TerminalStatus,
} from "./client";
export {
  MCP_TOOLS,
  assignTerminalsInput,
  createMcpTools,
  findTerminalInput,
  findTool,
  getStoresUnderAccountInput,
  getTerminalDetailsInput,
  getTerminalsUnderAccountInput,
} from "./mcp";
export type { MCPTool } from "./mcp";
