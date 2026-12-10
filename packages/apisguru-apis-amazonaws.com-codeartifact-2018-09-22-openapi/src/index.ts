/**
 * Public entry point for the Amazon CodeArtifact (2018-09-22) SDK and MCP server.
 */
export {
  API_VERSION,
  CodeArtifactApiError,
  CodeArtifactClient,
  DEFAULT_BASE_URL,
  SDK_ENDPOINTS,
  appendQuery,
  buildPath,
  createClient,
  findEndpoint,
  resolveSameOrigin,
} from "./client";
export type {
  CodeArtifactClientConfig,
  DomainParams,
  EndpointSpec,
  JsonObject,
  OperationParams,
  PackageFormat,
  PackageParams,
  PackageVersionParams,
  PaginationParams,
  QueryValue,
  RepositoryParams,
  RequestOptions,
  ResourceArnParams,
  SdkEndpoint,
} from "./client";
export { MCP_TOOLS, callTool, findTool, getSharedClient, listTools } from "./mcp";
export type { McpTool } from "./mcp";
