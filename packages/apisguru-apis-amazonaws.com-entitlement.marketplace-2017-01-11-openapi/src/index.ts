export {
  EntitlementsClient,
  EntitlementsApiError,
  DEFAULT_BASE_URL,
  DEFAULT_REGION,
  SDK_ENDPOINTS,
  createClient,
  endpointForRegion,
  endpointSuffix,
  splitTarget,
} from "./client";

export { appendQuery, resolveSameOrigin } from "./url";

export type {
  Double,
  EndpointSpec,
  Entitlement,
  EntitlementBoolean,
  EntitlementList,
  EntitlementString,
  EntitlementValue,
  EntitlementsClientConfig,
  ErrorMessage,
  FilterValue,
  FilterValueList,
  GetEntitlementFilterName,
  GetEntitlementFilters,
  GetEntitlementsRequest,
  GetEntitlementsResult,
  Integer,
  InternalServiceErrorException,
  InvalidParameterException,
  JsonObject,
  NonEmptyString,
  ProductCode,
  RequestOptions,
  SdkEndpoint,
  TargetPath,
  ThrottlingException,
  Timestamp,
} from "./client";

export {
  MCP_TOOLS,
  callTool,
  collectAllEntitlements,
  findTool,
  getEntitlementsInputSchema,
  getSharedClient,
  listTools,
} from "./mcp";

export type { McpTool, McpToolContext } from "./mcp";
