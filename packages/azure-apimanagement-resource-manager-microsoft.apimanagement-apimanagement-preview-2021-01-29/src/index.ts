/**
 * Public entry point for the Azure API Management tenant SDK and MCP server.
 */
export {
  ApiError,
  ApiManagementTenantClient,
  SDK_ENDPOINTS,
  buildUrl,
  createClient,
} from "./client.js";

export type {
  AccessInformationContract,
  AccessInformationCreateParameters,
  AccessInformationSecretsContract,
  AccessInformationUpdateParameters,
  ClientConfig,
  DeployConfigurationParameters,
  EndpointSpec,
  ErrorResponse,
  FetchLike,
  HttpMethod,
  Json,
  OperationResultContract,
  QueryParams,
  QueryValue,
  RequestOptions,
  SaveConfigurationParameter,
  TenantConfigurationSyncStateContract,
  TenantScope,
} from "./client.js";

export {
  MCP_TOOLS,
  callTool,
  createToolContext,
  listTools,
} from "./mcp.js";

export type { McpTool, McpToolContext } from "./mcp.js";
