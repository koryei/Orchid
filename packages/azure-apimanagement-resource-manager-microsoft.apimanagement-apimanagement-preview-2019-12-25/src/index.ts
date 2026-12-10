export {
  API_VERSION,
  ApiError,
  ApiManagementClient,
  DEFAULT_BASE_URL,
  SDK_ENDPOINTS,
  createClient,
} from "./client";
export type {
  ApiManagementClientConfig,
  AuthToken,
  EndpointSpec,
  RequestOptions,
  ResponseMeta,
  ScopeParams,
  TenantAccessParams,
  TenantConfigurationParams,
} from "./client";

export {
  MCP_TOOLS,
  accessUpdateSchema,
  callTool,
  createMcpServer,
  deployConfigurationArgsSchema,
  deployConfigurationSchema,
  findTool,
  saveConfigurationArgsSchema,
  saveConfigurationSchema,
  scopeSchema,
  tenantAccessSchema,
  tenantConfigurationSchema,
  updateAccessArgsSchema,
} from "./mcp";
export type { McpServer, McpTool } from "./mcp";

export type {
  AccessInformationContract,
  AccessInformationUpdateParameters,
  DeployConfigurationParameters,
  ErrorBody,
  ErrorResponse,
  OperationResultContract,
  OperationResultLogItemContract,
  Resource,
  SaveConfigurationParameter,
  TenantConfigurationSyncStateContract,
} from "./types";
