export {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type ApiContract,
  type ClientOptions,
  type EndpointSpec,
  type EntityTag,
  type FetchLike,
  type GatewayCertificateAuthorityContract,
  type GatewayContract,
  type GatewayHostnameConfigurationContract,
  type GatewayKeyRegenerationRequestContract,
  type GatewayKeysContract,
  type GatewayTokenContract,
  type GatewayTokenRequestContract,
  type JsonObject,
  type ListOptions,
  type QueryValue,
  type RequestOptions,
  type ResourceContract,
  type ServiceScope,
} from "./client";

export {
  MCP_SERVER,
  MCP_TOOLS,
  createMcpServer,
  createMcpTools,
  type McpServer,
  type McpTextContent,
  type McpTool,
  type McpToolResult,
} from "./mcp";

export { listQuery, serviceScope, type ScopeFields } from "./scope-fragment";
