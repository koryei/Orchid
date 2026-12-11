export {
  EksClient,
  EksApiError,
  DEFAULT_BASE_URL,
  DEFAULT_REGION,
  SDK_ENDPOINTS,
  createClient,
} from "./client";

export { appendQuery, encodePathParam, fillPath, resolveSameOrigin, splitTemplate } from "./url";

export type { QueryParams, QueryValue, TemplateParts } from "./url";

export {
  MAX_INPUT_ITEMS,
  MAX_JSON_BYTES,
  MAX_JSON_DEPTH,
  MAX_TEXT_LENGTH,
  assertSafeHeader,
  assertSafeHeaders,
  guardToolInput,
  isForbiddenKey,
  redactSecrets,
  sanitizeJson,
  serializeJson,
} from "./security";

export { callToolGuarded, hardenedSchema, hardenedSchemaFor, requireToolNamed } from "./guard";

export type {
  Addon,
  AddonInfo,
  Cluster,
  ClusterName,
  EksClientConfig,
  EncryptionConfig,
  EndpointSpec,
  FargateProfile,
  JsonObject,
  LaunchTemplateSpecification,
  LogSetup,
  Nodegroup,
  NodegroupScalingConfig,
  RequestOptions,
  SdkEndpoint,
  TagMap,
  Taint,
  Update,
  VpcConfigRequest,
} from "./client";

export { MCP_TOOLS, callTool, findTool, getSharedClient, listTools } from "./mcp";

export type { McpTool } from "./mcp";
