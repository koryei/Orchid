export {
  DEFAULT_BASE_URL,
  DEFAULT_REGION,
  MigrationHubConfigApiError,
  MigrationHubConfigClient,
  OPERATION_PATHS,
  SDK_ENDPOINTS,
  SERVICE_TARGET,
  createClient,
} from "./client";

export { appendQuery, resolveSameOrigin } from "./url";

export type {
  ControlId,
  CreateHomeRegionControlRequest,
  CreateHomeRegionControlResult,
  DescribeHomeRegionControlsMaxResults,
  DescribeHomeRegionControlsRequest,
  DescribeHomeRegionControlsResult,
  EndpointSpec,
  GetHomeRegionRequest,
  GetHomeRegionResult,
  HomeRegion,
  HomeRegionControl,
  JsonObject,
  MigrationHubConfigClientConfig,
  OperationId,
  RequestOptions,
  Target,
  TargetId,
  TargetType,
  Token,
} from "./client";

export { MCP_TOOLS, callTool, findTool, getSharedClient, listTools } from "./mcp";

export type { McpTool } from "./mcp";
