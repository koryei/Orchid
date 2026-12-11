export {
  ApiManagementClient,
  ApiManagementError,
  DEFAULT_API_VERSION,
  DEFAULT_BASE_URL,
  SDK_ENDPOINTS,
  appendQuery,
  buildRequestUrl,
  collectPages,
  createClient,
  encodeSegment,
  iteratePages,
  normalizeBaseUrl,
  resolveNextLink,
  resolvePath,
} from "./client";

export { ForeignNextLinkError } from "./pagination";

export type {
  ApiManagementClientConfig,
  EndpointSpec,
  ErrorResponse,
  GetIssueParams,
  IssueCollection,
  IssueContract,
  IssueContractProperties,
  JsonObject,
  ListIssuesParams,
  Page,
  PageFetcher,
  RequestOptions,
  SdkEndpoint,
  ServiceScope,
} from "./client";

export { MCP_TOOLS, callTool, findTool, getSharedClient, listTools } from "./mcp";

export type { McpTool, McpToolContext } from "./mcp";
