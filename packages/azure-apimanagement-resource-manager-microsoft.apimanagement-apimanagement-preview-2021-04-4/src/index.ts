export {
  ApiManagementClient,
  ApiError,
  DEFAULT_API_VERSION,
  DEFAULT_BASE_URL,
  SDK_ENDPOINTS,
  SKUS_PATH,
  createClient,
} from "./client";

export type {
  ApiManagementSku,
  ApiManagementSkusResult,
  ClientConfig,
  EndpointSpec,
  RequestOptions,
  SkuCapacity,
  SkuCapabilities,
  SkuCost,
  SkuLocationInfo,
  SkuRestrictionInfo,
  SkuRestrictions,
  SkuZoneDetails,
} from "./client";

export {
  MCP_ENDPOINT_COVERAGE,
  MCP_TOOLS,
  callTool,
  listSkusTool,
  listToolDefinitions,
} from "./mcp";

export type { ListSkusInput, McpCallResult, McpTool } from "./mcp";
