export {
  ComprehendMedicalApiError,
  ComprehendMedicalClient,
  DEFAULT_BASE_URL,
  DEFAULT_REGION,
  SDK_ENDPOINTS,
  SERVICE_NAME,
  SERVICE_TARGET_PREFIX,
  appendQuery,
  createClient,
  encodePathParam,
  fillPath,
  resolveSameOrigin,
  signRequest,
  splitTemplate,
} from "./client";

export type {
  AwsCredentials,
  ComprehendMedicalClientConfig,
  ComprehendMedicalOperations,
  EndpointSpec,
  JsonObject,
  QueryParams,
  QueryValue,
  RequestOptions,
  TemplateParts,
} from "./client";

export type * from "@factory/core/kits/apisguru-apis-amazonaws.com-comprehendmedical-2018-10-30-openapi/types";

export { MCP_TOOLS, callTool, findTool, getSharedClient, listTools } from "./mcp";

export type { McpTool } from "./mcp";
