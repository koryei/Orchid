/**
 * Public entry point for the Azure API Management Portal Revision SDK and MCP server.
 */
export {
  ApiError,
  ApiManagementClient,
  DEFAULT_API_VERSION,
  DEFAULT_BASE_URL,
  SDK_ENDPOINTS,
  buildUrl,
  createClient,
} from "./client.js";

export type {
  ClientConfig,
  CreateOrUpdatePortalRevisionInput,
  EndpointSpec,
  ErrorResponse,
  FetchLike,
  HttpMethod,
  Json,
  ListPortalRevisionsInput,
  PortalRevisionCollection,
  PortalRevisionContract,
  PortalRevisionEntityTag,
  PortalRevisionProperties,
  PortalRevisionScope,
  QueryParams,
  QueryValue,
  RequestOptions,
  ServiceScope,
  UpdatePortalRevisionInput,
} from "./client.js";

export { MCP_TOOLS, callTool, createToolContext, listTools } from "./mcp.js";

export type { McpTool, McpToolContext } from "./mcp.js";
