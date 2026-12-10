/**
 * Public entry point for the Deployment Manager SDK and MCP server.
 */
export {
  ApiError,
  DeploymentManagerClient,
  SDK_ENDPOINTS,
  buildUrl,
  createClient,
} from "./client.js";

export type {
  ClientConfig,
  CreatePolicy,
  DeleteDeploymentQuery,
  DeletePolicy,
  EndpointSpec,
  FetchLike,
  GetIamPolicyQuery,
  HttpMethod,
  InsertDeploymentQuery,
  Json,
  JsonObject,
  ListQuery,
  PatchDeploymentQuery,
  PathParams,
  QueryParams,
  QueryValue,
  RequestOptions,
} from "./client.js";

export {
  MCP_TOOLS,
  callTool,
  createToolContext,
  listTools,
} from "./mcp.js";

export type { McpTool, McpToolContext } from "./mcp.js";
