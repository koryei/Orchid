export {
  LicenseManagerClient,
  LicenseManagerApiError,
  DEFAULT_BASE_URL,
  DEFAULT_REGION,
  TARGET_PREFIX,
  OPERATION_IDS,
  SDK_ENDPOINTS,
  createClient,
  endpointPath,
} from "./client";

export { resolveSameOrigin } from "./url";

export type { QueryValue } from "./url";

export type {
  Arn,
  CheckoutType,
  ClientToken,
  ConsumptionConfiguration,
  DatetimeRange,
  EndpointSpec,
  Entitlement,
  EntitlementData,
  EntitlementUsage,
  Filter,
  GrantStatus,
  InventoryFilter,
  Iso8601DateTime,
  Issuer,
  JsonObject,
  LicenseCountingType,
  LicenseManagerClientConfig,
  LicenseStatus,
  Metadata,
  NextToken,
  OperationId,
  Options,
  OrganizationConfiguration,
  RequestOptions,
  ResourceType,
  Tag,
} from "./client";

export { MCP_TOOLS, MCP_TOOL_NAMES, callTool, findTool, getSharedClient, listTools } from "./mcp";

export type { McpTool, McpToolContext } from "./mcp";
